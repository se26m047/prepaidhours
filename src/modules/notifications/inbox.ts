import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import { db, type Tx } from "@/db/client";
import { notification, user } from "@/db/schema";
import { type Actor, requireActor } from "@/modules/auth/actor";

/**
 * US-14: Mitteilungen in der App. Sie werden in DERSELBEN Transaktion gespeichert wie das Ereignis:
 * keine Mitteilung ohne Ereignis, kein Ereignis ohne Mitteilung.
 */
export type Message = { title: string; body: string; href: string };

async function send(tx: Tx, recipients: { id: string }[], m: Message) {
  if (recipients.length > 0) await tx.insert(notification).values(recipients.map((r) => ({ userId: r.id, ...m })));
}

/** An alle Admins */
export async function tellAdmins(tx: Tx, m: Message) {
  await send(tx, await tx.select({ id: user.id }).from(user).where(eq(user.role, "admin")), m);
}

/** An alle Benutzer einer Firma */
export async function tellCompany(tx: Tx, companyId: string, m: Message) {
  await send(tx, await tx.select({ id: user.id }).from(user).where(eq(user.companyId, companyId)), m);
}

const unread = (userId: string) => and(eq(notification.userId, userId), isNull(notification.readAt));

/** Jeder sieht nur seine eigenen Mitteilungen, neueste zuerst */
export async function listMyNotifications(actor: Actor | null) {
  const { userId } = requireActor(actor);
  return db.select().from(notification).where(eq(notification.userId, userId)).orderBy(desc(notification.createdAt), desc(notification.id)).limit(50);
}

export async function countUnread(actor: Actor | null) {
  const { userId } = requireActor(actor);
  const [row] = await db.select({ n: count() }).from(notification).where(unread(userId));
  return row.n;
}

export async function markAllRead(actor: Actor | null) {
  const { userId } = requireActor(actor);
  await db.update(notification).set({ readAt: sql`now()` }).where(unread(userId));
  return { unread: 0 };
}
