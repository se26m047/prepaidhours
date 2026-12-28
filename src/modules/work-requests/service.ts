import { and, asc, desc, eq, gt, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/db/client";
import { booking, company, workRequest } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { type Actor, requireActor, requireAdmin, requireCustomer } from "@/modules/auth/actor";
import { calendarDay, quarterHours, requiredText } from "@/lib/validation";
import { lockCompany } from "@/modules/companies/lock";
import { assertRequestLimit } from "@/modules/companies/request-limit";
import { balanceSql } from "@/modules/companies/balance";
import { tellAdmins, tellCompany } from "@/modules/notifications/inbox";
import { formatDate, formatMinutes } from "@/lib/time";
import { notifyWorkRequested } from "@/modules/notifications/service";

/**
 * US-13: Kunde fragt Arbeit an. Die Anfrage bucht nichts und ändert kein Guthaben.
 * Der Admin nimmt sie mit einem Termin an, macht die Arbeit und bucht danach die tatsächliche Dauer
 * (createBooking mit workRequestId). Erst dann sinkt das Guthaben.
 */
export const workRequestInput = z.object({
  description: requiredText("Bitte beschreiben Sie kurz, was gemacht werden soll."),
  wantedDate: calendarDay,
  estimatedMinutes: quarterHours.max(24 * 60, "Höchstens 24 Stunden pro Anfrage."),
});

export const declineInput = z.object({ reason: requiredText("Grund fehlt.") });

export const acceptInput = z.object({ plannedDate: calendarDay });

/** Noch nicht abgeschlossen: angefragt oder angenommen */
const ACTIVE = ["open", "accepted"] as const;

/** Abgelehnte Anfragen sieht der Kunde noch zwei Wochen */
const SHOW_DECLINED_DAYS = 14;

export async function createWorkRequest(actor: Actor | null, raw: unknown) {
  const companyId = requireCustomer(actor);
  const input = workRequestInput.parse(raw);
  const { created, c } = await db.transaction(async (tx) => {
    const c = await lockCompany(tx, companyId);
    await assertRequestLimit(tx, companyId, "work");
    const [created] = await tx
      .insert(workRequest)
      .values({ companyId, requestedBy: actor!.userId, ...input })
      .returning();
    await tellAdmins(tx, {
      title: `${c.name} fragt Arbeit an`,
      body: `${created.description}, gewünscht am ${formatDate(created.wantedDate)}, geschätzt ${formatMinutes(created.estimatedMinutes)}`,
      href: "/admin/anfragen",
    });
    return { created, c };
  });
  // Nach dem Speichern: geht die Mail verloren, steht die Anfrage trotzdem auf „Heute“.
  await notifyWorkRequested(c.name, created.description, created.wantedDate, created.estimatedMinutes);
  return created;
}

/** Für den Kunden: laufende Anfragen und kürzlich abgelehnte, neueste zuerst */
export async function listMyWorkRequests(actor: Actor | null) {
  const companyId = requireCustomer(actor);
  return db
    .select()
    .from(workRequest)
    .where(
      and(
        eq(workRequest.companyId, companyId),
        or(
          inArray(workRequest.status, ACTIVE),
          and(eq(workRequest.status, "declined"), gt(workRequest.closedAt, sql`now() - make_interval(days => ${SHOW_DECLINED_DAYS})`)),
        ),
      ),
    )
    .orderBy(desc(workRequest.createdAt));
}

/** Für den Admin: alle noch nicht erledigten Anfragen (angefragt oder angenommen), nach Termin */
export async function listOpenWorkRequests(actor: Actor | null, companyId?: string) {
  requireAdmin(actor);
  return db
    .select({
      id: workRequest.id,
      description: workRequest.description,
      status: workRequest.status,
      wantedDate: workRequest.wantedDate,
      plannedDate: workRequest.plannedDate,
      estimatedMinutes: workRequest.estimatedMinutes,
      createdAt: workRequest.createdAt,
      companyId: company.id,
      companyName: company.name,
      balanceMinutes: balanceSql,
    })
    .from(workRequest)
    .innerJoin(company, eq(company.id, workRequest.companyId))
    .where(and(inArray(workRequest.status, ACTIVE), companyId ? eq(workRequest.companyId, companyId) : undefined))
    .orderBy(asc(sql`coalesce(${workRequest.plannedDate}, ${workRequest.wantedDate})`), asc(workRequest.createdAt));
}

/** Abgeschlossene Anfragen mit gebuchter Dauer: für den Admin alle, für den Kunden die eigenen */
export async function listClosedWorkRequests(actor: Actor | null) {
  const own = requireActor(actor).role === "admin" ? undefined : eq(workRequest.companyId, requireCustomer(actor));
  return db
    .select({
      id: workRequest.id,
      companyName: company.name,
      description: workRequest.description,
      status: workRequest.status,
      estimatedMinutes: workRequest.estimatedMinutes,
      declineReason: workRequest.declineReason,
      closedAt: workRequest.closedAt,
      bookedMinutes: booking.durationMinutes,
      overrunReason: booking.overrunReason,
    })
    .from(workRequest)
    .innerJoin(company, eq(company.id, workRequest.companyId))
    .leftJoin(booking, eq(booking.id, workRequest.bookingId))
    .where(and(inArray(workRequest.status, ["done", "declined"]), own))
    .orderBy(desc(workRequest.closedAt))
    .limit(50);
}

/** angefragt → angenommen, mit dem Termin, an dem die Arbeit gemacht wird. Gebucht wird dabei nichts. */
export async function acceptWorkRequest(actor: Actor | null, id: string, raw: unknown) {
  requireAdmin(actor);
  const { plannedDate } = acceptInput.parse(raw);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(workRequest)
      .set({ status: "accepted", plannedDate })
      .where(and(eq(workRequest.id, id), eq(workRequest.status, "open")))
      .returning();
    if (!row) throw await notPossible(id, tx);
    await tellCompany(tx, row.companyId, {
      title: "Ihre Anfrage ist angenommen",
      body: `${row.description}, geplant am ${formatDate(plannedDate)}. Abgebucht wird erst, wenn die Arbeit erledigt ist.`,
      href: "/anfragen",
    });
    return row;
  });
}

