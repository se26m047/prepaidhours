import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { workRequest } from "@/db/schema";
import { balanceOf, createBooking } from "@/modules/bookings/service";
import { createWorkRequest, declineWorkRequest, listMyWorkRequests, listOpenWorkRequests } from "@/modules/work-requests/service";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

const ask = { description: "Drucker einrichten", wantedDate: "2026-12-09", estimatedMinutes: 180 };

beforeEach(resetDb);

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
    const r = await createWorkRequest(kunde, ask);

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
    const r = await createWorkRequest(kunde, ask);
    const book = () => createBooking(admin, kunde.companyId, { workDate: "2026-12-09", description: "Drucker", durationMinutes: 180, workRequestId: r.id });

    const results = await Promise.allSettled([book(), book()]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(results.find((x) => x.status === "rejected")).toMatchObject({ reason: { code: "INVALID_STATUS" } });
    expect(await balanceOf(kunde.companyId)).toBe(420);
  });

  it("reicht das Guthaben nicht, bleibt die Anfrage offen", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 60);
    const r = await createWorkRequest(kunde, ask);

    await expect(createBooking(admin, kunde.companyId, { workDate: "2026-12-09", description: "Drucker", durationMinutes: 180, workRequestId: r.id }))
      .rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
    const [row] = await db.select().from(workRequest).where(eq(workRequest.id, r.id));
    expect(row.status).toBe("open");
  });

  it("eine Anfrage kann nicht mit einer Buchung einer anderen Firma erledigt werden", async () => {
    const admin = await makeAdmin();
    const a = await makeCustomer("A GmbH");
    const b = await makeCustomer("B GmbH");
    await paidPackage(b.companyId, 300);
    const r = await createWorkRequest(a, ask);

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
});
