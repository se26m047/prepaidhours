import { randomUUID } from "node:crypto";
import { vi } from "vitest";
import { db } from "@/db/client";
import { account, company, user } from "@/db/schema";
import { hashPassword } from "@/modules/auth/password";
import { auth } from "@/modules/auth/auth";

// Hilfen für Tests, die wie ein Browser über die API gehen: echte Anmeldung, echte Cookies, echte Routen.

export const ORIGIN = "http://localhost:3000";
export const PASSWORD = "ein-langes-passwort";

type Route = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;

export async function call(route: Route, body: unknown, opts: { cookie?: string; params?: Record<string, string>; headers?: Record<string, string> } = {}) {
  const req = new Request(`${ORIGIN}/api/test`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json", ...(opts.cookie ? { cookie: opts.cookie } : {}), ...opts.headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  // wie Next.js: bei Adressen ohne [id] gibt es keine Parameter
  const res = await route(req, { params: Promise.resolve(opts.params) as Promise<Record<string, string>> });
  return { status: res.status, json: await res.json() };
}

/** Aufruf der Better-Auth-Routen (/api/auth/...) */
export function authCall(path: string, body: unknown, headers: Record<string, string> = {}) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

export async function login(email: string, password = PASSWORD) {
  const res = await authCall("/sign-in/email", { email, password });
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return { status: res.status, json: await res.json(), cookie };
}

/** Benutzer mit Passwort, wie ihn das Seed-Skript anlegt */
export async function makeLogin(role: "admin" | "customer", companyName = "Muster GmbH") {
  const id = randomUUID();
  const email = `${id}@example.test`;
  const companyId = role === "customer" ? (await db.insert(company).values({ name: companyName }).returning())[0].id : null;
  await db.insert(user).values({ id, name: "Test", email, role, companyId });
  await db.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(PASSWORD) });
  const { cookie } = await login(email);
  return { id, email, companyId: companyId as string, cookie };
}

/** Fängt die E-Mails ab, die ohne BREVO_API_KEY in der Konsole landen */
export function captureMails() {
  const spy = vi.spyOn(console, "info").mockImplementation(() => {});
  const all = () =>
    spy.mock.calls.map(([line]) => {
      const m = /^\n\[E-Mail an (.+?)\] (.+?)\n([\s\S]*)\n$/.exec(String(line));
      if (!m) throw new Error(`Keine E-Mail: ${line}`);
      return { to: m[1], subject: m[2], text: m[3] };
    });
  return { all, clear: () => spy.mockClear(), spy };
}

/** Holt das Token aus dem Link in einer Einladung oder Reset-Mail */
export function tokenFrom(text: string) {
  const m = /reset-password\/([^?\s]+)/.exec(text);
  if (!m) throw new Error(`Kein Link in: ${text}`);
  return m[1];
}
