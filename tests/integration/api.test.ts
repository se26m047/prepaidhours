import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { booking, pkg, workRequest } from "@/db/schema";
import { balanceOf, createBooking } from "@/modules/bookings/service";
import { createPackage, requestPackage } from "@/modules/packages/service";
import { POST as cancelRoute } from "@/app/api/admin/bookings/[id]/cancel/route";
import { POST as bookRoute } from "@/app/api/admin/companies/[id]/bookings/route";
import { POST as packageRoute } from "@/app/api/admin/companies/[id]/packages/route";
import { POST as companyRoute } from "@/app/api/admin/companies/route";
import { POST as confirmRoute } from "@/app/api/admin/packages/[id]/confirm/route";
import { POST as paidRoute } from "@/app/api/admin/packages/[id]/mark-paid/route";
import { POST as rejectRoute } from "@/app/api/admin/packages/[id]/reject/route";
import { POST as inviteRoute } from "@/app/api/admin/users/[id]/resend-invite/route";
import { POST as acceptRoute } from "@/app/api/admin/work-requests/[id]/accept/route";
import { POST as declineRoute } from "@/app/api/admin/work-requests/[id]/decline/route";
import { GET as csvRoute } from "@/app/api/me/bookings.csv/route";
import { POST as requestRoute } from "@/app/api/me/packages/route";
import { POST as workRoute } from "@/app/api/me/work-requests/route";
import { call, captureMails, makeLogin, ORIGIN } from "../api";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

const UUID = "00000000-0000-4000-8000-000000000000";
const work = { workDate: "2026-12-01", description: "Support", durationMinutes: 60 };

beforeEach(async () => {
  await resetDb();
  captureMails();
});
afterEach(() => vi.restoreAllMocks());

const ADMIN_ROUTES = [
  ["Kunden anlegen", companyRoute, { companyName: "X", name: "X", email: "x@example.test" }],
  ["Arbeit buchen", bookRoute, work],
  ["Paket anlegen", packageRoute, { hours: 5, hourlyRateCents: 9000 }],
  ["Paket bestätigen", confirmRoute, { hourlyRateCents: 9000 }],
  ["Paket ablehnen", rejectRoute, { reason: "x" }],
  ["Paket bezahlt", paidRoute, {}],
  ["Buchung stornieren", cancelRoute, { reason: "x" }],
  ["Einladung senden", inviteRoute, {}],
  ["Anfrage ablehnen", declineRoute, { reason: "x" }],
  ["Anfrage annehmen", acceptRoute, { plannedDate: "2026-12-10" }],
] as const;

describe("Berechtigung über die API (FA-02, NFA-02)", () => {
  it("Admin-Routen: ohne Login 401, als Kunde 403, und nichts ändert sich", async () => {
    const kunde = await makeLogin("customer");
    for (const [name, route, body] of ADMIN_ROUTES) {
      expect([name, (await call(route, body, { params: { id: kunde.companyId } })).status]).toEqual([name, 401]);
      expect([name, (await call(route, body, { params: { id: kunde.companyId }, cookie: kunde.cookie })).status]).toEqual([name, 403]);
    }
    expect(await db.select().from(pkg)).toEqual([]);
    expect(await db.select().from(booking)).toEqual([]);
  });

  it("Kunden-Routen: ohne Login 401, als Admin 403", async () => {
    const admin = await makeLogin("admin");
    for (const [route, body] of [[requestRoute, { hours: 5 }], [workRoute, { description: "x", wantedDate: "2026-12-09", estimatedMinutes: 60 }]] as const) {
      expect((await call(route, body)).status).toBe(401);
      expect((await call(route, body, { cookie: admin.cookie })).status).toBe(403);
    }
    expect((await csvRoute(new Request(`${ORIGIN}/api/me/bookings.csv`))).status).toBe(401);
  });

  it("eine mitgeschickte fremde Firma wird ignoriert, die Firma kommt aus der Session", async () => {
    const a = await makeLogin("customer", "A GmbH");
    const b = await makeCustomer("B GmbH");
    await call(requestRoute, { hours: 5, companyId: b.companyId }, { cookie: a.cookie });
    await call(workRoute, { description: "x", wantedDate: "2026-12-09", estimatedMinutes: 60, companyId: b.companyId }, { cookie: a.cookie });
    expect((await db.select().from(pkg)).map((p) => p.companyId)).toEqual([a.companyId]);
    expect((await db.select().from(workRequest)).map((r) => r.companyId)).toEqual([a.companyId]);
  });
});

