import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { account, company, user, verification } from "@/db/schema";
import { getActor } from "@/modules/auth/session";
import { createCustomer, resendInvite } from "@/modules/companies/service";
import { authCall, captureMails, login, makeLogin, PASSWORD, tokenFrom } from "../api";
import { makeAdmin, resetDb } from "../helpers";

const HOUR = 60 * 60 * 1000;
const NEW = "ein-neues-passwort";
const neu = { companyName: "Neu GmbH", name: "Nina Neu", email: "Nina@Neu.example" };
const setPassword = (token: string, newPassword = NEW) => authCall("/reset-password", { token, newPassword });
const forgot = (email: string) => authCall("/request-password-reset", { email, redirectTo: "http://localhost:3000/passwort-setzen" });

let mails: ReturnType<typeof captureMails>;
beforeEach(async () => {
  await resetDb();
  mails = captureMails();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Nur die Uhr der App vorstellen, Timer laufen normal weiter */
const jump = (ms: number) => vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + ms });

describe("Login (US-01)", () => {
  it("falsches Passwort, unbekannte E-Mail und Konto ohne Passwort ergeben dieselbe Antwort", async () => {
    const kunde = await makeLogin("customer");
    await createCustomer(await makeAdmin(), neu);
    const answers = [await login(kunde.email, "falsches-passwort"), await login("niemand@example.test", "falsches-passwort"), await login("nina@neu.example", "falsches-passwort")];
    for (const a of answers) {
      expect(a.status).toBe(401);
      expect(a.json).toEqual(answers[0].json);
      expect(a.cookie).toBe("");
    }
  });

  it("die Session liefert Rolle und Firma des angemeldeten Benutzers", async () => {
    const kunde = await makeLogin("customer");
    expect(await getActor(new Headers({ cookie: kunde.cookie }))).toEqual({ userId: kunde.id, role: "customer", companyId: kunde.companyId });
    expect(await getActor(new Headers())).toBeNull();
    expect(await getActor(new Headers({ cookie: kunde.cookie.slice(0, -6) + "xxxxxx" }))).toBeNull();
  });

  it("niemand kann sich selbst registrieren", async () => {
    const res = await authCall("/sign-up/email", { email: "fremd@example.test", password: PASSWORD, name: "Fremd", role: "admin" });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await db.select().from(user)).toEqual([]);
  });

  it("nach 5 Versuchen pro Minute ist Schluss, auch mit richtigem Passwort", async () => {
    const kunde = await makeLogin("customer"); // 1. Versuch
    for (let i = 0; i < 4; i++) expect((await login(kunde.email, "falsches-passwort")).status).toBe(401);
    expect((await login(kunde.email)).status).toBe(429);
  });

  it("das Limit lässt sich hinter Cloudflare nicht mit gefälschtem X-Forwarded-For umgehen", async () => {
    const tryFrom = (fake: string) =>
      authCall("/sign-in/email", { email: "niemand@example.test", password: "falsches-passwort" }, { "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": `${fake}` });
    for (let i = 1; i <= 5; i++) expect((await tryFrom(`198.51.100.${i}`)).status).toBe(401);
    expect((await tryFrom("198.51.100.99")).status).toBe(429);
  });
});

