import { describe, expect, it } from "vitest";
import { allocate } from "@/modules/bookings/allocate";

describe("allocate (US-07, FA-07, FA-08)", () => {
  it("nimmt zuerst vom ältesten Paket", () => {
    const r = allocate([{ id: "alt", remainingMinutes: 120 }, { id: "neu", remainingMinutes: 300 }], 60);
    expect(r).toEqual({ ok: true, allocations: [{ packageId: "alt", minutes: 60 }] });
  });

  it("teilt auf zwei Pakete auf: 0:30 h Rest im ersten, 1:00 h gebucht", () => {
    const r = allocate([{ id: "alt", remainingMinutes: 30 }, { id: "neu", remainingMinutes: 300 }], 60);
    expect(r).toEqual({ ok: true, allocations: [{ packageId: "alt", minutes: 30 }, { packageId: "neu", minutes: 30 }] });
  });

  it("lehnt die ganze Buchung ab, wenn das Guthaben nicht reicht (keine Teilbuchung)", () => {
    expect(allocate([{ id: "a", remainingMinutes: 60 }], 75)).toEqual({ ok: false, availableMinutes: 60 });
  });

  it("geht genau auf 0 auf", () => {
    const r = allocate([{ id: "a", remainingMinutes: 180 }, { id: "b", remainingMinutes: 120 }], 300);
    expect(r.ok && r.allocations).toEqual([{ packageId: "a", minutes: 180 }, { packageId: "b", minutes: 120 }]);
  });

  it("ohne Pakete gibt es kein Guthaben", () => {
    expect(allocate([], 15)).toEqual({ ok: false, availableMinutes: 0 });
  });
});
