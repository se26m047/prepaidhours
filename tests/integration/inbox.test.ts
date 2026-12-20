import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as countRoute } from "@/app/api/me/notifications/route";
import { POST as readRoute } from "@/app/api/me/notifications/read/route";
import { cancelBooking, createBooking } from "@/modules/bookings/service";
import { listMyNotifications } from "@/modules/notifications/inbox";
import { confirmPackage, markPaid, rejectPackage, requestPackage } from "@/modules/packages/service";
import { acceptWorkRequest, createWorkRequest, declineWorkRequest } from "@/modules/work-requests/service";
import type { Actor } from "@/modules/auth/actor";
import { call, captureMails, makeLogin, ORIGIN } from "../api";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

beforeEach(async () => {
  await resetDb();
  captureMails();
});
afterEach(() => vi.restoreAllMocks());

const ask = { description: "Drucker", wantedDate: "2026-12-09", estimatedMinutes: 60 };
const titles = async (a: Actor) => (await listMyNotifications(a)).map((n) => n.title).reverse();

describe("Mitteilungen (US-14)", () => {
  it("jeder Schritt einer Arbeitsanfrage erreicht die andere Seite", async () => {
    const admins = [await makeAdmin(), await makeAdmin()];
    const kunde = await makeCustomer("A GmbH");
    await paidPackage(kunde.companyId, 600);
    const r = await createWorkRequest(kunde, ask);
    for (const a of admins) expect(await titles(a)).toEqual(["A GmbH fragt Arbeit an"]);

    await acceptWorkRequest(admins[0], r.id, { plannedDate: "2026-12-10" });
    const { booking } = await createBooking(admins[0], kunde.companyId, { workDate: "2026-12-10", description: "Drucker", durationMinutes: 60, workRequestId: r.id });
    await cancelBooking(admins[0], booking.id, { reason: "falsch" });
    await declineWorkRequest(admins[0], r.id, { reason: "doch nicht möglich" });
    expect(await titles(kunde)).toEqual(["Ihre Anfrage ist angenommen", "Arbeit erledigt", "Buchung storniert", "Ihre Anfrage wurde abgelehnt"]);
  });

  it("Stunden kaufen: anfragen, annehmen, bezahlen, ablehnen", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer("A GmbH");
    const p = await requestPackage(kunde, { hours: 5 });
    await confirmPackage(admin, p.id, { hourlyRateCents: 9000 });
    await markPaid(admin, p.id);
    await rejectPackage(admin, (await requestPackage(kunde, { hours: 10 })).id, { reason: "doppelt" });
    expect(await titles(admin)).toEqual(["A GmbH möchte Stunden kaufen", "A GmbH möchte Stunden kaufen"]);
    expect(await titles(kunde)).toEqual(["Stunden angenommen", "Zahlung eingegangen", "Stunden abgelehnt"]);
  });

  it("wird eine Aktion abgelehnt, gibt es auch keine Mitteilung", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await expect(createBooking(admin, kunde.companyId, { workDate: "2026-12-10", description: "x", durationMinutes: 60 })).rejects.toThrow();
    expect(await titles(kunde)).toEqual([]);
  });

  it("eine andere Firma bekommt nichts; gelesen wird nur das eigene", async () => {
    const admin = await makeAdmin();
    const a = await makeLogin("customer", "A GmbH");
    const b = await makeLogin("customer", "B GmbH");
    for (const c of [a, b]) {
      await paidPackage(c.companyId, 600);
      await createBooking(admin, c.companyId, { workDate: "2026-12-10", description: `für ${c.email}`, durationMinutes: 60 });
    }
    const unread = async (cookie: string) => (await (await countRoute(new Request(`${ORIGIN}/api/me/notifications`, { headers: { cookie } }))).json()).unread;
    expect([await unread(a.cookie), await unread(b.cookie)]).toEqual([1, 1]);
    expect((await call(readRoute, {}, { cookie: a.cookie })).status).toBe(200);
    expect([await unread(a.cookie), await unread(b.cookie)]).toEqual([0, 1]);
    expect((await countRoute(new Request(`${ORIGIN}/api/me/notifications`))).status).toBe(401);
  });
});
