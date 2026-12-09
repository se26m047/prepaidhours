import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "./schema";
import { hashPassword } from "../modules/auth/password";

/**
 * Legt den ersten Admin an (und mit --demo die Muster GmbH aus docs/mvp.md mit einem Kunden).
 * Passwörter kommen aus Umgebungsvariablen, nie aus dem Quellcode.
 *   SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_DEMO_PASSWORD
 */
const url = process.env.DATABASE_URL;
const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@example.com").toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
if (!url) throw new Error("DATABASE_URL fehlt");
if (!adminPassword || adminPassword.length < 10) throw new Error("SEED_ADMIN_PASSWORD (mindestens 10 Zeichen) fehlt");

const client = postgres(url, { max: 1 });
const db = drizzle(client, { schema });

async function upsertUser(opts: { email: string; name: string; role: "admin" | "customer"; companyId: string | null; password: string }) {
  const [existing] = await db.select().from(schema.user).where(eq(schema.user.email, opts.email));
  if (existing) return existing.id;
  const id = randomUUID();
  await db.insert(schema.user).values({ id, name: opts.name, email: opts.email, role: opts.role, companyId: opts.companyId, emailVerified: true });
  await db.insert(schema.account).values({
    id: randomUUID(),
    accountId: id,
    providerId: "credential",
    userId: id,
    password: await hashPassword(opts.password),
  });
  return id;
}

await upsertUser({ email: adminEmail, name: "Admin", role: "admin", companyId: null, password: adminPassword });
console.log(`Admin: ${adminEmail}`);

if (process.argv.includes("--demo")) {
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!demoPassword || demoPassword.length < 10) throw new Error("SEED_DEMO_PASSWORD (mindestens 10 Zeichen) fehlt");
  const [c] = await db.insert(schema.company).values({ name: "Muster GmbH" }).returning();
  await upsertUser({ email: "kunde@muster.example", name: "Maria Muster", role: "customer", companyId: c.id, password: demoPassword });
  console.log("Demo: Muster GmbH, Kunde kunde@muster.example");
}

await client.end();
