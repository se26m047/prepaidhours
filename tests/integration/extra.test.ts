import { beforeEach, describe, expect, it } from "vitest";
import { POST as approveRoute } from "@/app/api/me/extras/[id]/approve/route";
import { POST as extraRoute } from "@/app/api/admin/work-requests/[id]/extra/route";
import { balanceOf, cancelBooking, createBooking } from "@/modules/bookings/service";
import { listMyNotifications } from "@/modules/notifications/inbox";
import { decideExtra, proposeExtra } from "@/modules/work-requests/extra";
import { acceptWorkRequest, createWorkRequest, declineWorkRequest, listClosedWorkRequests, listMyWorkRequests, listOpenWorkRequests } from "@/modules/work-requests/service";
import { call, makeLogin } from "../api";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

beforeEach(resetDb);

/** Der Kunde hat 1:30 h angefragt, der Admin hat angenommen, 10 h Guthaben */
async function laptop() {
  const admin = await makeAdmin();
  const kunde = await makeCustomer();
  await paidPackage(kunde.companyId, 600);
  const r = await createWorkRequest(kunde, { description: "Laptop einrichten", wantedDate: "2026-12-10", estimatedMinutes: 90 });
  await acceptWorkRequest(admin, r.id, { plannedDate: "2026-12-10" });
  const buchen = (durationMinutes: number, finished = true, workDate = "2026-12-10") =>
    createBooking(admin, kunde.companyId, { workDate, description: "Laptop", durationMinutes, workRequestId: r.id, finished });
  return { admin, kunde, r, buchen };
}
const mehr = { minutes: 90, reason: "Daten müssen übertragen werden" };

