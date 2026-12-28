import { and, count, eq, gt, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { pkg, workRequest } from "@/db/schema";
import { AppError } from "@/lib/errors";

/** R-15: So viele Anfragen kann eine Firma pro Stunde schicken, je für Arbeit und für Stunden */
export const MAX_REQUESTS_PER_HOUR = 10;

/** Vorher lockCompany aufrufen, sonst zählen gleichzeitige Anfragen einander nicht mit. */
export async function assertRequestLimit(tx: Tx, companyId: string, kind: "work" | "package") {
  const since = sql`now() - interval '1 hour'`;
  const [{ n }] =
    kind === "work"
      ? await tx.select({ n: count() }).from(workRequest).where(and(eq(workRequest.companyId, companyId), gt(workRequest.createdAt, since)))
      : await tx.select({ n: count() }).from(pkg).where(and(eq(pkg.companyId, companyId), gt(pkg.requestedAt, since)));
  if (n >= MAX_REQUESTS_PER_HOUR) {
    throw new AppError("RATE_LIMITED", "Das sind sehr viele Anfragen in kurzer Zeit. Bitte versuchen Sie es in einer Stunde noch einmal.");
  }
}
