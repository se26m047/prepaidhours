import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { company, pkg, user } from "@/db/schema";
import { today } from "@/lib/time";
import type { Actor } from "@/modules/auth/actor";

export async function resetDb() {
  await db.execute(sql`truncate work_request_extra, work_request, booking_allocation, booking, package, "user", company, verification, rate_limit restart identity cascade`);
}

export async function makeAdmin(): Promise<Actor> {
  const id = randomUUID();
  await db.insert(user).values({ id, name: "Admin", email: `${id}@admin.test`, role: "admin" });
  return { userId: id, role: "admin", companyId: null };
}

export async function makeCustomer(name = "Muster GmbH"): Promise<Extract<Actor, { role: "customer" }>> {
  const [c] = await db.insert(company).values({ name }).returning();
  const id = randomUUID();
  await db.insert(user).values({ id, name: "Kunde", email: `${id}@kunde.test`, role: "customer", companyId: c.id });
  return { userId: id, role: "customer", companyId: c.id };
}

/** Ein bezahltes Paket; paidAt steuert die Reihenfolge beim Abbuchen */
export async function paidPackage(companyId: string, minutes: number, paidAt = new Date(), expiresOn = today(700)) {
  const [p] = await db
    .insert(pkg)
    .values({ companyId, status: "paid", totalMinutes: minutes, remainingMinutes: minutes, hourlyRateCents: 9000, paidAt, expiresOn })
    .returning();
  return p;
}
