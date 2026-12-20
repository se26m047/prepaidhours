export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5433/prepaidhours_test";

/** So viele Testdateien laufen gleichzeitig, jede gegen ihre eigene Datenbank */
export const WORKERS = 3;
