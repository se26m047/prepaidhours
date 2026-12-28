import { randomUUID } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";
import postgres from "postgres";
import { hashPassword } from "../../src/modules/auth/password";
import { E2E_DATABASE_URL } from "./env";

export const PASSWORD = "ein-langes-passwort";
export const sql = postgres(E2E_DATABASE_URL, { max: 2, idle_timeout: 5, onnotice: () => {} });

export async function resetDb() {
  await sql`truncate work_request_extra, work_request, booking_allocation, booking, package, "user", company, verification, rate_limit restart identity cascade`;
}

export async function makeUser(role: "admin" | "customer", companyId: string | null = null) {
  const id = randomUUID();
  const email = `${role}-${id.slice(0, 8)}@example.test`;
  await sql`insert into "user" (id, name, email, role, company_id) values (${id}, 'Test Person', ${email}, ${role}, ${companyId})`;
  await sql`insert into account (id, account_id, provider_id, user_id, password) values (${randomUUID()}, ${id}, 'credential', ${id}, ${await hashPassword(PASSWORD)})`;
  return { id, email };
}

export async function makeCompany(name: string, paidMinutes = 0) {
  const [{ id }] = await sql<{ id: string }[]>`insert into company (name) values (${name}) returning id`;
  if (paidMinutes) {
    await sql`insert into package (company_id, status, total_minutes, remaining_minutes, hourly_rate_cents, paid_at, expires_on) values (${id}, 'paid', ${paidMinutes}, ${paidMinutes}, 9000, now(), current_date + 700)`;
  }
  return id;
}

/** Der Link, den der Kunde per E-Mail bekommt. Ohne Mailserver lesen wir das Token aus der Datenbank. */
export async function passwordLink(email: string) {
  const [v] = await sql<{ identifier: string }[]>`
    select v.identifier from verification v join "user" u on u.id = v.value
    where u.email = ${email} and v.identifier like 'reset-password:%'`;
  return `/api/auth/reset-password/${v.identifier.slice("reset-password:".length)}?callbackURL=${encodeURIComponent("/passwort-setzen")}`;
}

export async function fillLogin(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
}

/** Eigenes Browserfenster mit eigener Sitzung */
export async function loginAs(browser: Browser, email: string, password = PASSWORD) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/login");
  await fillLogin(page, email, password);
  await expect(page.getByRole("heading", { level: 1, name: /Übersicht|Heute/ })).toBeVisible();
  return page;
}

export const balance = (page: Page) => page.getByRole("article", { name: "Restguthaben" }).locator(".hours");
