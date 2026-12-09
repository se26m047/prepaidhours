import { AppError } from "@/lib/errors";

// Wer gerade handelt. Kommt immer aus der Session, nie aus der URL (NFA-02).
export type Actor =
  | { userId: string; role: "admin"; companyId: null }
  | { userId: string; role: "customer"; companyId: string };

export function requireActor(actor: Actor | null): Actor {
  if (!actor) throw new AppError("UNAUTHENTICATED", "Bitte melde dich an.");
  return actor;
}

export function requireAdmin(actor: Actor | null): Extract<Actor, { role: "admin" }> {
  const a = requireActor(actor);
  if (a.role !== "admin") throw new AppError("FORBIDDEN", "Nur für Admins.");
  return a;
}

/** Gibt die Firma des Kunden zurück. Jede Kundenabfrage filtert nur mit dieser ID. */
export function requireCustomer(actor: Actor | null): string {
  const a = requireActor(actor);
  if (a.role !== "customer") throw new AppError("FORBIDDEN", "Nur für Kunden.");
  return a.companyId;
}
