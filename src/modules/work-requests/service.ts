import { and, asc, desc, eq, gt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/db/client";
import { company, workRequest } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { type Actor, requireAdmin, requireCustomer } from "@/modules/auth/actor";
import { calendarDay, quarterHours, requiredText } from "@/lib/validation";
import { balanceSql } from "@/modules/companies/balance";
import { notifyWorkRequested } from "@/modules/notifications/service";

/**
 * US-13: Kunde fragt Arbeit an. Die Anfrage bucht nichts und ändert kein Guthaben.
 * Erledigt wird sie, wenn der Admin die tatsächliche Arbeit bucht (createBooking mit workRequestId).
 */
export const workRequestInput = z.object({
  description: requiredText("Bitte beschreiben Sie kurz, was gemacht werden soll."),
  wantedDate: calendarDay,
  estimatedMinutes: quarterHours.max(24 * 60, "Höchstens 24 Stunden pro Anfrage."),
});

export const declineInput = z.object({ reason: requiredText("Grund fehlt.") });

/** Abgelehnte Anfragen sieht der Kunde noch zwei Wochen */
const SHOW_DECLINED_DAYS = 14;

export async function createWorkRequest(actor: Actor | null, raw: unknown) {
  const companyId = requireCustomer(actor);
  const input = workRequestInput.parse(raw);
  const [created] = await db
    .insert(workRequest)
    .values({ companyId, requestedBy: actor!.userId, ...input })
    .returning();
  // Nach dem Speichern: geht die Mail verloren, steht die Anfrage trotzdem auf „Heute“.
  const [c] = await db.select({ name: company.name }).from(company).where(eq(company.id, companyId));
  await notifyWorkRequested(c.name, created.description, created.wantedDate, created.estimatedMinutes);
  return created;
}

/** Für den Kunden: offene Anfragen und kürzlich abgelehnte, neueste zuerst */
export async function listMyWorkRequests(actor: Actor | null) {
  const companyId = requireCustomer(actor);
  return db
    .select()
    .from(workRequest)
    .where(
      and(
        eq(workRequest.companyId, companyId),
        or(
          eq(workRequest.status, "open"),
          and(eq(workRequest.status, "declined"), gt(workRequest.closedAt, sql`now() - make_interval(days => ${SHOW_DECLINED_DAYS})`)),
        ),
      ),
    )
    .orderBy(desc(workRequest.createdAt));
}

/** Für den Admin: offene Anfragen, optional nur einer Firma, nach Wunschtermin */
export async function listOpenWorkRequests(actor: Actor | null, companyId?: string) {
  requireAdmin(actor);
  return db
    .select({
      id: workRequest.id,
      description: workRequest.description,
      wantedDate: workRequest.wantedDate,
      estimatedMinutes: workRequest.estimatedMinutes,
      createdAt: workRequest.createdAt,
      companyId: company.id,
      companyName: company.name,
      balanceMinutes: balanceSql,
    })
    .from(workRequest)
    .innerJoin(company, eq(company.id, workRequest.companyId))
    .where(companyId ? and(eq(workRequest.status, "open"), eq(workRequest.companyId, companyId)) : eq(workRequest.status, "open"))
    .orderBy(asc(workRequest.wantedDate), asc(workRequest.createdAt));
}

/** Bedingtes Update: nur eine offene Anfrage lässt sich ablehnen, und nur einmal */
export async function declineWorkRequest(actor: Actor | null, id: string, raw: unknown) {
  requireAdmin(actor);
  const { reason } = declineInput.parse(raw);
  const [row] = await db
    .update(workRequest)
    .set({ status: "declined", declineReason: reason, closedAt: sql`now()` })
    .where(and(eq(workRequest.id, id), eq(workRequest.status, "open")))
    .returning();
  if (!row) throw await closedOrMissing(id);
  return row;
}

/**
 * Wird von createBooking in DERSELBEN Transaktion aufgerufen: Die Anfrage gilt nur als erledigt,
 * wenn die Buchung gespeichert wird, und eine Anfrage kann nur einmal erledigt werden.
 * Die Firma muss übereinstimmen (zusätzlich sichert das der Fremdschlüssel booking_id + company_id).
 */
export async function completeWithBooking(tx: Tx, id: string, companyId: string, bookingId: string) {
  const [row] = await tx
    .update(workRequest)
    .set({ status: "done", bookingId, closedAt: sql`now()` })
    .where(and(eq(workRequest.id, id), eq(workRequest.companyId, companyId), eq(workRequest.status, "open")))
    .returning({ id: workRequest.id });
  if (!row) throw await closedOrMissing(id, tx);
}

/**
 * Wird von cancelBooking in derselben Transaktion aufgerufen: Ohne gültige Buchung ist die Arbeit
 * nicht abgerechnet. Die Anfrage ist wieder offen und kann richtig gebucht werden.
 */
export async function reopenAfterCancel(tx: Tx, bookingId: string) {
  await tx
    .update(workRequest)
    .set({ status: "open", bookingId: null, closedAt: null })
    .where(eq(workRequest.bookingId, bookingId));
}

async function closedOrMissing(id: string, q: Tx | typeof db = db) {
  const [r] = await q.select({ status: workRequest.status }).from(workRequest).where(eq(workRequest.id, id));
  if (!r) return new AppError("NOT_FOUND", "Anfrage nicht gefunden.");
  return new AppError("INVALID_STATUS", r.status === "done" ? "Diese Anfrage ist schon erledigt." : r.status === "declined" ? "Diese Anfrage wurde abgelehnt." : "Diese Anfrage gehört zu einer anderen Firma.");
}