describe("Schutz vor fremden Seiten (CSRF)", () => {
  it("falscher oder fehlender Origin wird abgelehnt, ein Formular (kein JSON) auch", async () => {
    const kunde = await makeLogin("customer");
    const post = (headers: Record<string, string>) => call(requestRoute, { hours: 5 }, { cookie: kunde.cookie, headers });
    expect((await post({ origin: "https://boese.example" })).status).toBe(403);
    expect((await post({ origin: "" })).status).toBe(403);
    expect((await post({ "content-type": "text/plain" })).status).toBe(415);
    expect(await db.select().from(pkg)).toEqual([]);
  });
});

describe("Ungültige Eingaben ergeben eine verständliche Antwort, nie einen Serverfehler", () => {
  it("kaputtes JSON ergibt 400", async () => {
    const kunde = await makeLogin("customer");
    expect(await call(requestRoute, "{kaputt", { cookie: kunde.cookie })).toMatchObject({ status: 400, json: { error: { code: "VALIDATION_ERROR" } } });
  });

  it.each([["unbekannte", UUID], ["keine gültige", "abc"]])("%s ID in der Adresse ergibt 404", async (_art, id) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { cookie } = await makeLogin("admin");
    for (const [name, route, body] of ADMIN_ROUTES.slice(1)) {
      expect([name, (await call(route, body, { cookie, params: { id } })).status]).toEqual([name, 404]);
    }
  });

  it("ein Stundensatz, der nicht in die Datenbank passt, ergibt 400", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { cookie } = await makeLogin("admin");
    const kunde = await makeCustomer();
    const r = await call(packageRoute, { hours: 5, hourlyRateCents: 99_999_999_999 }, { cookie, params: { id: kunde.companyId } });
    expect(r).toMatchObject({ status: 400, json: { error: { code: "VALIDATION_ERROR" } } });
  });

  it.each([0, -5, 0.1, 1000.25, "abc", null])("Paketanfrage mit %s Stunden wird abgelehnt", async (hours) => {
    const kunde = await makeLogin("customer");
    expect((await call(requestRoute, { hours }, { cookie: kunde.cookie })).status).toBe(400);
    expect(await db.select().from(pkg)).toEqual([]);
  });

  it("US-08: zu wenig Guthaben ergibt 409 mit dem Rest in der Meldung, gebucht wird nichts", async () => {
    const { cookie } = await makeLogin("admin");
    const kunde = await makeCustomer();
    await paidPackage(kunde.companyId, 60);
    const r = await call(bookRoute, { ...work, durationMinutes: 75 }, { cookie, params: { id: kunde.companyId } });
    expect(r).toMatchObject({ status: 409, json: { error: { code: "INSUFFICIENT_BALANCE", remainingMinutes: 60 } } });
    expect(r.json.error.message).toContain("1:00 h");
    expect(await balanceOf(kunde.companyId)).toBe(60);
    expect(await db.select().from(booking)).toEqual([]);
  });
});

describe("E-Mail fällt aus (US-04, mvp.md)", () => {
  it("die Paketanfrage bleibt gespeichert und der Kunde bekommt keinen Fehler", async () => {
    const kunde = await makeLogin("customer");
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => { throw new Error("Maildienst nicht erreichbar"); });
    expect((await call(requestRoute, { hours: 5 }, { cookie: kunde.cookie })).status).toBe(201);
    expect(await db.select().from(pkg)).toMatchObject([{ status: "requested", totalMinutes: 300 }]);
    expect(err).toHaveBeenCalled();
  });
});

