import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { pkg } from "@/db/schema";
import { today } from "@/lib/time";
import { balanceOf, createBooking } from "@/modules/bookings/service";
import { getMyCompany } from "@/modules/companies/service";
import { listMyNotifications } from "@/modules/notifications/inbox";
import { extendPackage, sendExpiryNotices } from "@/modules/packages/expiry";
import { createPackage, markPaid } from "@/modules/packages/service";
import { captureMails } from "../api";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

let mails: ReturnType<typeof captureMails>;
beforeEach(async () => {
  await resetDb();
  mails = captureMails();
});
afterEach(() => vi.restoreAllMocks());

const now = () => new Date();

describe("Stunden verfallen nach 24 Monaten (US-15)", () => {
  it("bezahlt heute: gültig bis zum selben Tag in zwei Jahren", async () => {
    const admin = await makeAdmin();
    const { companyId } = await makeCustomer();
    const p = await createPackage(admin, companyId, { hours: 5, hourlyRateCents: 9000 });
    const paid = await markPaid(admin, p.id);
    const [jahr, rest] = [Number(today().slice(0, 4)), today().slice(4)];
    expect(paid.expiresOn).toBe(`${jahr + 2}${rest === "-02-29" ? "-02-28" : rest}`);
  });

  it("am letzten Tag zählen die Stunden noch, am Tag danach nicht mehr, weder im Guthaben noch beim Buchen", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 60, now(), today());
    await paidPackage(kunde.companyId, 120, now(), today(-1));
    expect(await balanceOf(kunde.companyId)).toBe(60);
    expect((await getMyCompany(kunde)).balanceMinutes).toBe(60);
    const buchen = (durationMinutes: number) => createBooking(admin, kunde.companyId, { workDate: "2026-12-10", description: "x", durationMinutes });
    await expect(buchen(75)).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
    await buchen(60);
    expect(await balanceOf(kunde.companyId)).toBe(0);
  });

  it("Hinweise kommen 90 und 30 Tage vorher und beim Ablauf, jeder genau einmal", async () => {
    const kunde = await makeCustomer();
    const p = await paidPackage(kunde.companyId, 120, now(), today(91));
    const tag = async (tageVorher: number) => {
      await db.update(pkg).set({ expiresOn: today(tageVorher) }).where(eq(pkg.id, p.id));
      return sendExpiryNotices();
    };
    expect(await sendExpiryNotices()).toBe(0);
    expect(await tag(90)).toBe(1);
    expect(await tag(60)).toBe(0);
    expect(await tag(30)).toBe(1);
    expect(await tag(29)).toBe(0);
    expect(await tag(0)).toBe(0); // der letzte gültige Tag
    expect(await tag(-1)).toBe(1);
    expect(await tag(-2)).toBe(0);
    expect(mails.all().map((m) => m.subject)).toEqual(["Stunden verfallen bald", "Stunden verfallen bald", "Stunden verfallen"]);
    expect(await listMyNotifications(kunde)).toHaveLength(3);
  });

  it("zweimal gleichzeitig gestartet: trotzdem nur ein Hinweis; aufgebrauchte Stunden brauchen keinen", async () => {
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 120, now(), today(20));
    const leer = await paidPackage(kunde.companyId, 60, now(), today(20));
    await db.update(pkg).set({ remainingMinutes: 0 }).where(eq(pkg.id, leer.id));
    await Promise.all([sendExpiryNotices(), sendExpiryNotices()]);
    expect(mails.all()).toHaveLength(1);
  });

  it("verlängern holt verfallene Stunden zurück, mit Grund für den Kunden, und danach wird neu gewarnt", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    const p = await paidPackage(kunde.companyId, 300, now(), today(-10));
    await sendExpiryNotices();
    expect(await balanceOf(kunde.companyId)).toBe(0);
    await extendPackage(admin, p.id, { expiresOn: today(80), reason: "Kulanz" });
    expect(await balanceOf(kunde.companyId)).toBe(300);
    expect((await listMyNotifications(kunde))[0]).toMatchObject({ title: "Stunden verlängert", body: expect.stringContaining("Grund: Kulanz") });
    expect(await sendExpiryNotices()).toBe(1);
  });

  it("verkürzen, ohne Grund, bei leeren Stunden oder als Kunde geht nicht", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    const p = await paidPackage(kunde.companyId, 300, now(), today(100));
    await expect(extendPackage(admin, p.id, { expiresOn: today(100), reason: "x" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(extendPackage(admin, p.id, { expiresOn: today(200), reason: " " })).rejects.toMatchObject({ name: "ZodError" });
    await expect(extendPackage(kunde, p.id, { expiresOn: today(200), reason: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await db.update(pkg).set({ remainingMinutes: 0 }).where(eq(pkg.id, p.id));
    await expect(extendPackage(admin, p.id, { expiresOn: today(200), reason: "x" })).rejects.toMatchObject({ code: "INVALID_STATUS" });
  });
});
