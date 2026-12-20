import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { verification, workRequest } from "@/db/schema";
import { balanceOf, cancelBooking, createBooking, listBookings } from "@/modules/bookings/service";
import { resendInvite } from "@/modules/companies/service";
import { listPackages } from "@/modules/packages/service";
import { acceptWorkRequest, createWorkRequest, listMyWorkRequests, listOpenWorkRequests } from "@/modules/work-requests/service";
import { authCall, captureMails, makeLogin, tokenFrom } from "../api";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

// Regressionstests zu den bestätigten Befunden aus dem AI-Code-Review (docs/review.md).

let mails: ReturnType<typeof captureMails>;
beforeEach(async () => {
  await resetDb();
  mails = captureMails();
});
afterEach(() => vi.restoreAllMocks());

describe("Review-Befunde", () => {
  it("R-03: wird die Buchung storniert, ist die Arbeitsanfrage wieder angenommen und kann neu gebucht werden", async () => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    const r = await createWorkRequest(kunde, { description: "Drucker", wantedDate: "2026-12-09", estimatedMinutes: 60 });
    await acceptWorkRequest(admin, r.id, { plannedDate: "2026-12-09" });
    const buchen = (durationMinutes: number) => createBooking(admin, kunde.companyId, { workDate: "2026-12-09", description: "Drucker", durationMinutes, workRequestId: r.id, overrunReason: "Test" });

    const { booking: falsch } = await buchen(240);
    await cancelBooking(admin, falsch.id, { reason: "falsche Dauer" });
    expect((await listOpenWorkRequests(admin)).map((x) => x.id)).toEqual([r.id]);
    expect((await listMyWorkRequests(kunde)).map((x) => x.status)).toEqual(["accepted"]);

    const { booking: richtig } = await buchen(60);
    const [row] = await db.select().from(workRequest).where(eq(workRequest.id, r.id));
    expect(row).toMatchObject({ status: "done", bookingId: richtig.id });
    expect(await balanceOf(kunde.companyId)).toBe(240);
  });

  it.each(["0000-01-01", "1999-12-31", "2101-01-01"])("R-04: das Datum %s wird beim Buchen abgelehnt, nicht erst von der Datenbank", async (workDate) => {
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 300);
    await expect(createBooking(admin, kunde.companyId, { workDate, description: "x", durationMinutes: 15 })).rejects.toMatchObject({ name: "ZodError" });
  });

  it("R-06: nach dem Zurücksetzen gilt auch kein anderer, früher verschickter Link mehr", async () => {
    const admin = await makeAdmin();
    const kunde = await makeLogin("customer");
    await resendInvite(admin, kunde.id); // Link 1, gilt 48 h
    await authCall("/request-password-reset", { email: kunde.email }); // Link 2
    const [link1, link2] = mails.all().map((m) => tokenFrom(m.text));
    expect((await authCall("/reset-password", { token: link2, newPassword: "ein-neues-passwort" })).status).toBe(200);
    expect((await authCall("/reset-password", { token: link1, newPassword: "vom-alten-link-gesetzt" })).status).toBe(400);
    expect(await db.select().from(verification)).toEqual([]);
  });

  it("R-16: Listen einer beliebigen Firma bekommt nur ein Admin", async () => {
    const a = await makeCustomer("A GmbH");
    const b = await makeCustomer("B GmbH");
    await expect(listBookings(a, b.companyId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listPackages(a, b.companyId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listBookings(null, b.companyId)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });
});
