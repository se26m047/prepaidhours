export const PORT = 3470;
export const BASE_URL = `http://localhost:${PORT}`;
export const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgres://postgres@localhost:5433/prepaidhours_e2e";
