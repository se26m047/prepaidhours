import { TEST_DATABASE_URL } from "./test-env";

// Läuft vor jeder Testdatei, bevor src/lib/env.ts geladen wird
process.env.DATABASE_URL = `${TEST_DATABASE_URL}_${process.env.VITEST_POOL_ID}`;
