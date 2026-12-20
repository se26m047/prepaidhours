import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/** Legt eine leere Testdatenbank mit dem aktuellen Schema an, dazu auf Wunsch Kopien (eine je Testprozess). */
export async function rebuildDatabase(url: string, copies = 0) {
  const target = new URL(url);
  const name = target.pathname.slice(1);
  // Hier wird gelöscht: niemals eine Datenbank, die nicht eindeutig zum Testen da ist
  if (!/_(test|e2e)$/.test(name)) throw new Error(`Der Name einer Testdatenbank muss auf _test oder _e2e enden: ${name}`);
  const maintenance = new URL(url);
  maintenance.pathname = "/postgres";
  const server = postgres(maintenance.href, { max: 1, onnotice: () => {} });
  await server`drop database if exists ${server(name)} with (force)`;
  await server`create database ${server(name)}`;

  const client = postgres(url, { max: 1, onnotice: () => {} });
  await migrate(drizzle(client), { migrationsFolder: "./src/db/migrations" });
  await client.end();

  for (let i = 1; i <= copies; i++) {
    await server`drop database if exists ${server(`${name}_${i}`)} with (force)`;
    await server`create database ${server(`${name}_${i}`)} template ${server(name)}`;
  }
  await server.end();
}