describe("Kunden anlegen und einladen (US-05, FA-11)", () => {
  it("legt Firma und Kunde an; mit dem Link aus der Mail setzt er sein Passwort und kann sich anmelden", async () => {
    const created = await createCustomer(await makeAdmin(), neu);
    expect(mails.all()).toHaveLength(1);
    const [mail] = mails.all();
    expect(mail.to).toBe("nina@neu.example");
    expect(mail.text).toContain("48 Stunden");

    expect((await setPassword(tokenFrom(mail.text))).status).toBe(200);
    const s = await login("nina@neu.example", NEW);
    expect(s.status).toBe(200);
    expect(await getActor(new Headers({ cookie: s.cookie }))).toMatchObject({ role: "customer", companyId: created.companyId });

    const [row] = await db.select().from(account).where(eq(account.userId, created.userId));
    expect(row.password).toMatch(/^\$argon2id\$/); // NFA-02, auch auf diesem Weg
  });

  it.each([
    ["Firmenname", { ...neu, companyName: "  " }],
    ["Name", { ...neu, name: "" }],
    ["E-Mail", { ...neu, email: "abc" }],
  ])("ohne gültigen Wert für %s entsteht nichts", async (_feld, input) => {
    await expect(createCustomer(await makeAdmin(), input)).rejects.toThrow();
    expect(await db.select().from(company)).toEqual([]);
    expect(mails.all()).toEqual([]);
  });

  it("dieselbe E-Mail gleichzeitig zweimal: ein Kunde, keine verwaiste Firma", async () => {
    const admin = await makeAdmin();
    const results = await Promise.allSettled([createCustomer(admin, neu), createCustomer(admin, { ...neu, companyName: "Andere GmbH", email: "NINA@neu.example" })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: { code: "EMAIL_TAKEN" } });
    expect(await db.select().from(company)).toHaveLength(1);
  });

  it("der Link gilt nach 47:59 h noch", async () => {
    await createCustomer(await makeAdmin(), neu);
    jump(48 * HOUR - 60_000);
    expect((await setPassword(tokenFrom(mails.all()[0].text))).status).toBe(200);
  });

  it("der Link gilt nach 48:01 h nicht mehr", async () => {
    await createCustomer(await makeAdmin(), neu);
    jump(48 * HOUR + 60_000);
    expect((await setPassword(tokenFrom(mails.all()[0].text))).status).toBe(400);
    expect(await db.select().from(account)).toEqual([]);
  });

  it("nach dem erneuten Senden gilt nur noch der neue Link", async () => {
    const admin = await makeAdmin();
    const { userId } = await createCustomer(admin, neu);
    await resendInvite(admin, userId);
    const [alt, neuerLink] = mails.all().map((m) => tokenFrom(m.text));
    expect((await setPassword(alt)).status).toBe(400);
    expect((await setPassword(neuerLink)).status).toBe(200);
  });

  it("die Mail nennt die Gültigkeit, die der Link wirklich hat", async () => {
    const admin = await makeAdmin();
    const aktiv = await makeLogin("customer");
    await createCustomer(admin, neu);
    mails.clear();

    // Admin schickt einem Kunden MIT Passwort einen neuen Zugang: 48 h
    await resendInvite(admin, aktiv.id);
    // Kunde OHNE Passwort nutzt „Passwort vergessen“: 1 h
    await forgot("nina@neu.example");

    for (const m of mails.all()) {
      const [v] = await db.select().from(verification).where(eq(verification.identifier, `reset-password:${tokenFrom(m.text)}`));
      const hours = Math.round((v.expiresAt.getTime() - Date.now()) / HOUR);
      expect(m.text).toContain(hours === 1 ? "1 Stunde" : `${hours} Stunden`);
    }
    expect(mails.all()).toHaveLength(2);
  });
});

describe("Passwort vergessen (US-12)", () => {
  it("antwortet für bekannte und unbekannte E-Mail gleich, schickt aber nur an die bekannte", async () => {
    const kunde = await makeLogin("customer");
    const a = await forgot(kunde.email);
    const b = await forgot("niemand@example.test");
    expect([b.status, await b.json()]).toEqual([a.status, await a.json()]);
    expect(mails.all().map((m) => m.to)).toEqual([kunde.email]);
  });

  it("danach gilt nur das neue Passwort, und alle Geräte sind abgemeldet", async () => {
    const kunde = await makeLogin("customer");
    const zweitesGeraet = await login(kunde.email);
    await forgot(kunde.email);
    const token = tokenFrom(mails.all()[0].text);
    expect((await setPassword(token)).status).toBe(200);

    expect(await getActor(new Headers({ cookie: kunde.cookie }))).toBeNull();
    expect(await getActor(new Headers({ cookie: zweitesGeraet.cookie }))).toBeNull();
    expect((await login(kunde.email, PASSWORD)).status).toBe(401);
    expect((await login(kunde.email, NEW)).status).toBe(200);
    expect((await setPassword(token, "noch-ein-passwort")).status).toBe(400); // nur einmal benutzbar
  });

  it.each([[59, 200], [61, 400]])("der Link nach %i Minuten ergibt Status %i", async (minutes, status) => {
    const kunde = await makeLogin("customer");
    await forgot(kunde.email);
    jump(minutes * 60_000);
    expect((await setPassword(tokenFrom(mails.all()[0].text))).status).toBe(status);
  });

  it("ein Passwort mit 9 Zeichen wird abgelehnt, mit 10 angenommen", async () => {
    const kunde = await makeLogin("customer");
    await forgot(kunde.email);
    const token = tokenFrom(mails.all()[0].text);
    expect((await setPassword(token, "123456789")).status).toBe(400);
    expect((await setPassword(token, "1234567890")).status).toBe(200);
  });
});
