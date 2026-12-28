import { expect, test } from "@playwright/test";
import { balance, loginAs, makeCompany, makeUser, resetDb, sql } from "./support";

// Regressionstests zu Befunden aus docs/review.md, die nur in der Oberfläche sichtbar sind.

test.beforeEach(resetDb);

test("R-02: der Admin bucht eine Dauer, die nicht zur Auswahl steht (1:15 h)", async ({ browser }) => {
  const c = await makeCompany("Muster GmbH", 300);
  const admin = await loginAs(browser, (await makeUser("admin")).email);
  await admin.goto(`/admin/firmen/${c}`);
  await admin.getByRole("button", { name: "Arbeit buchen" }).click();
  await admin.getByLabel("Was wurde gemacht?").fill("Router getauscht");
  await admin.getByRole("button", { name: "Andere Dauer eingeben" }).click();
  await admin.getByLabel(/Andere Dauer in Minuten/).fill("75");
  await admin.getByRole("button", { name: "1:15 h buchen" }).click();
  await expect(balance(admin)).toHaveAttribute("aria-label", "3:45 h");
});

test("R-05: der Kunde sieht eine abgelehnte Paketanfrage mit Grund, aber nur 30 Tage lang", async ({ browser }) => {
  const c = await makeCompany("Muster GmbH", 300);
  for (const [grund, tage] of [["Doppelt angefragt", 29], ["Alter Grund", 31]] as const) {
    await sql`insert into package (company_id, status, total_minutes, remaining_minutes, reject_reason, requested_at)
      values (${c}, 'rejected', 600, 0, ${grund}, now() - make_interval(days => ${tage}))`;
  }
  const kunde = await loginAs(browser, (await makeUser("customer", c)).email);
  await expect(kunde.getByText("Doppelt angefragt")).toBeVisible();
  await expect(kunde.getByText("Alter Grund")).toHaveCount(0);
});

test("R-10: der Admin findet und storniert auch eine Buchung, die älter ist als die neuesten 50", async ({ browser }) => {
  const c = await makeCompany("Viel GmbH");
  const { id, email } = await makeUser("admin");
  const [p] = await sql`insert into package (company_id, status, total_minutes, remaining_minutes, hourly_rate_cents, paid_at, expires_on)
    values (${c}, 'paid', 3000, 2235, 9000, now(), current_date + 700) returning id`;
  // 51 Buchungen zu 15 Minuten, "Arbeit 51" ist die älteste
  await sql`with b as (
      insert into booking (company_id, created_by, work_date, description, duration_minutes)
      select ${c}, ${id}, date '2026-12-01' - n, 'Arbeit ' || n, 15 from generate_series(1, 51) n returning id)
    insert into booking_allocation (booking_id, package_id, company_id, minutes) select b.id, ${p.id}, ${c}, 15 from b`;
  const admin = await loginAs(browser, email);
  await admin.goto(`/admin/firmen/${c}`);
  await expect(balance(admin)).toHaveAttribute("aria-label", "37:15 h");
  await expect(admin.getByText("Arbeit 51", { exact: true })).toHaveCount(0);
  await admin.getByRole("link", { name: "Ältere" }).click();
  await expect(admin.getByText("Arbeit 51", { exact: true })).toBeVisible();
  await admin.getByRole("button", { name: "Stornieren" }).click();
  await admin.getByRole("dialog").getByRole("textbox").fill("falsche Firma");
  await admin.getByRole("dialog").getByRole("button", { name: "Stornieren" }).click();
  await expect(balance(admin)).toHaveAttribute("aria-label", "37:30 h");
});

test("R-17: bei wenig Guthaben behauptet die Seite nicht, dass der Kunde erinnert wurde", async ({ browser }) => {
  await makeCompany("Knapp GmbH", 60); // unter 2 h, aber nie gewarnt
  const admin = await loginAs(browser, (await makeUser("admin")).email);
  await expect(admin.getByText("Knapp GmbH")).toBeVisible();
  await expect(admin.getByText("unter 2 Stunden").first()).toBeVisible();
  await expect(admin.getByText(/erinnert/)).toHaveCount(0);
});
