import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { env } from "@/lib/env";

// Eine Verbindung pro Prozess. In der Entwicklung überlebt sie Hot Reloads.
const globalForDb = globalThis as unknown as { pg?: postgres.Sql };
export const sqlClient = globalForDb.pg ?? postgres(env.DATABASE_URL, { max: 10, onnotice: () => {} });
if (process.env.NODE_ENV !== "production") globalForDb.pg = sqlClient;

export const db = drizzle(sqlClient, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
