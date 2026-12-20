import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { booking, bookingAllocation, pkg } from "@/db/schema";
import { balanceOf, cancelBooking, createBooking, listMyBookings } from "@/modules/bookings/service";
import { getMyCompany } from "@/modules/companies/service";
import { createPackage, markPaid, rejectPackage, requestPackage } from "@/modules/packages/service";
import { captureMails } from "../api";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

// Testfälle, die eine zweite AI nur aus den Anforderungen abgeleitet hat, ohne den Code zu kennen (docs/testing.md).

const work = (durationMinutes: number, workDate = "2026-12-01", description = "Support") => ({ workDate, description, durationMinutes });
const rests = async (companyId: string) => (await db.select().from(pkg).where(eq(pkg.companyId, companyId)).orderBy(asc(pkg.paidAt))).map((p) => p.remainingMinutes);

let mails: ReturnType<typeof captureMails>;
beforeEach(async () => {
  await resetDb();
  mails = captureMails();
});
afterEach(() => vi.restoreAllMocks());

describe("Guthaben (US-02, FA-03)", () => {
  it("10 h + 5 h bezahlt, 12 h gebucht: 3:00 h", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 600, new Date("2026-01-01"));
    await paidPackage(kunde.companyId, 300, new Date("2026-02-01"));
    await createBooking(admin, kunde.companyId, work(720));
    expect((await getMyCompany(kunde)).balanceMinutes).toBe(180);
  });

  it("angefragte, offene und abgelehnte Pakete zählen nicht", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    await requestPackage(kunde, { hours: 10 });
    await createPackage(admin, kunde.companyId, { hours: 20, hourlyRateCents: 9000 });
    await rejectPackage(admin, (await requestPackage(kunde, { hours: 8 })).id, { reason: "doppelt" });
    expect((await getMyCompany(kunde)).balanceMinutes).toBe(300);
    expect(await balanceOf(kunde.companyId)).toBe(300);
  });

  it("eine Firma ohne Pakete hat 0, keinen Fehler", async () => {
    const kunde = await makeCustomer();
    expect((await getMyCompany(kunde)).balanceMinutes).toBe(0);
    expect((await listMyBookings(kunde)).rows).toEqual([]);
  });
});

describe("Verlauf (US-03)", () => {
  it("sortiert nach Arbeitsdatum, neueste zuerst, nicht nach Reihenfolge der Eingabe", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    for (const d of ["2026-03-10", "2026-03-12", "2026-03-11"]) await createBooking(admin, kunde.companyId, work(15, d));
    expect((await listMyBookings(kunde)).rows.map((b) => b.workDate)).toEqual(["2026-03-12", "2026-03-11", "2026-03-10"]);
  });
});

describe("Buchen an den Grenzen (US-07, US-08)", () => {
  it.each([14, 16, 0, -15, 7.5])("Dauer %s Minuten wird abgelehnt", async (d) => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    await expect(createBooking(admin, kunde.companyId, work(d))).rejects.toThrow();
    expect(await balanceOf(kunde.companyId)).toBe(300);
  });

  it.each([
    ["ohne Datum", { description: "x", durationMinutes: 15 }],
    ["am 30. Februar", work(15, "2026-02-30")],
    ["ohne Beschreibung", work(15, "2026-12-01", "   ")],
  ])("Buchung %s wird abgelehnt", async (_n, input) => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    await expect(createBooking(admin, kunde.companyId, input)).rejects.toThrow();
    expect(await db.select().from(booking)).toEqual([]);
  });

  it("zwei Reste zu je 0:30 h: 1:15 h wird ohne Teilabzug abgelehnt, 1:00 h geht genau auf", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 30, new Date("2026-01-01"));
    await paidPackage(kunde.companyId, 30, new Date("2026-02-01"));
    await expect(createBooking(admin, kunde.companyId, work(75))).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
    expect(await rests(kunde.companyId)).toEqual([30, 30]);
    await createBooking(admin, kunde.companyId, work(60));
    expect(await rests(kunde.companyId)).toEqual([0, 0]);
  });

  it("ein älteres, aber unbezahltes Paket wird übersprungen", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    const offen = await createPackage(admin, kunde.companyId, { hours: 5, hourlyRateCents: 9000 });
    const p2 = await paidPackage(kunde.companyId, 60, new Date("2026-01-01"));
    const p3 = await paidPackage(kunde.companyId, 300, new Date("2026-02-01"));
    await createBooking(admin, kunde.companyId, work(120));
    const rows = await db.select({ id: bookingAllocation.packageId, minutes: bookingAllocation.minutes }).from(bookingAllocation);
    expect(new Map(rows.map((r) => [r.id, r.minutes]))).toEqual(new Map([[p2.id, 60], [p3.id, 60]]));
    const [o] = await db.select().from(pkg).where(eq(pkg.id, offen.id));
    expect(o.status).toBe("open");
  });

  it("Reste 0:30 h und 1:00 h, zwei Admins buchen gleichzeitig 1:00 h: nur einer gewinnt", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 30, new Date("2026-01-01"));
    await paidPackage(kunde.companyId, 60, new Date("2026-02-01"));
    const r = await Promise.allSettled([createBooking(admin, kunde.companyId, work(60)), createBooking(admin, kunde.companyId, work(60))]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await rests(kunde.companyId)).toEqual([0, 30]);
  });

  it("buchen, stornieren und bezahlen gleichzeitig: am Ende stimmt die Summe", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 120, new Date("2026-01-01"));
    await paidPackage(kunde.companyId, 480, new Date("2026-02-01"));
    const neu = await createPackage(admin, kunde.companyId, { hours: 5, hourlyRateCents: 9000 });
    const alte = [];
    for (let i = 0; i < 3; i++) alte.push((await createBooking(admin, kunde.companyId, work(90))).booking);
    const results = await Promise.allSettled([
      ...alte.map((b) => cancelBooking(admin, b.id, { reason: "Test" })),
      ...Array.from({ length: 3 }, () => createBooking(admin, kunde.companyId, work(60))),
      markPaid(admin, neu.id),
    ]);
    expect(results.filter((r) => r.status === "rejected")).toEqual([]); // auch kein Deadlock
    expect(await balanceOf(kunde.companyId)).toBe(600 + 300 - 180);
  });
});

describe("Warnung unter 2 h (US-09, FA-09)", () => {
  const warnings = () => mails.all().filter((m) => m.subject.includes("knapp"));

  it("bei genau 2:00 h keine, bei 1:45 h eine, bei 1:30 h keine weitere", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 135);
    const counts = [];
    for (let i = 0; i < 3; i++) {
      await createBooking(admin, kunde.companyId, work(15));
      counts.push(warnings().length);
    }
    expect(counts).toEqual([0, 1, 1]);
    expect(warnings()[0].text).toContain("1:45 h");
  });

  it("zwei gleichzeitige Buchungen lösen nur eine Warnung aus", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 120);
    await Promise.all([createBooking(admin, kunde.companyId, work(15)), createBooking(admin, kunde.companyId, work(15))]);
    expect(warnings()).toHaveLength(1);
  });

  it("nach einem Storno über 2 h darf wieder gewarnt werden", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 180);
    const { booking: b } = await createBooking(admin, kunde.companyId, work(90));
    await cancelBooking(admin, b.id, { reason: "falsch" });
    await createBooking(admin, kunde.companyId, work(90));
    expect(warnings()).toHaveLength(2);
  });
});
