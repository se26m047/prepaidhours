import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { company, pkg, user, workRequest } from "@/db/schema";
import { balanceOf, createBooking } from "@/modules/bookings/service";
import { createPackage, markPaid, requestPackage } from "@/modules/packages/service";
import { createWorkRequest } from "@/modules/work-requests/service";
import { captureMails } from "../api";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

// R-09 und R-15 aus docs/review.md

let mails: ReturnType<typeof captureMails>;
beforeEach(async () => {
  await resetDb();
  mails = captureMails();
});
afterEach(() => vi.restoreAllMocks());

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const book = (admin: Awaited<ReturnType<typeof makeAdmin>>, companyId: string, durationMinutes: number) =>
  createBooking(admin, companyId, { workDate: "2026-12-10", description: "Arbeit", durationMinutes });

describe("R-09: Warnung, wenn während einer Buchung ein Paket bezahlt wird", () => {
  it("die nächste Warnung unter 2 h kommt trotzdem", async () => {
    const [bucht, kassiert] = [await makeAdmin(), await makeAdmin()];
    const { companyId } = await makeCustomer();
    await paidPackage(companyId, 180);
    const neu = await createPackage(kassiert, companyId, { hours: 10, hourlyRateCents: 9000 });

    // Hält die Buchung an, nachdem sie das alte Guthaben gelesen hat: Sie wartet beim Speichern auf die Zeile des Admins
    let weiter!: () => void;
    const freigabe = new Promise<void>((r) => (weiter = r));
    let gesperrt!: () => void;
    const istGesperrt = new Promise<void>((r) => (gesperrt = r));
    const sperre = db.transaction(async (tx) => {
      await tx.select().from(user).where(eq(user.id, bucht.userId)).for("update");
      gesperrt();
      await freigabe;
    });
    await istGesperrt;
    const buchung = book(bucht, companyId, 120);
    await pause(300);
    const zahlung = markPaid(kassiert, neu.id);
    await pause(300);
    weiter();
    await Promise.all([sperre, buchung, zahlung]);

    expect(await balanceOf(companyId)).toBe(660);
    const [c] = await db.select().from(company).where(eq(company.id, companyId));
    expect(c.lowBalanceWarnedAt).toBeNull(); // 11 h Guthaben: es darf wieder gewarnt werden

    const vorher = mails.all().filter((m) => m.subject.includes("knapp")).length;
    await book(kassiert, companyId, 555);
    expect(mails.all().filter((m) => m.subject.includes("knapp"))).toHaveLength(vorher + 1);
  });
});

describe("R-15: höchstens 10 Anfragen pro Stunde und Firma", () => {
  const arbeit = { description: "Drucker", wantedDate: "2026-12-10", estimatedMinutes: 60 };

  it("Arbeit anfragen: die 11. wird abgelehnt, auch bei gleichzeitigen Anfragen; eine andere Firma ist nicht betroffen", async () => {
    const a = await makeCustomer("A GmbH");
    const b = await makeCustomer("B GmbH");
    const ergebnisse = await Promise.allSettled(Array.from({ length: 12 }, () => createWorkRequest(a, arbeit)));
    expect(ergebnisse.filter((r) => r.status === "fulfilled")).toHaveLength(10);
    for (const r of ergebnisse) if (r.status === "rejected") expect(r.reason).toMatchObject({ code: "RATE_LIMITED", status: 429 });
    expect(await db.select().from(workRequest)).toHaveLength(10);
    await expect(createWorkRequest(b, arbeit)).resolves.toMatchObject({ status: "open" });
  });

  it("Stunden anfragen: die 11. wird abgelehnt, nach einer Stunde geht es wieder", async () => {
    const a = await makeCustomer();
    for (let i = 0; i < 10; i++) await requestPackage(a, { hours: 5 });
    await expect(requestPackage(a, { hours: 5 })).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(mails.all()).toHaveLength(10); // für die abgelehnte Anfrage geht keine Mail raus
    await db.update(pkg).set({ requestedAt: sql`now() - interval '61 minutes'` });
    await expect(requestPackage(a, { hours: 5 })).resolves.toMatchObject({ status: "requested" });
  });
});
