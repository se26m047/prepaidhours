import { eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { company } from "@/db/schema";
import { AppError } from "@/lib/errors";

/**
 * Sperrt eine Firma bis zum Ende der Transaktion. Alles, was ihr Guthaben ändert (buchen, stornieren, bezahlen),
 * läuft damit nacheinander und sieht immer den aktuellen Stand, auch für die Warnung unter 2 h (US-09, R-09).
 * Immer als ERSTE Sperre holen, vor den Paketen: Dann gibt es keinen Deadlock.
 * NO KEY UPDATE reicht: Neue Zeilen mit einem Fremdschlüssel auf die Firma werden nicht blockiert.
 */
export async function lockCompany(tx: Tx, companyId: string) {
  const [c] = await tx.select({ id: company.id, name: company.name }).from(company).where(eq(company.id, companyId)).for("no key update");
  if (!c) throw new AppError("NOT_FOUND", "Firma nicht gefunden.");
  return c;
}
