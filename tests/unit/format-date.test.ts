import { describe, expect, it } from "vitest";
import { formatDate, parsePage, today } from "@/lib/time";

// R-13: Der Server läuft in UTC, Kunden und Admins sind in Wien.
describe("Datum in Wiener Zeit", () => {
  it("ein Zeitpunkt kurz nach Mitternacht in Wien zeigt den Wiener Tag", () => {
    expect(formatDate(new Date("2026-12-19T23:30:00Z"))).toBe("20.12.2026"); // Winterzeit, +1
    expect(formatDate(new Date("2026-07-19T22:30:00Z"))).toBe("20.07.2026"); // Sommerzeit, +2
  });

  it("ein reines Datum bleibt, wie es ist", () => {
    expect(formatDate("2026-12-01")).toBe("01.12.2026");
  });

  it("heute und morgen wechseln um Mitternacht in Wien", () => {
    expect(today(0, new Date("2026-12-19T22:59:00Z"))).toBe("2026-12-19");
    expect(today(0, new Date("2026-12-19T23:00:00Z"))).toBe("2026-12-20");
    expect(today(1, new Date("2026-12-31T12:00:00Z"))).toBe("2027-01-01");
  });
});

// R-04: ?seite= kommt aus der Adresszeile und kann alles sein
describe("Seitenzahl aus der Adresse", () => {
  it.each([[undefined, 1], ["abc", 1], ["-1", 1], ["0", 1], ["2", 2], ["1.5", 1], ["1e30", 1], ["Infinity", 1]])("%s wird zu Seite %i", (raw, page) => {
    expect(parsePage(raw)).toBe(page);
  });
});
