import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { workRequest } from "@/db/schema";
import { balanceOf, createBooking } from "@/modules/bookings/service";
import { acceptWorkRequest, createWorkRequest, declineWorkRequest, listClosedWorkRequests, listMyWorkRequests, listOpenWorkRequests } from "@/modules/work-requests/service";
import { listMyNotifications } from "@/modules/notifications/inbox";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

const ask = { description: "Drucker einrichten", wantedDate: "2026-12-09", estimatedMinutes: 180 };

beforeEach(resetDb);

/** Anfrage, die der Admin schon angenommen hat */
async function accepted(admin: Parameters<typeof acceptWorkRequest>[0], kunde: Parameters<typeof createWorkRequest>[0], input = ask) {
  const r = await createWorkRequest(kunde, input);
  await acceptWorkRequest(admin, r.id, { plannedDate: "2026-12-10" });
  return r;
}

describe("Arbeit anfragen (US-13)", () => {
  it("eine Anfrage ändert das Guthaben nicht und erscheint beim Admin", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);

    const r = await createWorkRequest(kunde, ask);
    expect(r.status).toBe("open");
    expect(await balanceOf(kunde.companyId)).toBe(300);
    expect((await listOpenWorkRequests(admin)).map((x) => x.id)).toEqual([r.id]);
    expect((await listMyWorkRequests(kunde)).map((x) => x.id)).toEqual([r.id]);
  });

  it("die Buchung erledigt die Anfrage, mit der tatsächlichen Dauer", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    const r = await accepted(admin, kunde);

    const { booking } = await createBooking(admin, kunde.companyId, { workDate: "2026-12-09", description: "Drucker eingerichtet", durationMinutes: 150, workRequestId: r.id });

    const [row] = await db.select().from(workRequest).where(eq(workRequest.id, r.id));
    expect(row.status).toBe("done");
    expect(row.bookingId).toBe(booking.id);
    expect(await balanceOf(kunde.companyId)).toBe(150);
    expect(await listOpenWorkRequests(admin)).toEqual([]);
  });

  it("zweimal gleichzeitig erledigen: nur eine Buchung, das Guthaben sinkt nur einmal", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 600);
    const r = await accepted(admin, kunde);
    const book = () => createBooking(admin, kunde.companyId, { workDate: "2026-12-09", description: "Drucker", durationMinutes: 180, workRequestId: r.id });

    const results = await Promise.allSettled([book(), book()]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(results.find((x) => x.status === "rejected")).toMatchObject({ reason: { code: "INVALID_STATUS" } });
    expect(await balanceOf(kunde.companyId)).toBe(420);
  });

  it("reicht das Guthaben nicht, bleibt die Anfrage angenommen", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 60);
    const r = await accepted(admin, kunde);

    await expect(createBooking(admin, kunde.companyId, { workDate: "2026-12-09", description: "Drucker", durationMinutes: 180, workRequestId: r.id }))
      .rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
    const [row] = await db.select().from(workRequest).where(eq(workRequest.id, r.id));
    expect(row.status).toBe("accepted");
  });

  it("eine Anfrage kann nicht mit einer Buchung einer anderen Firma erledigt werden", async () => {
    const admin = await makeAdmin();
    const a = await makeCustomer("A GmbH");
    const b = await makeCustomer("B GmbH");
    await paidPackage(b.companyId, 300);
    const r = await accepted(admin, a);

    await expect(createBooking(admin, b.companyId, { workDate: "2026-12-09", description: "x", durationMinutes: 60, workRequestId: r.id }))
      .rejects.toMatchObject({ code: "INVALID_STATUS" });
    expect(await balanceOf(b.companyId)).toBe(300);
  });

  it("ablehnen geht einmal, mit Grund; der Kunde sieht nur Anfragen der eigenen Firma", async () => {
    const admin = await makeAdmin();
    const a = await makeCustomer("A GmbH");
    const b = await makeCustomer("B GmbH");
    const r = await createWorkRequest(a, ask);

    const declined = await declineWorkRequest(admin, r.id, { reason: "Termin nicht möglich" });
    expect(declined.status).toBe("declined");
    await expect(declineWorkRequest(admin, r.id, { reason: "nochmal" })).rejects.toMatchObject({ code: "INVALID_STATUS" });
    expect((await listMyWorkRequests(a)).map((x) => x.declineReason)).toEqual(["Termin nicht möglich"]);
    expect(await listMyWorkRequests(b)).toEqual([]);
  });

  it("ein Admin kann keine Arbeit anfragen, ein Kunde nichts ablehnen", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await expect(createWorkRequest(admin, ask)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const r = await createWorkRequest(kunde, ask);
    await expect(declineWorkRequest(kunde, r.id, { reason: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("annehmen: Termin gesetzt, Guthaben unverändert, nur einmal möglich", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    const r = await createWorkRequest(kunde, ask);
    expect(await acceptWorkRequest(admin, r.id, { plannedDate: "2026-12-10" })).toMatchObject({ status: "accepted", plannedDate: "2026-12-10" });
    expect(await balanceOf(kunde.companyId)).toBe(300);
    await expect(acceptWorkRequest(admin, r.id, { plannedDate: "2026-12-11" })).rejects.toMatchObject({ code: "INVALID_STATUS" });
    await expect(acceptWorkRequest(kunde, r.id, { plannedDate: "2026-12-11" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("ohne Annahme kann nicht gebucht werden", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    const r = await createWorkRequest(kunde, ask);
    await expect(createBooking(admin, kunde.companyId, { workDate: "2026-12-09", description: "x", durationMinutes: 60, workRequestId: r.id })).rejects.toMatchObject({ code: "INVALID_STATUS" });
    expect(await balanceOf(kunde.companyId)).toBe(300);
  });

  it("1:30 h angefragt, 3:00 h gebucht: nur mit Begründung, und der Kunde sieht sie", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 600);
    const r = await accepted(admin, kunde, { ...ask, description: "Laptop einrichten", estimatedMinutes: 90 });
    const buchen = (durationMinutes: number, overrunReason?: string) =>
      createBooking(admin, kunde.companyId, { workDate: "2026-12-10", description: "Laptop eingerichtet", durationMinutes, workRequestId: r.id, overrunReason });

    await expect(buchen(180)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(await balanceOf(kunde.companyId)).toBe(600); // nichts gebucht, Anfrage weiter angenommen
    expect((await listOpenWorkRequests(admin))[0].status).toBe("accepted");

    await buchen(180, "Daten vom alten Gerät übertragen");
    expect(await balanceOf(kunde.companyId)).toBe(420);
    expect(await listClosedWorkRequests(kunde)).toMatchObject([{ status: "done", estimatedMinutes: 90, bookedMinutes: 180, overrunReason: "Daten vom alten Gerät übertragen" }]);
    expect((await listMyNotifications(kunde))[0].body).toContain("Geschätzt waren 1:30 h: Daten vom alten Gerät übertragen");
  });

  it("genau so lange wie geschätzt braucht keine Begründung", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    const r = await accepted(admin, kunde);
    await createBooking(admin, kunde.companyId, { workDate: "2026-12-10", description: "x", durationMinutes: 180, workRequestId: r.id, overrunReason: "nicht nötig" });
    expect((await listClosedWorkRequests(kunde))[0].overrunReason).toBeNull();
  });
});
