import { rebuildDatabase } from "../database";
import { E2E_DATABASE_URL } from "./env";

// Vor dem Start des Servers: eigene E2E-Datenbank neu aufbauen
await rebuildDatabase(E2E_DATABASE_URL);
