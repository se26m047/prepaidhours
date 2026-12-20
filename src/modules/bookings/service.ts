import { and, asc, count, desc, eq, gt, inArray, isNull, sql, sum } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/db/client";
import { booking, bookingAllocation, company, pkg, user } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { type Actor, requireAdmin, requireCustomer } from "@/modules/auth/actor";
import { tellCompany } from "@/modules/notifications/inbox";
import { notifyLowBalance } from "@/modules/notifications/service";
import { completeWithBooking, reopenAfterCancel } from "@/modules/work-requests/service";
import { allocate } from "./allocate";
import { formatMinutes } from "@/lib/time";
import { calendarDay, quarterHours, requiredText } from "@/lib/validation";

/** US-09: unter 2 Stunden wird einmal gewarnt. */
export const LOW_BALANCE_MINUTES = 120;

export const bookingInput = z.object({
  workDate: calendarDay,
  description: requiredText("Beschreibung fehlt."),
  durationMinutes: quarterHours,
  // US-13: diese Buchung erledigt eine Arbeitsanfrage des Kunden
  workRequestId: z.uuid().optional(),
  // Pflicht, wenn länger gebucht wird, als der Kunde in der Anfrage geschätzt hat
  overrunReason: requiredText("Grund fehlt.").optional(),
});
export type BookingInput = z.infer<typeof bookingInput>;

export const cancelInput = z.object({ reason: requiredText("Grund fehlt.") });

/** Guthaben = Summe der Restminuten aller bezahlten Pakete (FA-03). */
export async function balanceOf(companyId: string, q: Tx | typeof db = db): Promise<number> {
  const [row] = await q
    .select({ total: sum(pkg.remainingMinutes).mapWith(Number) })
    .from(pkg)
    .where(and(eq(pkg.companyId, companyId), eq(pkg.status, "paid")));
  return row?.total ?? 0;
}

async function assertCompanyExists(tx: Tx, companyId: string) {
  const [c] = await tx.select({ id: company.id }).from(company).where(eq(company.id, companyId));
  if (!c) throw new AppError("NOT_FOUND", "Firma nicht gefunden.");
}

/**
 * Bucht Arbeitszeit (US-07, US-08). Alles in EINER Transaktion (ADR-002):
 * 1. bezahlte Pakete mit Rest sperren (FOR UPDATE), älteste zuerst
 * 2. reicht die Summe nicht: ganze Buchung ablehnen
 * 3. sonst Buchung speichern und Minuten auf die Pakete verteilen
 * Der CHECK auf remaining_minutes ist die zweite Sicherung, falls hier ein Fehler wäre.
 */
export async function createBooking(actor: Actor | null, companyId: string, raw: unknown) {
  const admin = requireAdmin(actor);
  const { workRequestId, overrunReason, ...input } = bookingInput.parse(raw);

  const result = await db.transaction(async (tx) => {
    await assertCompanyExists(tx, companyId);

    const packages = await tx
      .select({ id: pkg.id, remainingMinutes: pkg.remainingMinutes })
      .from(pkg)
      .where(and(eq(pkg.companyId, companyId), eq(pkg.status, "paid"), gt(pkg.remainingMinutes, 0)))
      .orderBy(asc(pkg.paidAt), asc(pkg.id))
      .for("update");

    const plan = allocate(packages, input.durationMinutes);
    if (!plan.ok) {
      throw new AppError(
        "INSUFFICIENT_BALANCE",
        `Nicht genug Guthaben. Übrig sind nur noch ${formatMinutes(plan.availableMinutes)}.`,
        { remainingMinutes: plan.availableMinutes },
      );
    }

    const [created] = await tx
      .insert(booking)
      .values({ companyId, createdBy: admin.userId, ...input })
      .returning();

    let overrun = "";
    if (workRequestId) {
      const { estimatedMinutes } = await completeWithBooking(tx, workRequestId, companyId, created.id);
      if (input.durationMinutes > estimatedMinutes) {
        if (!overrunReason) {
          throw new AppError("VALIDATION_ERROR", `Das ist länger als geschätzt (${formatMinutes(estimatedMinutes)}). Bitte schreiben Sie dem Kunden, warum.`);
        }
        await tx.update(booking).set({ overrunReason }).where(eq(booking.id, created.id));
        overrun = ` Geschätzt waren ${formatMinutes(estimatedMinutes)}: ${overrunReason}`;
      }
    }

    for (const a of plan.allocations) {
      await tx
        .update(pkg)
        .set({ remainingMinutes: sql`${pkg.remainingMinutes} - ${a.minutes}` })
        .where(eq(pkg.id, a.packageId));
      await tx.insert(bookingAllocation).values({ bookingId: created.id, packageId: a.packageId, companyId, minutes: a.minutes });
    }

    const available = packages.reduce((s, p) => s + p.remainingMinutes, 0);
    const newBalance = available - input.durationMinutes;

    await tellCompany(tx, companyId, {
      title: "Arbeit erledigt",
      body: `${input.description}: ${formatMinutes(input.durationMinutes)} abgebucht, noch ${formatMinutes(newBalance)} übrig.${overrun}`,
      href: "/verlauf",
    });

    // US-09: Warnflag in derselben Transaktion setzen. Nur wer es setzt, verschickt die Mail.
    let warn = false;
    if (newBalance < LOW_BALANCE_MINUTES) {
      const flagged = await tx
        .update(company)
        .set({ lowBalanceWarnedAt: sql`now()` })
        .where(and(eq(company.id, companyId), isNull(company.lowBalanceWarnedAt)))
        .returning({ id: company.id });
      warn = flagged.length > 0;
      if (warn) await tellCompany(tx, companyId, { title: "Ihr Guthaben wird knapp", body: `Nur noch ${formatMinutes(newBalance)} übrig. Am besten jetzt Stunden nachkaufen.`, href: "/paket-anfragen" });
    }
    return { booking: created, balanceMinutes: newBalance, warn };
  });

  // E-Mails erst nach dem Commit
  if (result.warn) {
    const customers = await db.select({ email: user.email }).from(user).where(eq(user.companyId, companyId));
    await Promise.all(customers.map((c) => notifyLowBalance(c.email, result.balanceMinutes)));
  }
  return { booking: result.booking, balanceMinutes: result.balanceMinutes };
}

