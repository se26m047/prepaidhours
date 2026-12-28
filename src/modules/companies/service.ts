import { randomUUID } from "node:crypto";
import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { company, user } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { type Actor, requireActor, requireAdmin, requireCustomer } from "@/modules/auth/actor";
import { sendInviteLink } from "@/modules/auth/password-links";
import { assertId, requiredText } from "@/lib/validation";
import { balanceSql } from "./balance";
import { LOW_BALANCE_MINUTES } from "@/modules/bookings/service";

export const createCustomerInput = z.object({
  companyName: requiredText("Firmenname fehlt.", 200),
  name: requiredText("Name fehlt.", 200),
  email: z.email("Keine gültige E-Mail-Adresse.").transform((e) => e.toLowerCase()),
});

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/**
 * Admin legt Firma und Kunden an (US-05). Der Kunde hat noch kein Passwort,
 * er bekommt eine Einladung mit einem Link, der 48 Stunden gilt.
 */
export async function createCustomer(actor: Actor | null, raw: unknown) {
  requireAdmin(actor);
  const input = createCustomerInput.parse(raw);
  let created: { companyId: string; userId: string };
  try {
    created = await db.transaction(async (tx) => {
      const [c] = await tx.insert(company).values({ name: input.companyName }).returning({ id: company.id });
      const [u] = await tx
        .insert(user)
        .values({ id: randomUUID(), name: input.name, email: input.email, role: "customer", companyId: c.id })
        .returning({ id: user.id });
      return { companyId: c.id, userId: u.id };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new AppError("EMAIL_TAKEN", "Diese E-Mail-Adresse wird schon verwendet.");
    throw err;
  }
  // Schlägt der Versand fehl, ist der Kunde trotzdem angelegt: Der Admin sieht es sofort und kann es neu versuchen
  return { ...created, inviteSent: await sendInviteLink(created.userId, input.email) };
}

/** Neue Einladung, der alte Link wird ungültig (US-05). */
export async function resendInvite(actor: Actor | null, userId: string) {
  requireAdmin(actor);
  const [u] = await db.select({ email: user.email, role: user.role }).from(user).where(eq(user.id, userId));
  if (!u || u.role !== "customer") throw new AppError("NOT_FOUND", "Kunde nicht gefunden.");
  return { inviteSent: await sendInviteLink(userId, u.email) };
}

export async function listCompanies(actor: Actor | null) {
  requireAdmin(actor);
  return db
    .select({
      id: company.id,
      name: company.name,
      balanceMinutes: balanceSql,
      inviteFailed: sql<boolean>`exists (select 1 from ${user} u where u.company_id = "company"."id" and u.invite_failed_at is not null)`,
    })
    .from(company)
    .orderBy(asc(company.name));
}

/** Firmen unter 2 h Guthaben, für den Admin-Eingang */
export async function listLowBalance(actor: Actor | null) {
  const all = await listCompanies(actor);
  return all.filter((c) => c.balanceMinutes < LOW_BALANCE_MINUTES);
}

export async function getCompany(actor: Actor | null, companyId: string) {
  requireAdmin(actor);
  assertId(companyId);
  const [c] = await db
    .select({ id: company.id, name: company.name, balanceMinutes: balanceSql })
    .from(company)
    .where(eq(company.id, companyId));
  if (!c) throw new AppError("NOT_FOUND", "Firma nicht gefunden.");
  const contacts = await db
    .select({ id: user.id, name: user.name, email: user.email, inviteFailedAt: user.inviteFailedAt })
    .from(user)
    .where(eq(user.companyId, companyId));
  return { ...c, contacts };
}

/** Für den Kunden: Name und Guthaben der eigenen Firma */
export async function getMyCompany(actor: Actor | null) {
  const companyId = requireCustomer(actor);
  const [c] = await db
    .select({ id: company.id, name: company.name, balanceMinutes: balanceSql })
    .from(company)
    .where(eq(company.id, companyId));
  return c;
}

/** Für die Konto-Seite: wer angemeldet ist und, bei Kunden, für welche Firma */
export async function getProfile(actor: Actor | null) {
  const a = requireActor(actor);
  const [u] = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, a.userId));
  if (!u) throw new AppError("NOT_FOUND", "Konto nicht gefunden.");
  const companyName = a.role === "customer" ? (await getMyCompany(a)).name : null;
  return { ...u, role: a.role, companyName };
}
