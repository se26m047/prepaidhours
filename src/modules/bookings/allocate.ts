// Verteilt eine Buchung auf die bezahlten Pakete, ältestes zuerst (US-07, FA-07).
// Reine Funktion ohne Datenbank, damit sie einzeln getestet werden kann.

export type PackageBalance = { id: string; remainingMinutes: number };
export type Allocation = { packageId: string; minutes: number };

export type AllocationResult =
  | { ok: true; allocations: Allocation[] }
  | { ok: false; availableMinutes: number };

/**
 * @param packages bezahlte Pakete, bereits sortiert nach paid_at, id (älteste zuerst)
 * @param durationMinutes Dauer der Buchung, größer 0
 */
export function allocate(packages: PackageBalance[], durationMinutes: number): AllocationResult {
  const available = packages.reduce((sum, p) => sum + p.remainingMinutes, 0);
  // FA-08: reicht das Guthaben nicht, wird die ganze Buchung abgelehnt, keine Teilbuchung
  if (available < durationMinutes) return { ok: false, availableMinutes: available };

  const allocations: Allocation[] = [];
  let open = durationMinutes;
  for (const p of packages) {
    if (open === 0) break;
    const take = Math.min(p.remainingMinutes, open);
    if (take > 0) {
      allocations.push({ packageId: p.id, minutes: take });
      open -= take;
    }
  }
  return { ok: true, allocations };
}
