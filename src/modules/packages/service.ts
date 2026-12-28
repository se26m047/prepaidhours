import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { company, pkg } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { type Actor, requireAdmin, requireCustomer } from "@/modules/auth/actor";
import { balanceOf, LOW_BALANCE_MINUTES } from "@/modules/bookings/service";
import { lockCompany } from "@/modules/companies/lock";
import { assertRequestLimit } from "@/modules/companies/request-limit";
import { tellAdmins, tellCompany } from "@/modules/notifications/inbox";
import { formatDate, formatMinutes } from "@/lib/time";
import { notifyPackageRequested } from "@/modules/notifications/service";
import { requiredText } from "@/lib/validation";
import { todaySql, VALID_MONTHS } from "./validity";
import { STATUS_LABEL } from "./labels";

// Stunden in Viertelstunden (z. B. 2.5), gespeichert als Minuten.
const hours = z
  .number()
  .positive("Stunden müssen größer als 0 sein.")
  .max(1000)
  .refine((h) => Number.isInteger(h * 4), "Stunden nur in Viertelstunden.");
const rateCents = z.number().int().positive("Stundensatz muss größer als 0 sein.").max(1_000_000, "Höchstens 10.000 € pro Stunde.");

export const requestInput = z.object({ hours });
export const createInput = z.object({ hours, hourlyRateCents: rateCents });
export const confirmInput = z.object({ hourlyRateCents: rateCents });
export const rejectInput = z.object({ reason: requiredText("Grund fehlt.") });

/** Kunde fragt ein Paket an (US-04). Das Guthaben ändert sich dadurch nicht. */
export async function requestPackage(actor: Actor | null, raw: unknown) {
  const companyId = requireCustomer(actor);
  const input = requestInput.parse(raw);
  const { created, c } = await db.transaction(async (tx) => {
    const c = await lockCompany(tx, companyId);
    await assertRequestLimit(tx, companyId, "package");
    const [created] = await tx
      .insert(pkg)
      .values({ companyId, status: "requested", totalMinutes: Math.round(input.hours * 60) })
      .returning();
    await tellAdmins(tx, { title: `${c.name} möchte Stunden kaufen`, body: `${formatMinutes(created.totalMinutes)} angefragt. Bitte annehmen oder ablehnen.`, href: "/admin" });
    return { created, c };
  });
  // Nach dem Speichern: geht die Mail verloren, sieht der Admin die Anfrage trotzdem im Eingang.
  await notifyPackageRequested(c.name, created.totalMinutes);
  return created;
}

/** Admin legt ein Paket direkt an (US-06), Status open. */
export async function createPackage(actor: Actor | null, companyId: string, raw: unknown) {
  requireAdmin(actor);
  const input = createInput.parse(raw);
  const [c] = await db.select({ id: company.id }).from(company).where(eq(company.id, companyId));
  if (!c) throw new AppError("NOT_FOUND", "Firma nicht gefunden.");
  const [created] = await db
    .insert(pkg)
    .values({
      companyId,
      status: "open",
      totalMinutes: Math.round(input.hours * 60),
      hourlyRateCents: input.hourlyRateCents,
    })
    .returning();
  return created;
}

/**
 * Jeder Statuswechsel ist ein bedingtes Update (ADR-002, nach dem Review):
 * er wirkt nur aus dem erlaubten Ausgangszustand. Ein Doppelklick findet keine Zeile mehr.
 */
async function noRowError(packageId: string): Promise<never> {
  const [exists] = await db.select({ status: pkg.status }).from(pkg).where(eq(pkg.id, packageId));
  if (!exists) throw new AppError("NOT_FOUND", "Paket nicht gefunden.");
  throw new AppError("INVALID_STATUS", `Das geht nicht, das Paket ist schon „${STATUS_LABEL[exists.status]}“.`);
}

