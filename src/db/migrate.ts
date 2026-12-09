import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Läuft beim Deploy als eigener Schritt vor dem Start der App (docs/hosting.md).
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL fehlt");

const client = postgres(url, { max: 1 });
await migrate(drizzle(client), { migrationsFolder: "./src/db/migrations" });
await client.end();
console.log("Migrationen ausgeführt");
