import { sql } from "drizzle-orm";
import { pkg } from "@/db/schema";

// Guthaben einer Firma als Spalte in einer Abfrage auf company (FA-03).
// Spalten bewusst mit Tabellennamen: Drizzle lässt sie in einer Abfrage über nur eine Tabelle weg,
// dann würde die Unterabfrage "company_id" = "id" innerhalb von package vergleichen.
export const balanceSql = sql<number>`coalesce((select sum(p.remaining_minutes) from ${pkg} p where p.company_id = "company"."id" and p.status = 'paid'), 0)`.mapWith(Number);
