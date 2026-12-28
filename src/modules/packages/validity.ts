import { and, eq, gte, sql } from "drizzle-orm";
import { pkg } from "@/db/schema";

/** US-15: So lange gelten bezahlte Stunden, gerechnet ab dem Tag der Zahlung */
export const VALID_MONTHS = 24;

/** Heutiger Tag in Wien, von der Datenbank bestimmt (der Server läuft in UTC) */
export const todaySql = sql`(now() at time zone 'Europe/Vienna')::date`;

/** Nur diese Pakete zählen zum Guthaben: bezahlt und nicht verfallen (FA-03, US-15) */
export const usable = and(eq(pkg.status, "paid"), gte(pkg.expiresOn, todaySql));
