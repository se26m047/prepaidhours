import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { TEST_DATABASE_URL } from "../test-env";

/**
 * Prüft die Tests selbst: baut an wichtigen Stellen absichtlich einen Fehler ein und erwartet, dass ein Test
 * fehlschlägt. Gearbeitet wird in einer Kopie, die Dateien im Repository bleiben unverändert.
 *   npm run test:mutation
 */
type Mutation = { name: string; file: string; from: string; to: string; test: string };

const MUTATIONS: Mutation[] = [
  { name: "NFA-01: Sperren beim Buchen entfernt", file: "src/modules/bookings/service.ts", from: "    await lockCompany(tx, companyId);\n\n    const packages = await tx\n      .select({ id: pkg.id, remainingMinutes: pkg.remainingMinutes })\n      .from(pkg)\n      .where(and(eq(pkg.companyId, companyId), usable, gt(pkg.remainingMinutes, 0)))\n      .orderBy(asc(pkg.paidAt), asc(pkg.id))\n      .for(\"update\");", to: "\n    const packages = await tx\n      .select({ id: pkg.id, remainingMinutes: pkg.remainingMinutes })\n      .from(pkg)\n      .where(and(eq(pkg.companyId, companyId), usable, gt(pkg.remainingMinutes, 0)))\n      .orderBy(asc(pkg.paidAt), asc(pkg.id));", test: "bookings" },
  { name: "US-08: genau aufgebrauchtes Guthaben wird abgelehnt", file: "src/modules/bookings/allocate.ts", from: "available < durationMinutes", to: "available <= durationMinutes", test: "allocate" },
  { name: "FA-07: neuestes Paket zuerst", file: "src/modules/bookings/service.ts", from: '.orderBy(asc(pkg.paidAt), asc(pkg.id))\n      .for("update");\n\n    const plan', to: '.orderBy(desc(pkg.paidAt), asc(pkg.id))\n      .for("update");\n\n    const plan', test: "bookings" },
  { name: "US-09: Warnung schon bei genau 2:00 h", file: "src/modules/bookings/service.ts", from: "newBalance < LOW_BALANCE_MINUTES", to: "newBalance <= LOW_BALANCE_MINUTES", test: "rules" },
  { name: "US-10: zweimal stornieren möglich", file: "src/modules/bookings/service.ts", from: ".where(and(eq(booking.id, bookingId), isNull(booking.cancelledAt)))", to: ".where(eq(booking.id, bookingId))", test: "bookings" },
  { name: "US-06: zweimal „bezahlt“ möglich", file: "src/modules/packages/service.ts", from: '.where(and(eq(pkg.id, packageId), eq(pkg.status, "open")))', to: ".where(eq(pkg.id, packageId))", test: "bookings" },
  { name: "NFA-02: Admin-Prüfung entfernt", file: "src/modules/auth/actor.ts", from: 'if (a.role !== "admin") throw', to: 'if (a.role === ("x" as string)) throw', test: "api" },
  { name: "CSRF: Origin wird nicht geprüft", file: "src/lib/api.ts", from: "if (origin !== new URL(env.BETTER_AUTH_URL).origin)", to: 'if (origin === "x")', test: "api" },
  { name: "US-12: Sitzungen bleiben nach dem Zurücksetzen gültig", file: "src/modules/auth/auth.ts", from: "revokeSessionsOnPasswordReset: true", to: "revokeSessionsOnPasswordReset: false", test: "auth" },
  { name: "US-05: Einladung gilt 47 statt 48 Stunden", file: "src/modules/auth/auth.ts", from: "INVITE_TTL_SECONDS = 48 *", to: "INVITE_TTL_SECONDS = 47 *", test: "auth" },
  { name: "US-13: Storno öffnet die Anfrage nicht wieder", file: "src/modules/bookings/service.ts", from: "    if (cancelled.workRequestId) await reopenAfterCancel(tx, cancelled.workRequestId);\n", to: "", test: "review" },
  { name: "FA-02: Export ohne Formelschutz", file: "src/app/api/me/bookings.csv/route.ts", from: '? "\'" : ""', to: '? "" : ""', test: "api" },
  { name: "R-09: Zahlung wartet nicht auf eine laufende Buchung", file: "src/modules/companies/lock.ts", from: '.for("no key update")', to: "", test: "limits" },
  { name: "US-13: mehr buchen als freigegeben", file: "src/modules/work-requests/service.ts", from: "if (minutes > left)", to: "if (minutes < 0)", test: "extra" },
  { name: "US-15: verfallene Stunden zählen weiter", file: "src/modules/packages/validity.ts", from: "gte(pkg.expiresOn, todaySql)", to: "gte(pkg.expiresOn, sql`date '2000-01-01'`)", test: "expiry" },
  { name: "R-15: keine Obergrenze für Anfragen", file: "src/modules/companies/request-limit.ts", from: "n >= MAX_REQUESTS_PER_HOUR", to: "n < 0", test: "limits" },
];

const PARALLEL = 3;
const root = resolve(import.meta.dirname, "../..");

function runTests(dir: string, filter: string, db: string): Promise<string> {
  return new Promise((done) => {
    const p = spawn("npx", ["vitest", "run", `${filter}.test.ts`, "--bail=1"], { cwd: dir, env: { ...process.env, TEST_DATABASE_URL: db } });
    let output = "";
    p.stdout.on("data", (d) => (output += d));
    p.stderr.on("data", (d) => (output += d));
    p.on("close", () => done(stripVTControlCharacters(output)));
  });
}

async function check(m: Mutation, index: number): Promise<boolean> {
  const dir = mkdtempSync(join(tmpdir(), "mutation-"));
  try {
    for (const f of ["src", "tests", "vitest.config.ts", "tsconfig.json", "package.json"]) cpSync(join(root, f), join(dir, f), { recursive: true });
    symlinkSync(join(root, "node_modules"), join(dir, "node_modules"));
    const file = join(dir, m.file);
    const source = readFileSync(file, "utf8");
    if (source.split(m.from).length !== 2) throw new Error(`Stelle nicht eindeutig gefunden: ${m.name}`);
    writeFileSync(file, source.replace(m.from, () => m.to));
    const output = await runTests(dir, m.test, TEST_DATABASE_URL.replace(/_test$/, `_mutation${index % PARALLEL}_test`));
    // Nur ein fehlgeschlagener Test zählt, kein Absturz beim Laden
    const failed = /^\s+(?:×|FAIL) .*$/m.exec(output)?.[0].trim();
    const found = /Tests\s+\d+ failed/.test(output);
    if (!found && !/Tests\s+\d+ passed/.test(output)) throw new Error(`Testlauf ungültig (${m.name}):\n${output.slice(-1500)}`);
    console.log(`${found ? "gefunden    " : "ÜBERSEHEN   "} ${m.name}${found ? `\n               durch: ${failed}` : ""}`);
    return found;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Jede Spur hat ihre eigene Datenbank und arbeitet ihre Fehler nacheinander ab
const results = await Promise.all(
  Array.from({ length: PARALLEL }, async (_, lane) => {
    const found: boolean[] = [];
    for (let i = lane; i < MUTATIONS.length; i += PARALLEL) found.push(await check(MUTATIONS[i], i));
    return found;
  }),
);
const found = results.flat().filter(Boolean).length;
console.log(`\n${found} von ${MUTATIONS.length} eingebauten Fehlern gefunden`);
process.exit(found === MUTATIONS.length ? 0 : 1);