describe("Zusätzliche Zeit (US-13): der Kunde zahlt nur, was er freigegeben hat", () => {
  it("1:30 h angefragt: 1:45 h geht nicht, genau 1:30 h schon", async () => {
    const { kunde, buchen } = await laptop();
    await expect(buchen(105)).rejects.toMatchObject({ code: "NOT_APPROVED", status: 409, details: { approvedMinutes: 90 } });
    expect(await balanceOf(kunde.companyId)).toBe(600);
    await buchen(90);
    expect(await balanceOf(kunde.companyId)).toBe(510);
  });

  it("3:00 h gehen erst, wenn der Kunde zugestimmt hat; das Fragen selbst bucht nichts", async () => {
    const { admin, kunde, r, buchen } = await laptop();
    const extra = await proposeExtra(admin, r.id, mehr);
    await expect(buchen(180)).rejects.toMatchObject({ code: "NOT_APPROVED" });
    expect((await listMyNotifications(kunde))[0]).toMatchObject({ title: "Bitte entscheiden: zusätzliche Zeit", body: expect.stringContaining("1:30 h zusätzlich. Grund: Daten") });

    await decideExtra(kunde, extra.id, true);
    expect(await balanceOf(kunde.companyId)).toBe(600);
    expect((await listMyNotifications(admin))[0].title).toBe("Zusätzliche Zeit freigegeben");
    await buchen(180);
    expect(await balanceOf(kunde.companyId)).toBe(420);
    expect(await listClosedWorkRequests(kunde)).toMatchObject([{ status: "done", estimatedMinutes: 90, approvedMinutes: 180, bookedMinutes: 180 }]);
  });

  it("lehnt der Kunde ab, bleibt es bei der freigegebenen Zeit; der Admin darf mit neuem Grund noch einmal fragen", async () => {
    const { admin, kunde, r, buchen } = await laptop();
    await decideExtra(kunde, (await proposeExtra(admin, r.id, mehr)).id, false);
    await expect(buchen(105)).rejects.toMatchObject({ code: "NOT_APPROVED" });
    await decideExtra(kunde, (await proposeExtra(admin, r.id, { minutes: 15, reason: "nur das Nötigste" })).id, true);
    await buchen(105);
    expect((await listClosedWorkRequests(kunde))[0].extras.map((e) => [e.minutes, e.status])).toEqual([[90, "declined"], [15, "approved"]]);
  });

  it("dieselbe Arbeit an mehreren Tagen: alle Buchungen zusammen bleiben in der freigegebenen Zeit", async () => {
    const { admin, kunde, buchen } = await laptop();
    await buchen(60, false, "2026-12-10");
    expect((await listOpenWorkRequests(admin))[0]).toMatchObject({ status: "accepted", bookedMinutes: 60, approvedMinutes: 90 });
    await expect(buchen(45, true, "2026-12-14")).rejects.toMatchObject({ code: "NOT_APPROVED", details: { approvedMinutes: 30 } });
    await buchen(30, true, "2026-12-14");
    expect(await listOpenWorkRequests(admin)).toEqual([]);
    expect(await balanceOf(kunde.companyId)).toBe(510);
  });

  it("zwei gleichzeitige Buchungen können die Freigabe nicht zusammen überschreiten", async () => {
    const { kunde, buchen } = await laptop();
    const results = await Promise.allSettled([buchen(60, false), buchen(60, false)]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await balanceOf(kunde.companyId)).toBe(540);
  });

  it("auch nach dem Erledigen: Mit der Zustimmung geht die Arbeit weiter", async () => {
    const { admin, kunde, r, buchen } = await laptop();
    await buchen(90);
    const extra = await proposeExtra(admin, r.id, { minutes: 60, reason: "Drucker kam dazu" });
    expect((await listMyWorkRequests(kunde)).map((x) => x.status)).toEqual(["done"]); // der Kunde sieht die Frage
    await decideExtra(kunde, extra.id, true);
    expect((await listOpenWorkRequests(admin)).map((x) => x.status)).toEqual(["accepted"]);
    await buchen(60, true, "2026-12-20");
    expect(await balanceOf(kunde.companyId)).toBe(450);
  });

  it("eine stornierte Buchung gibt die freigegebene Zeit wieder frei", async () => {
    const { buchen, admin } = await laptop();
    const { booking } = await buchen(90);
    await cancelBooking(admin, booking.id, { reason: "falscher Tag" });
    await expect(buchen(90)).resolves.toMatchObject({ balanceMinutes: 510 });
  });

  it("entschieden wird genau einmal, und immer nur eine Frage ist offen", async () => {
    const { admin, kunde, r } = await laptop();
    const extra = await proposeExtra(admin, r.id, mehr);
    await expect(proposeExtra(admin, r.id, mehr)).rejects.toMatchObject({ code: "INVALID_STATUS" });
    const results = await Promise.allSettled([decideExtra(kunde, extra.id, true), decideExtra(kunde, extra.id, false)]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });

  it("nur der eigene Kunde entscheidet, nur der Admin fragt", async () => {
    const { admin, kunde, r } = await laptop();
    const fremd = await makeCustomer("Fremd GmbH");
    await expect(proposeExtra(kunde, r.id, mehr)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const extra = await proposeExtra(admin, r.id, mehr);
    await expect(decideExtra(fremd, extra.id, true)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(decideExtra(admin, extra.id, true)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("für neue oder abgelehnte Anfragen gibt es keine zusätzliche Zeit; mit gebuchter Arbeit kann man nicht mehr ablehnen", async () => {
    const { admin, kunde, r, buchen } = await laptop();
    const neu = await createWorkRequest(kunde, { description: "Neu", wantedDate: "2026-12-10", estimatedMinutes: 60 });
    await expect(proposeExtra(admin, neu.id, mehr)).rejects.toMatchObject({ code: "INVALID_STATUS" });
    await buchen(30, false);
    await expect(declineWorkRequest(admin, r.id, { reason: "x" })).rejects.toMatchObject({ code: "INVALID_STATUS" });
  });

  it("über die API: 14 Minuten und ein leerer Grund werden abgelehnt, ein Kunde darf nicht für den Admin fragen", async () => {
    const admin = await makeLogin("admin");
    const kunde = await makeLogin("customer");
    const actor = { userId: kunde.id, role: "customer", companyId: kunde.companyId } as const;
    const r = await createWorkRequest(actor, { description: "Laptop", wantedDate: "2026-12-10", estimatedMinutes: 90 });
    await acceptWorkRequest({ userId: admin.id, role: "admin", companyId: null }, r.id, { plannedDate: "2026-12-10" });
    const fragen = (body: unknown, cookie: string) => call(extraRoute, body, { cookie, params: { id: r.id } });
    expect((await fragen({ minutes: 14, reason: "x" }, admin.cookie)).status).toBe(400);
    expect((await fragen({ minutes: 15, reason: " " }, admin.cookie)).status).toBe(400);
    expect((await fragen({ minutes: 15, reason: "x" }, kunde.cookie)).status).toBe(403);
    const { status, json } = await fragen({ minutes: 15, reason: "x" }, admin.cookie);
    expect(status).toBe(201);
    expect((await call(approveRoute, {}, { cookie: kunde.cookie, params: { id: json.id } })).json.status).toBe("approved");
  });
});