/** requested → open, mit Stundensatz */
export async function confirmPackage(actor: Actor | null, packageId: string, raw: unknown) {
  requireAdmin(actor);
  const { hourlyRateCents } = confirmInput.parse(raw);
  const row = await db.transaction(async (tx) => {
    const [open] = await tx
      .update(pkg)
      .set({ status: "open", hourlyRateCents })
      .where(and(eq(pkg.id, packageId), eq(pkg.status, "requested")))
      .returning();
    if (open) await tellCompany(tx, open.companyId, { title: "Stunden angenommen", body: `Die Rechnung über ${formatMinutes(open.totalMinutes)} kommt per E-Mail. Nach der Zahlung steht das Guthaben bereit.`, href: "/" });
    return open;
  });
  return row ?? noRowError(packageId);
}

/** requested → rejected, mit Grund (US-04) */
export async function rejectPackage(actor: Actor | null, packageId: string, raw: unknown) {
  requireAdmin(actor);
  const { reason } = rejectInput.parse(raw);
  const row = await db.transaction(async (tx) => {
    const [rejected] = await tx
      .update(pkg)
      .set({ status: "rejected", rejectReason: reason })
      .where(and(eq(pkg.id, packageId), eq(pkg.status, "requested")))
      .returning();
    if (rejected) await tellCompany(tx, rejected.companyId, { title: "Stunden abgelehnt", body: `${formatMinutes(rejected.totalMinutes)}: ${reason}`, href: "/" });
    return rejected;
  });
  return row ?? noRowError(packageId);
}

/** open → paid: das Guthaben steigt um die Stunden des Pakets (US-06) */
export async function markPaid(actor: Actor | null, packageId: string) {
  requireAdmin(actor);
  const row = await db.transaction(async (tx) => {
    const [found] = await tx.select({ companyId: pkg.companyId }).from(pkg).where(eq(pkg.id, packageId));
    if (!found) return null;
    await lockCompany(tx, found.companyId);
    const [paid] = await tx
      .update(pkg)
      .set({ status: "paid", remainingMinutes: sql`${pkg.totalMinutes}`, paidAt: sql`now()`, expiresOn: sql`(${todaySql} + interval '1 month' * ${VALID_MONTHS})::date` })
      .where(and(eq(pkg.id, packageId), eq(pkg.status, "open")))
      .returning();
    if (!paid) return null;
    // US-09: wieder über 2 h, dann darf später erneut gewarnt werden
    if ((await balanceOf(paid.companyId, tx)) >= LOW_BALANCE_MINUTES) {
      await tx.update(company).set({ lowBalanceWarnedAt: null }).where(eq(company.id, paid.companyId));
    }
    await tellCompany(tx, paid.companyId, { title: "Zahlung eingegangen", body: `${formatMinutes(paid.totalMinutes)} stehen jetzt auf Ihrem Guthaben bereit, gültig bis ${formatDate(paid.expiresOn!)}.`, href: "/" });
    return paid;
  });
  return row ?? noRowError(packageId);
}

/** Nur intern: prüft keine Berechtigung, das machen die beiden Funktionen darunter. */
async function packagesOf(companyId: string) {
  return db.select().from(pkg).where(eq(pkg.companyId, companyId)).orderBy(desc(pkg.requestedAt));
}

export async function listPackages(actor: Actor | null, companyId: string) {
  requireAdmin(actor);
  return packagesOf(companyId);
}

export async function listMyPackages(actor: Actor | null) {
  return packagesOf(requireCustomer(actor));
}

/** Admin-Eingang: Pakete aller Firmen in einem Status, älteste zuerst */
export async function listByStatus(actor: Actor | null, status: "requested" | "open") {
  requireAdmin(actor);
  return db
    .select({
      id: pkg.id,
      status: pkg.status,
      totalMinutes: pkg.totalMinutes,
      hourlyRateCents: pkg.hourlyRateCents,
      requestedAt: pkg.requestedAt,
      companyId: company.id,
      companyName: company.name,
    })
    .from(pkg)
    .innerJoin(company, eq(company.id, pkg.companyId))
    .where(eq(pkg.status, status))
    .orderBy(asc(pkg.requestedAt));
}
