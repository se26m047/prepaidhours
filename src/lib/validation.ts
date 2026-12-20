import { z } from "zod";
import { AppError } from "@/lib/errors";

// Gemeinsame Eingaberegeln. Was hier durchkommt, kann PostgreSQL auch speichern.

/** Pflichttext: ohne Leerraum am Rand, höchstens 500 Zeichen, ohne NUL (kann PostgreSQL nicht speichern) */
export const requiredText = (message: string, max = 500) =>
  z.string().trim().min(1, message).max(max, `Höchstens ${max} Zeichen.`).refine((s) => !s.includes("\u0000"), "Ungültiges Zeichen im Text.");

/** Kalendertag als JJJJ-MM-TT, in einem sinnvollen Bereich (PostgreSQL kennt kein Jahr 0) */
export const calendarDay = z.iso
  .date({ message: "Datum im Format JJJJ-MM-TT angeben." })
  .refine((d) => d >= "2000-01-01" && d <= "2100-12-31", "Das Datum liegt nicht in einem gültigen Bereich.");

/** Arbeitszeit in 15-Minuten-Schritten (FA-06) */
export const quarterHours = z
  .number()
  .int()
  .positive("Dauer muss größer als 0 sein.")
  .multipleOf(15, "Dauer nur in 15-Minuten-Schritten.");

/** Eine ID aus der Adresse, die keine UUID ist, gibt es nicht: 404 statt Datenbankfehler */
export function assertId(id: string) {
  if (!z.uuid().safeParse(id).success) throw new AppError("NOT_FOUND", "Nicht gefunden.");
}