/**
 * Storniert eine Buchung (US-10). Die Buchung bleibt gespeichert (FA-10).
 * Bedingtes Update: ein zweiter, gleichzeitiger Aufruf findet keine Zeile mehr.
 */
export async function cancelBooking(actor: Actor | null, bookingId: string, raw: unknown) {
  requireAdmin(actor);
  const { reason } = cancelInput.parse(raw);

  return db.transaction(async (tx) => {
    const [cancelled] = await tx
      .update(booking)
      .set({ cancelledAt: sql`now()`, cancelReason: reason })
      .where(and(eq(booking.id, bookingId), isNull(booking.cancelledAt)))
      .returning();
    if (!cancelled) {
      const [exists] = await tx.select({ id: booking.id }).from(booking).where(eq(booking.id, bookingId));
      if (!exists) throw new AppError("NOT_FOUND", "Buchung nicht gefunden.");
      throw new AppError("INVALID_STATUS", "Die Buchung ist schon storniert.");
    }

    await reopenAfterCancel(tx, bookingId);

    const allocations = await tx
      .select()
      .from(bookingAllocation)
      .where(eq(bookingAllocation.bookingId, bookingId));

    // Pakete in derselben Reihenfolge sperren wie beim Buchen (paid_at, id): kein Deadlock
    await tx
      .select({ id: pkg.id })
      .from(pkg)
      .where(inArray(pkg.id, allocations.map((a) => a.packageId)))
      .orderBy(asc(pkg.paidAt), asc(pkg.id))
      .for("update");

    for (const a of allocations) {
      await tx
        .update(pkg)
        .set({ remainingMinutes: sql`${pkg.remainingMinutes} + ${a.minutes}` })
        .where(eq(pkg.id, a.packageId));
    }

    const balance = await balanceOf(cancelled.companyId, tx);
    if (balance >= LOW_BALANCE_MINUTES) {
      await tx.update(company).set({ lowBalanceWarnedAt: null }).where(eq(company.id, cancelled.companyId));
    }
    await tellCompany(tx, cancelled.companyId, {
      title: "Buchung storniert",
      body: `${cancelled.description}: ${formatMinutes(cancelled.durationMinutes)} zurück auf Ihrem Guthaben. Grund: ${reason}`,
      href: "/verlauf",
    });
    return { booking: cancelled, balanceMinutes: balance };
  });
}

export const PAGE_SIZE = 50;

/** Nur intern: prüft keine Berechtigung, das machen die beiden Funktionen darunter. */
async function bookingsOf(companyId: string, page: number) {
  const offset = (Math.max(1, page) - 1) * PAGE_SIZE;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(booking)
      .where(eq(booking.companyId, companyId))
      .orderBy(desc(booking.workDate), desc(booking.createdAt), desc(booking.id))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ total: count() }).from(booking).where(eq(booking.companyId, companyId)),
  ]);
  return { rows, total, pageSize: PAGE_SIZE };
}

/** Verlauf einer Firma für den Admin, neueste zuerst */
export async function listBookings(actor: Actor | null, companyId: string, page = 1) {
  requireAdmin(actor);
  return bookingsOf(companyId, page);
}

/** Verlauf für den Kunden (US-03): nur die eigene Firma, die ID kommt aus der Session. */
export async function listMyBookings(actor: Actor | null, page = 1) {
  return bookingsOf(requireCustomer(actor), page);
}
