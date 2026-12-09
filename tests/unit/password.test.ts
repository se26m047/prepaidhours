import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/modules/auth/password";

describe("Passwörter (NFA-02)", () => {
  it("werden mit Argon2id gehasht", async () => {
    const h = await hashPassword("ein-langes-passwort");
    expect(h.startsWith("$argon2id$")).toBe(true);
  });

  it("prüft richtig und falsch", async () => {
    const h = await hashPassword("ein-langes-passwort");
    expect(await verifyPassword(h, "ein-langes-passwort")).toBe(true);
    expect(await verifyPassword(h, "falsch")).toBe(false);
  });
});
