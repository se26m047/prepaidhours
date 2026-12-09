import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { company, pkg } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { type Actor, requireAdmin, requireCustomer } from "@/modules/auth/actor";
import { balanceOf, LOW_BALANCE_MINUTES } from "@/modules/bookings/service";
import { notifyPackageRequested } from "@/modules/notifications/service";
import { STATUS_LABEL } from "./labels";

// Stunden in Viertelstunden (z. B. 2.5), gespeichert als Minuten.
const hours = z
  .number()
  .positive("Stunden müssen größer als 0 sein.")
  .max(1000)
  .refine((h) => Number.isInteger(h * 4), "Stunden nur in Viertelstunden.");
const rateCents = z.number().int().positive("Stundensatz muss größer als 0 sein.");

export const requestInput = z.object({ hours });
export const createInput = z.object({ hours, hourlyRateCents: rateCents });
export const confirmInput = z.object({ hourlyRateCents: rateCents });
export const rejectInput = z.object({ reason: z.string().trim().min(1, "Grund fehlt.").max(500) });

/** Kunde fragt ein Paket an (US-04). Das Guthaben ändert sich dadurch nicht. */
export async function requestPackage(actor: Actor | null, raw: unknown) {
  const companyId = requireCustomer(actor);
  const input = requestInput.parse(raw);
  const [created] = await db
    .insert(pkg)
    .values({ companyId, status: "requested", totalMinutes: Math.round(input.hours * 60) })
    .returning();
  // Nach dem Speichern: geht die Mail verloren, sieht der Admin die Anfrage trotzdem im Eingang.
  const [c] = await db.select({ name: company.name }).from(company).where(eq(company.id, companyId));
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
  const [row] = await db
    .update(pkg)
    .set({ status: "open", hourlyRateCents })
    .where(and(eq(pkg.id, packageId), eq(pkg.status, "requested")))
    .returning();
  return row ?? noRowError(packageId);
}

/** requested → rejected, mit Grund (US-04) */
export async function rejectPackage(actor: Actor | null, packageId: string, raw: unknown) {
  requireAdmin(actor);
  const { reason } = rejectInput.parse(raw);
  const [row] = await db
    .update(pkg)
    .set({ status: "rejected", rejectReason: reason })
    .where(and(eq(pkg.id, packageId), eq(pkg.status, "requested")))
    .returning();
  return row ?? noRowError(packageId);
}

/** open → paid: das Guthaben steigt um die Stunden des Pakets (US-06) */
export async function markPaid(actor: Actor | null, packageId: string) {
  requireAdmin(actor);
  const row = await db.transaction(async (tx) => {
    const [paid] = await tx
      .update(pkg)
      .set({ status: "paid", remainingMinutes: sql`${pkg.totalMinutes}`, paidAt: sql`now()` })
      .where(and(eq(pkg.id, packageId), eq(pkg.status, "open")))
      .returning();
    if (!paid) return null;
    // US-09: wieder über 2 h, dann darf später erneut gewarnt werden
    if ((await balanceOf(paid.companyId, tx)) >= LOW_BALANCE_MINUTES) {
      await tx.update(company).set({ lowBalanceWarnedAt: null }).where(eq(company.id, paid.companyId));
    }
    return paid;
  });
  return row ?? noRowError(packageId);
}

export async function listPackages(companyId: string) {
  return db.select().from(pkg).where(eq(pkg.companyId, companyId)).orderBy(desc(pkg.requestedAt));
}

export function listMyPackages(actor: Actor | null) {
  return listPackages(requireCustomer(actor));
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

export const listRequests = (actor: Actor | null) => listByStatus(actor, "requested");
