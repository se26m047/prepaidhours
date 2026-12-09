import { hash, verify } from "@node-rs/argon2";

// NFA-02: Passwörter mit Argon2id. Der Wert 2 ist Algorithm.Argon2id aus @node-rs/argon2;
// das Enum selbst lässt sich mit "isolatedModules" nicht importieren (const enum).
const ARGON2ID = 2;

export function hashPassword(password: string): Promise<string> {
  return hash(password, { algorithm: ARGON2ID });
}

export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}