/** Ablehnen geht, solange die Arbeit nicht erledigt ist, und nur einmal (bedingtes Update) */
export async function declineWorkRequest(actor: Actor | null, id: string, raw: unknown) {
  requireAdmin(actor);
  const { reason } = declineInput.parse(raw);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(workRequest)
      .set({ status: "declined", declineReason: reason, closedAt: sql`now()` })
      .where(and(eq(workRequest.id, id), inArray(workRequest.status, ACTIVE)))
      .returning();
    if (!row) throw await notPossible(id, tx);
    await tellCompany(tx, row.companyId, { title: "Ihre Anfrage wurde abgelehnt", body: `${row.description}: ${reason}`, href: "/anfragen" });
    return row;
  });
}

/**
 * Wird von createBooking in DERSELBEN Transaktion aufgerufen: Die Anfrage gilt nur als erledigt,
 * wenn die Buchung gespeichert wird. Erledigen geht nur einmal und nur, wenn sie vorher angenommen wurde.
 * Die Firma muss übereinstimmen (zusätzlich sichert das der Fremdschlüssel booking_id + company_id).
 */
export async function completeWithBooking(tx: Tx, id: string, companyId: string, bookingId: string) {
  const [row] = await tx
    .update(workRequest)
    .set({ status: "done", bookingId, closedAt: sql`now()` })
    .where(and(eq(workRequest.id, id), eq(workRequest.companyId, companyId), eq(workRequest.status, "accepted")))
    .returning({ estimatedMinutes: workRequest.estimatedMinutes });
  if (!row) throw await notPossible(id, tx, companyId);
  return row;
}

/**
 * Wird von cancelBooking in derselben Transaktion aufgerufen: Ohne gültige Buchung ist die Arbeit
 * nicht abgerechnet. Die Anfrage ist wieder angenommen und kann richtig gebucht werden.
 */
export async function reopenAfterCancel(tx: Tx, bookingId: string) {
  await tx
    .update(workRequest)
    .set({ status: "accepted", plannedDate: sql`coalesce(${workRequest.plannedDate}, ${workRequest.wantedDate})`, bookingId: null, closedAt: null })
    .where(eq(workRequest.bookingId, bookingId));
}

const WHY_NOT = {
  open: "Diese Anfrage muss zuerst angenommen werden.",
  accepted: "Diese Anfrage ist schon angenommen.",
  done: "Diese Anfrage ist schon erledigt.",
  declined: "Diese Anfrage wurde abgelehnt.",
} as const;

async function notPossible(id: string, tx: Tx, companyId?: string) {
  const [r] = await tx.select({ status: workRequest.status, companyId: workRequest.companyId }).from(workRequest).where(eq(workRequest.id, id));
  if (!r) return new AppError("NOT_FOUND", "Anfrage nicht gefunden.");
  if (companyId && r.companyId !== companyId) return new AppError("INVALID_STATUS", "Diese Anfrage gehört zu einer anderen Firma.");
  return new AppError("INVALID_STATUS", WHY_NOT[r.status]);
}
