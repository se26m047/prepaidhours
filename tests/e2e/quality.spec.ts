import { expect, test } from "@playwright/test";
import { balance, fillLogin, loginAs, makeCompany, makeUser, resetDb, sql } from "./support";

test.beforeEach(resetDb);

test("US-01: falsches Passwort und unbekannte E-Mail zeigen dieselbe Meldung; nach zu vielen Versuchen sagt die Seite das", async ({ page }) => {
  const { email } = await makeUser("admin");
  await page.goto("/login");
  const alert = page.locator("p.msg.error");
  await fillLogin(page, email, "falsches-passwort");
  await expect(alert).toHaveText("E-Mail oder Passwort ist falsch.");
  await fillLogin(page, "niemand@example.test", "falsches-passwort");
  await expect(alert).toHaveText("E-Mail oder Passwort ist falsch.");
  await sql`update rate_limit set count = 5`;
  await fillLogin(page, email); // richtiges Passwort, aber gesperrt
  await expect(alert).toContainText("Zu viele Versuche");
});

test("NFA-02: ohne Login und als Kunde gibt es keinen Zugriff auf fremde Seiten", async ({ browser, page }) => {
  const a = await makeCompany("Firma A", 300);
  const b = await makeCompany("Geheime Firma B", 300);
  for (const url of ["/", "/verlauf", "/admin", `/admin/firmen/${b}`]) {
    await page.goto(url);
    await expect(page).toHaveURL(/\/login$/);
  }
  const kunde = await loginAs(browser, (await makeUser("customer", a)).email);
  for (const url of ["/admin", "/admin/anfragen", "/admin/mitteilungen", "/admin/firmen", `/admin/firmen/${b}`]) {
    const res = await kunde.goto(url);
    expect(await res!.text()).not.toContain("Geheime Firma B");
    await expect(kunde).not.toHaveURL(/admin/);
  }
});

test("US-03: eine Beschreibung mit HTML erscheint als Text", async ({ browser }) => {
  const c = await makeCompany("Muster GmbH", 300);
  const { id } = await makeUser("admin");
  const text = "Server & <img src=x onerror=alert(1)>";
  await sql`insert into booking (company_id, created_by, work_date, description, duration_minutes) values (${c}, ${id}, '2026-12-01', ${text}, 75)`;
  const kunde = await loginAs(browser, (await makeUser("customer", c)).email);
  await kunde.goto("/verlauf");
  await expect(kunde.getByText(text)).toBeVisible();
  await expect(kunde.getByText("01.12.2026")).toBeVisible();
  await expect(kunde.locator("img[src=x]")).toHaveCount(0);
});

test("eine ungültige Adresse zeigt „nicht gefunden“, keinen Serverfehler", async ({ browser }) => {
  const c = await makeCompany("Muster GmbH", 300);
  const admin = await loginAs(browser, (await makeUser("admin")).email);
  expect((await admin.goto("/admin/firmen/abc"))!.status()).toBe(404);
  const kunde = await loginAs(browser, (await makeUser("customer", c)).email);
  for (const seite of ["abc", "-1", "1.5", "1e30"]) expect([seite, (await kunde.goto(`/verlauf?seite=${seite}`))!.status()]).toEqual([seite, 200]);
});

test("NFA-03: die Übersicht lädt mit 1000 Buchungen in unter 2 Sekunden", async ({ browser }) => {
  const c = await makeCompany("Viel GmbH", 60_000);
  const { id } = await makeUser("admin");
  await sql`insert into booking (company_id, created_by, work_date, description, duration_minutes)
    select ${c}, ${id}, date '2026-12-01' - (n % 365), 'Arbeit ' || n, 15 from generate_series(1, 1000) n`;
  const kunde = await loginAs(browser, (await makeUser("customer", c)).email);
  const times: number[] = [];
  for (let i = 0; i < 10; i++) {
    const start = performance.now();
    await kunde.goto("/", { waitUntil: "load" });
    times.push(Math.round(performance.now() - start));
  }
  await expect(kunde.getByText("Alle 1000 Arbeiten ansehen")).toBeVisible();
  await expect(balance(kunde)).toBeVisible();
  const sorted = times.toSorted((x, y) => x - y);
  console.log(`NFA-03: ${times.join(", ")} ms, Median ${sorted[5]} ms, Maximum ${sorted[9]} ms`);
  expect(sorted[9]).toBeLessThan(2000);
});

test("NFA-04: bei 360 px Breite scrollt keine Seite seitlich", async ({ browser }) => {
  const c = await makeCompany("Donaudampfschifffahrtsgesellschaft Muster GmbH", 300);
  const a = await makeUser("admin");
  const k = await makeUser("customer", c);
  const lang = `Updates ${"Serverwartungsvertragsverlängerung".repeat(3)}`;
  await sql`insert into booking (company_id, created_by, work_date, description, duration_minutes) values (${c}, ${a.id}, '2026-12-01', ${lang}, 15)`;
  await sql`insert into work_request (company_id, requested_by, description, wanted_date, estimated_minutes) values (${c}, ${k.id}, ${lang}, '2026-12-24', 60)`;
  await sql`insert into package (company_id, status, total_minutes) values (${c}, 'requested', 600)`;

  for (const [email, urls] of [
    [k.email, ["/", "/anfragen", "/verlauf", "/mitteilungen", "/paket-anfragen", "/konto"]],
    [a.email, ["/admin", "/admin/anfragen", "/admin/mitteilungen", "/admin/firmen", `/admin/firmen/${c}`, "/admin/konto"]],
  ] as const) {
    const page = await loginAs(browser, email);
    await page.setViewportSize({ width: 360, height: 740 });
    for (const url of urls) {
      await page.goto(url);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect([url, width]).toEqual([url, 360]);
    }
  }
});
