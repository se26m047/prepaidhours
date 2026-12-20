// Zeiten werden als ganze Minuten gespeichert und als h:mm angezeigt.
export function formatMinutes(minutes: number): string {
  const sign = minutes < 0 ? "-" : "";
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${h}:${m.toString().padStart(2, "0")} h`;
}

export function formatCents(cents: number): string {
  return new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" }).format(cents / 100);
}

// Der Server läuft in UTC, angezeigt wird immer Wiener Zeit.
const TIME_ZONE = "Europe/Vienna";

/** Zeitpunkt (Date) in Wiener Zeit, reines Datum (JJJJ-MM-TT) unverändert */
export function formatDate(value: string | Date): string {
  const [d, timeZone] = typeof value === "string" ? [new Date(value), "UTC"] : [value, TIME_ZONE];
  return new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone }).format(d);
}

/** Zeitpunkt mit Uhrzeit in Wiener Zeit, z. B. „20.12.2026, 14:05“ */
export function formatDateTime(value: Date): string {
  return `${formatDate(value)}, ${new Intl.DateTimeFormat("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE }).format(value)}`;
}

/** Heutiger Tag in Wien als JJJJ-MM-TT, mit offsetDays = 1 der morgige */
export function today(offsetDays = 0, now = new Date()): string {
  const d = new Date(now.toLocaleDateString("sv-SE", { timeZone: TIME_ZONE }));
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/** Seitenzahl aus der Adresse (?seite=): alles, was keine sinnvolle Seite ist, wird Seite 1 */
export function parsePage(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 1_000_000 ? n : 1;
}
