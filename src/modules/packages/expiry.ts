import { and, asc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { company, pkg, user } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { formatDate, formatMinutes, today } from "@/lib/time";
import { calendarDay, requiredText } from "@/lib/validation";
import { type Actor, requireAdmin } from "@/modules/auth/actor";
import { balanceOf, LOW_BALANCE_MINUTES } from "@/modules/bookings/service";
import { lockCompany } from "@/modules/companies/lock";
import { tellCompany } from "@/modules/notifications/inbox";
import { notifyExpiry } from "@/modules/notifications/service";
import { todaySql } from "./validity";

/** 90 und 30 Tage vorher, 0 = verfallen. Der dringendste zuerst: Es geht immer nur der aktuelle Hinweis raus. */
const NOTICES = [0, 30, 90] as const;

export function expiryText(notice: number, minutes: number, expiresOn: string) {
  return notice === 0
    ? { title: "Stunden verfallen", body: `${formatMinutes(minutes)} waren bis ${formatDate(expiresOn)} gültig und zählen nicht mehr zu Ihrem Guthaben. Ihr Dienstleister kann sie verlängern.` }
    : { title: "Stunden verfallen bald", body: `${formatMinutes(minutes)} gelten nur noch bis ${formatDate(expiresOn)}. Fragen Sie rechtzeitig Arbeit an.` };
}

/**
 * Läuft einmal am Tag (npm run job:expiry, siehe docs/hosting.md). Mehrfach starten schadet nicht:
 * Jedes Paket merkt sich den letzten Hinweis, und das bedingte Update vergibt ihn nur einmal.
 */
export async function sendExpiryNotices() {
  let sent = 0;
  for (const notice of NOTICES) {
    const due = and(
      eq(pkg.status, "paid"),
      gt(pkg.remainingMinutes, 0),
      notice === 0 ? sql`${pkg.expiresOn} < ${todaySql}` : sql`${pkg.expiresOn} - ${todaySql} between 0 and ${notice}`,
      or(isNull(pkg.expiryNotice), gt(pkg.expiryNotice, notice)),
    );
    for (const { id } of await db.select({ id: pkg.id }).from(pkg).where(due).orderBy(asc(pkg.expiresOn))) {
      const p = await db.transaction(async (tx) => {
        const [row] = await tx.update(pkg).set({ expiryNotice: notice }).where(and(eq(pkg.id, id), due)).returning();
        if (row) await tellCompany(tx, row.companyId, { ...expiryText(notice, row.remainingMinutes, row.expiresOn!), href: "/" });
        return row;
      });
      if (!p) continue;
      sent++;
      const customers = await db.select({ email: user.email }).from(user).where(eq(user.companyId, p.companyId));
      await Promise.all(customers.map((c) => notifyExpiry(c.email, expiryText(notice, p.remainingMinutes, p.expiresOn!))));
    }
  }
  return sent;
}

export const extendInput = z.object({ expiresOn: calendarDay, reason: requiredText("Grund fehlt.") });

/** US-15: Admin verlängert Stunden, auch schon verfallene. Der Kunde sieht den Grund. */
export async function extendPackage(actor: Actor | null, packageId: string, raw: unknown) {
  requireAdmin(actor);
  const { expiresOn, reason } = extendInput.parse(raw);
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ companyId: pkg.companyId }).from(pkg).where(eq(pkg.id, packageId));
    if (!found) throw new AppError("NOT_FOUND", "Paket nicht gefunden.");
    await lockCompany(tx, found.companyId);
    const [p] = await tx.select().from(pkg).where(eq(pkg.id, packageId));
    if (p.status !== "paid" || p.remainingMinutes === 0) throw new AppError("INVALID_STATUS", "Verlängern geht nur bei bezahlten Stunden, von denen noch etwas übrig ist.");
    if (expiresOn <= p.expiresOn! || expiresOn < today()) throw new AppError("VALIDATION_ERROR", `Das neue Datum muss nach dem ${formatDate(p.expiresOn!)} und in der Zukunft liegen.`);

    const [extended] = await tx.update(pkg).set({ expiresOn, extensionReason: reason, expiryNotice: null }).where(eq(pkg.id, packageId)).returning();
    if ((await balanceOf(p.companyId, tx)) >= LOW_BALANCE_MINUTES) {
      await tx.update(company).set({ lowBalanceWarnedAt: null }).where(eq(company.id, p.companyId));
    }
    await tellCompany(tx, p.companyId, { title: "Stunden verlängert", body: `${formatMinutes(p.remainingMinutes)} gelten jetzt bis ${formatDate(expiresOn)}. Grund: ${reason}`, href: "/" });
    return extended;
  });
}
