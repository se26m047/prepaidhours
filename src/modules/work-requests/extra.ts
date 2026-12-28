import { and, asc, eq, inArray, isNull, sql, sum } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/db/client";
import { booking, workRequest, workRequestExtra } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { formatMinutes } from "@/lib/time";
import { quarterHours, requiredText } from "@/lib/validation";
import { type Actor, requireAdmin, requireCustomer } from "@/modules/auth/actor";
import { lockCompany } from "@/modules/companies/lock";
import { tellAdmins, tellCompany } from "@/modules/notifications/inbox";

/**
 * US-13: Gebucht wird nur, was der Kunde freigegeben hat. Freigegeben ist seine eigene Schätzung plus jede
 * zusätzliche Zeit, der er zugestimmt hat. Zusätzliche Zeit hängt an der Anfrage wie Nachrichten an einem Gespräch:
 * mehrmals möglich, an verschiedenen Tagen, auch nachdem die Arbeit schon erledigt war.
 */
export const extraInput = z.object({
  minutes: quarterHours.max(24 * 60, "Höchstens 24 Stunden auf einmal."),
  reason: requiredText("Grund fehlt."),
});

export async function proposeExtra(actor: Actor | null, requestId: string, raw: unknown) {
  requireAdmin(actor);
  const input = extraInput.parse(raw);
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ companyId: workRequest.companyId }).from(workRequest).where(eq(workRequest.id, requestId));
    if (!found) throw new AppError("NOT_FOUND", "Anfrage nicht gefunden.");
    await lockCompany(tx, found.companyId);
    const [r] = await tx.select().from(workRequest).where(eq(workRequest.id, requestId));
    if (r.status !== "accepted" && r.status !== "done") throw new AppError("INVALID_STATUS", "Zusätzliche Zeit gibt es nur für angenommene oder erledigte Arbeiten.");
    const [open] = await tx.select({ id: workRequestExtra.id }).from(workRequestExtra).where(and(eq(workRequestExtra.workRequestId, requestId), eq(workRequestExtra.status, "proposed")));
    if (open) throw new AppError("INVALID_STATUS", "Der Kunde hat über die letzte Frage noch nicht entschieden.");

    const [created] = await tx.insert(workRequestExtra).values({ workRequestId: requestId, companyId: r.companyId, ...input }).returning();
    await tellCompany(tx, r.companyId, {
      title: "Bitte entscheiden: zusätzliche Zeit",
      body: `${r.description}: ${formatMinutes(input.minutes)} zusätzlich. Grund: ${input.reason}`,
      href: "/anfragen",
    });
    return created;
  });
}

/** Der Kunde entscheidet, genau einmal und nur für die eigene Firma. Gebucht wird dabei nichts. */
export async function decideExtra(actor: Actor | null, extraId: string, approve: boolean) {
  const companyId = requireCustomer(actor);
  return db.transaction(async (tx) => {
    await lockCompany(tx, companyId);
    const own = and(eq(workRequestExtra.id, extraId), eq(workRequestExtra.companyId, companyId));
    const [extra] = await tx
      .update(workRequestExtra)
      .set({ status: approve ? "approved" : "declined", decidedAt: sql`now()` })
      .where(and(own, eq(workRequestExtra.status, "proposed")))
      .returning();
    if (!extra) {
      const [exists] = await tx.select({ id: workRequestExtra.id }).from(workRequestExtra).where(own);
      if (!exists) throw new AppError("NOT_FOUND", "Nicht gefunden.");
      throw new AppError("INVALID_STATUS", "Darüber ist schon entschieden.");
    }
    // Eine schon erledigte Arbeit geht mit der neuen Zeit weiter
    if (approve) await reopen(tx, extra.workRequestId);
    const [r] = await tx.select({ description: workRequest.description }).from(workRequest).where(eq(workRequest.id, extra.workRequestId));
    await tellAdmins(tx, {
      title: approve ? "Zusätzliche Zeit freigegeben" : "Zusätzliche Zeit abgelehnt",
      body: `${r.description}: ${formatMinutes(extra.minutes)}`,
      href: "/admin/anfragen",
    });
    return extra;
  });
}

/** erledigt → angenommen. Bei jedem anderen Status passiert nichts. */
export async function reopen(tx: Tx, requestId: string) {
  await tx
    .update(workRequest)
    .set({ status: "accepted", plannedDate: sql`coalesce(${workRequest.plannedDate}, ${workRequest.wantedDate})`, closedAt: null })
    .where(and(eq(workRequest.id, requestId), eq(workRequest.status, "done")));
}

export type Extra = typeof workRequestExtra.$inferSelect;
export type Thread = { extras: Extra[]; approvedMinutes: number; bookedMinutes: number };

/** Zu jeder Anfrage: die Fragen nach zusätzlicher Zeit, die freigegebene und die schon gebuchte Zeit */
export async function withThread<R extends { id: string; estimatedMinutes: number }>(rows: R[], q: Tx | typeof db = db): Promise<(R & Thread)[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const extras = await q.select().from(workRequestExtra).where(inArray(workRequestExtra.workRequestId, ids)).orderBy(asc(workRequestExtra.createdAt));
  const booked = await q
    .select({ id: booking.workRequestId, minutes: sum(booking.durationMinutes).mapWith(Number) })
    .from(booking)
    .where(and(inArray(booking.workRequestId, ids), isNull(booking.cancelledAt)))
    .groupBy(booking.workRequestId);
  return rows.map((r) => {
    const own = extras.filter((e) => e.workRequestId === r.id);
    return {
      ...r,
      extras: own,
      approvedMinutes: r.estimatedMinutes + own.filter((e) => e.status === "approved").reduce((s, e) => s + e.minutes, 0),
      bookedMinutes: booked.find((b) => b.id === r.id)?.minutes ?? 0,
    };
  });
}
