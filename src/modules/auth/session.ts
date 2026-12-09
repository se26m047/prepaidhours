import { headers as nextHeaders } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import type { Actor } from "./actor";

/** Liest die Session und macht daraus einen Actor. Rolle und Firma kommen aus der Datenbank. */
export async function getActor(h: Headers): Promise<Actor | null> {
  const s = await auth.api.getSession({ headers: h });
  if (!s) return null;
  const u = s.user as typeof s.user & { role: string; companyId: string | null };
  if (u.role === "admin") return { userId: u.id, role: "admin", companyId: null };
  if (u.role === "customer" && u.companyId) return { userId: u.id, role: "customer", companyId: u.companyId };
  return null;
}

/** Für Seiten: ohne passende Rolle zum Login umleiten. Keine Sicherheitsgrenze, die prüfen die Services. */
export async function pageActor(role?: Actor["role"]): Promise<Actor> {
  const actor = await getActor(await nextHeaders());
  if (!actor) redirect("/login");
  if (role && actor.role !== role) redirect(actor.role === "admin" ? "/admin" : "/");
  return actor;
}