describe("CSV-Export (US-11)", () => {
  const csv = async (cookie: string) => (await (await csvRoute(new Request(`${ORIGIN}/api/me/bookings.csv`, { headers: { cookie } }))).text()).replace(/^\uFEFF/, "");

  it("enthält nur die eigene Firma; Sonderzeichen zerstören die Spalten nicht", async () => {
    const admin = await makeAdmin();
    const a = await makeLogin("customer", "A GmbH");
    const b = await makeCustomer("B GmbH");
    await paidPackage(a.companyId, 300);
    await paidPackage(b.companyId, 300);
    await createBooking(admin, a.companyId, { ...work, description: 'Büro; "Server", neu' });
    await createBooking(admin, b.companyId, { ...work, description: "geheim" });
    expect((await csv(a.cookie)).split("\n")).toEqual(["Datum;Beschreibung;Minuten;Storniert", '2026-12-01;"Büro; ""Server"", neu";60;nein']);
  });

  it("exportiert auch mehr als eine Seite vollständig", async () => {
    const admin = await makeAdmin();
    const a = await makeLogin("customer");
    await db.insert(booking).values(Array.from({ length: 101 }, (_, i) => ({ companyId: a.companyId, createdBy: admin.userId, workDate: "2026-12-01", description: `Arbeit ${i}`, durationMinutes: 15 })));
    const lines = (await csv(a.cookie)).split("\n").slice(1);
    expect(new Set(lines).size).toBe(101);
  });

  it("eine Beschreibung, die wie eine Formel aussieht, wird in Excel nicht ausgeführt", async () => {
    const admin = await makeAdmin();
    const a = await makeLogin("customer");
    await paidPackage(a.companyId, 300);
    await createBooking(admin, a.companyId, { ...work, description: '=HYPERLINK("http://boese.example")' });
    expect(await csv(a.cookie)).toContain(`"'=HYPERLINK(`);
  });
});

describe("Statuswechsel über Firmengrenzen und in falscher Reihenfolge (FA-04)", () => {
  it("nur erlaubte Übergänge: abgelehnt bleibt abgelehnt, offen und bezahlt lassen sich nicht ablehnen", async () => {
    const { cookie } = await makeLogin("admin");
    const admin = await makeAdmin();
    const kunde = await makeCustomer();
    const weg = await requestPackage(kunde, { hours: 8 });
    const offen = await createPackage(admin, kunde.companyId, { hours: 5, hourlyRateCents: 9000 });
    const go = (route: Parameters<typeof call>[0], id: string, body: unknown = {}) => call(route, body, { cookie, params: { id } }).then((r) => r.status);

    expect(await go(rejectRoute, weg.id, { reason: "   " })).toBe(400); // Grund ist Pflicht
    expect(await go(paidRoute, weg.id)).toBe(409); // angefragt → bezahlt überspringt die Rechnung
    expect(await go(rejectRoute, weg.id, { reason: "doppelt" })).toBe(200);
    expect(await go(paidRoute, weg.id)).toBe(409);
    expect(await go(confirmRoute, weg.id, { hourlyRateCents: 9000 })).toBe(409);
    expect(await go(rejectRoute, offen.id, { reason: "x" })).toBe(409);
    expect(await balanceOf(kunde.companyId)).toBe(0);
    expect(await go(paidRoute, offen.id)).toBe(200);
    expect(await go(rejectRoute, offen.id, { reason: "x" })).toBe(409);
    expect(await balanceOf(kunde.companyId)).toBe(300);
  });

  it("gleichzeitig annehmen und ablehnen: genau eine Aktion gewinnt", async () => {
    const { cookie } = await makeLogin("admin");
    const p = await requestPackage(await makeCustomer(), { hours: 5 });
    const results = await Promise.all([call(confirmRoute, { hourlyRateCents: 9000 }, { cookie, params: { id: p.id } }), call(rejectRoute, { reason: "x" }, { cookie, params: { id: p.id } })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});
