import { describe, expect, it } from "vitest";
import { formatCents, formatMinutes } from "@/lib/time";

describe("Anzeige von Zeit und Geld (US-02, US-08)", () => {
  it.each([[0, "0:00 h"], [5, "0:05 h"], [60, "1:00 h"], [165, "2:45 h"], [6000, "100:00 h"], [-15, "-0:15 h"]])("%i Minuten sind %s", (m, text) => {
    expect(formatMinutes(m)).toBe(text);
  });

  it("Cent werden als Euro angezeigt, ohne Rundungsfehler", () => {
    expect(formatCents(45001).replace(/\s/g, " ")).toBe("€ 450,01");
  });
});
