import { beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { booking, company, pkg } from "@/db/schema";
import { balanceOf, cancelBooking, createBooking, listMyBookings } from "@/modules/bookings/service";
import { createPackage, markPaid, requestPackage } from "@/modules/packages/service";
import { AppError } from "@/lib/errors";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

const work = (durationMinutes: number) => ({ workDate: "2026-12-01", description: "Support", durationMinutes });

beforeEach(resetDb);

describe("Buchen (US-07, US-08, NFA-01)", () => {
  it("MVP-Ablauf: 5 h kaufen, 3 h + 2 h buchen, 15 Minuten werden abgelehnt", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);

    await createBooking(admin, kunde.companyId, work(180));
    await createBooking(admin, kunde.companyId, work(120));
    expect(await balanceOf(kunde.companyId)).toBe(0);

    await expect(createBooking(admin, kunde.companyId, work(15))).rejects.toMatchObject({
      code: "INSUFFICIENT_BALANCE",
      details: { remainingMinutes: 0 },
    });
  });

  it("NFA-01: 10 gleichzeitige Buchungen zu 1 h auf 5 h Guthaben, genau 5 gehen durch", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 120, new Date("2026-01-01"));
    await paidPackage(kunde.companyId, 180, new Date("2026-02-01"));

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => createBooking(admin, kunde.companyId, work(60))),
    );

    const ok = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(ok).toHaveLength(5);
    expect(rejected).toHaveLength(5);
    for (const r of rejected) expect((r.reason as AppError).code).toBe("INSUFFICIENT_BALANCE");
    expect(await balanceOf(kunde.companyId)).toBe(0);

    // Konsistenz: gekauft minus Rest = Summe der Zuordnungen
    const [{ used }] = await db.execute<{ used: number }>(
      sql`select coalesce(sum(minutes), 0)::int as used from booking_allocation where company_id = ${kunde.companyId}`,
    );
    expect(used).toBe(300);
  });

  it("teilt eine Buchung auf das älteste und das nächste Paket auf", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    const alt = await paidPackage(kunde.companyId, 30, new Date("2026-01-01"));
    const neu = await paidPackage(kunde.companyId, 300, new Date("2026-02-01"));

    await createBooking(admin, kunde.companyId, work(60));
    const [a] = await db.select().from(pkg).where(eq(pkg.id, alt.id));
    const [n] = await db.select().from(pkg).where(eq(pkg.id, neu.id));
    expect(a.remainingMinutes).toBe(0);
    expect(n.remainingMinutes).toBe(270);
  });

  it("lehnt Dauer ab, die kein Vielfaches von 15 ist", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    await expect(createBooking(admin, kunde.companyId, work(20))).rejects.toThrow();
  });

  it("der CHECK in der Datenbank verhindert negatives Guthaben auch ohne Service", async () => {
    const kunde = await makeCustomer();
    const p = await paidPackage(kunde.companyId, 60);
    await expect(db.update(pkg).set({ remainingMinutes: -15 }).where(eq(pkg.id, p.id))).rejects.toThrow();
  });

  it("ein Kunde darf nicht buchen", async () => {
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    await expect(createBooking(kunde, kunde.companyId, work(60))).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("Stornieren (US-10)", () => {
  it("gibt die Minuten an genau die Pakete zurück und wirkt nur einmal, auch parallel", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    const alt = await paidPackage(kunde.companyId, 60, new Date("2026-01-01"));
    const neu = await paidPackage(kunde.companyId, 240, new Date("2026-02-01"));
    const { booking: b } = await createBooking(admin, kunde.companyId, work(90)); // 60 + 30
    // Eine zweite Buchung, damit ein doppelter Storno nicht schon am CHECK „Rest höchstens Paketgröße“ scheitert
    const { booking: zweite } = await createBooking(admin, kunde.companyId, work(120));
    await cancelBooking(admin, zweite.id, { reason: "Termin verschoben" });
    await createBooking(admin, kunde.companyId, work(120));
    expect(await balanceOf(kunde.companyId)).toBe(90);

    const storno = () => cancelBooking(admin, zweite.id, { reason: "nochmal" });
    for (const r of await Promise.allSettled([storno(), storno()])) expect(r).toMatchObject({ status: "rejected", reason: { code: "INVALID_STATUS" } });
    expect(await balanceOf(kunde.companyId)).toBe(90);

    const results = await Promise.allSettled([
      cancelBooking(admin, b.id, { reason: "falsch gebucht" }),
      cancelBooking(admin, b.id, { reason: "falsch gebucht" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rest = async (id: string) => (await db.select().from(pkg).where(eq(pkg.id, id)))[0].remainingMinutes;
    expect([await rest(alt.id), await rest(neu.id)]).toEqual([60, 120]);

    const [row] = await db.select().from(booking).where(eq(booking.id, b.id));
    expect(row.cancelledAt).not.toBeNull(); // bleibt gespeichert (FA-10)
  });
});

describe("Pakete (US-04, US-06, FA-04)", () => {
  it("zweimal gleichzeitig „bezahlt“ setzt das Guthaben nur einmal", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    const p = await createPackage(admin, kunde.companyId, { hours: 5, hourlyRateCents: 9000 });

    const results = await Promise.allSettled([markPaid(admin, p.id), markPaid(admin, p.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);

    // der eigentliche Fehler aus dem Review: nach einer Buchung darf ein zweites "bezahlt" nichts zurücksetzen
    await createBooking(admin, kunde.companyId, work(180));
    await expect(markPaid(admin, p.id)).rejects.toMatchObject({ code: "INVALID_STATUS" });
    expect(await balanceOf(kunde.companyId)).toBe(120);
  });

  it("angefragte Pakete zählen nicht zum Guthaben", async () => {
    const kunde = await makeCustomer();
    await requestPackage(kunde, { hours: 5 });
    expect(await balanceOf(kunde.companyId)).toBe(0);
  });

  it("der Stundensatz lässt sich nach der Bestätigung nicht mehr ändern (Trigger)", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    const p = await createPackage(admin, kunde.companyId, { hours: 5, hourlyRateCents: 9000 });
    await expect(db.update(pkg).set({ hourlyRateCents: 1 }).where(eq(pkg.id, p.id))).rejects.toThrow();
  });
});

describe("Daten getrennt halten (FA-02, NFA-02)", () => {
  it("ein Kunde sieht nur die Buchungen der eigenen Firma", async () => {
    const admin = await makeAdmin();
    const a = await makeCustomer("Firma A");
    const b = await makeCustomer("Firma B");
    await paidPackage(a.companyId, 300);
    await paidPackage(b.companyId, 300);
    await createBooking(admin, a.companyId, work(60));
    await createBooking(admin, b.companyId, work(120));

    const mine = await listMyBookings(a);
    expect(mine.rows.every((r) => r.companyId === a.companyId)).toBe(true);
    expect(mine.total).toBe(1);
  });

  it("US-09: das Warnflag wird nur einmal gesetzt und beim Bezahlen zurückgesetzt", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 180);
    await createBooking(admin, kunde.companyId, work(90));
    const [c1] = await db.select().from(company).where(eq(company.id, kunde.companyId));
    expect(c1.lowBalanceWarnedAt).not.toBeNull();

    const p = await createPackage(admin, kunde.companyId, { hours: 5, hourlyRateCents: 9000 });
    await markPaid(admin, p.id);
    const [c2] = await db.select().from(company).where(eq(company.id, kunde.companyId));
    expect(c2.lowBalanceWarnedAt).toBeNull();
  });
});
