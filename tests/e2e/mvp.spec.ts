import { expect, test } from "@playwright/test";
import { BASE_URL } from "./env";
import { balance, fillLogin, loginAs, makeCompany, makeUser, passwordLink, PASSWORD, resetDb, sql } from "./support";

test.beforeEach(resetDb);

test("MVP-Ablauf aus docs/mvp.md, Schritt 1 bis 6", async ({ browser }) => {
  const admin = await loginAs(browser, (await makeUser("admin")).email);

  await test.step("1. Admin legt die Muster GmbH an", async () => {
    await admin.goto("/admin/firmen");
    await admin.getByRole("button", { name: "Neuer Kunde" }).click();
    await admin.getByLabel("Firma").fill("Muster GmbH");
    await admin.getByLabel("Ansprechperson").fill("Maria Muster");
    await admin.getByLabel("E-Mail").fill("maria@muster.example");
    await admin.getByRole("button", { name: "Anlegen und einladen" }).click();
    await expect(admin.getByText("Kunde angelegt")).toBeVisible();
  });

  const kunde = await (await browser.newContext()).newPage();
  await test.step("2. Kunde setzt über den Link sein Passwort und loggt sich ein", async () => {
    await kunde.goto(await passwordLink("maria@muster.example"));
    await kunde.getByLabel(/Neues Passwort/).fill(PASSWORD);
    await kunde.getByLabel("Wiederholen").fill(PASSWORD);
    await kunde.getByRole("button", { name: "Passwort setzen" }).click();
    await expect(kunde.getByText("Passwort gesetzt")).toBeVisible();
    await fillLogin(kunde, "maria@muster.example");
    await expect(balance(kunde)).toHaveAttribute("aria-label", "0:00 h");
  });

  await test.step("3. Kunde fragt 5 Stunden an, das Guthaben bleibt 0", async () => {
    await kunde.goto("/paket-anfragen");
    await kunde.getByRole("button", { name: "5 h", exact: true }).click();
    await kunde.getByRole("button", { name: "5 Stunden anfragen" }).click();
    await expect(kunde.getByText("Anfrage gesendet")).toBeVisible();
    await kunde.goto("/");
    await expect(kunde.getByRole("heading", { name: "Angefragt" })).toBeVisible();
    await expect(balance(kunde)).toHaveAttribute("aria-label", "0:00 h");
  });

  await test.step("4. Admin nimmt an und markiert als bezahlt, Kunde sieht 5:00 h", async () => {
    await admin.goto("/admin");
    await admin.getByRole("button", { name: "Annehmen" }).click();
    await admin.getByLabel("Stundensatz in Euro").fill("90");
    await expect(admin.getByText(/450,00/)).toBeVisible();
    await admin.getByRole("dialog").getByRole("button", { name: "Annehmen" }).click();
    await admin.getByRole("button", { name: "Zahlung eingegangen" }).click();
    await admin.getByRole("button", { name: "Ja, Zahlung ist da" }).click();
    await expect(admin.getByText("Alles erledigt")).toBeVisible();
    await kunde.reload();
    await expect(balance(kunde)).toHaveAttribute("aria-label", "5:00 h");
  });

  await test.step("5. Admin bucht 3 h und 2 h, Kunde sieht beide Einträge und 0:00 h", async () => {
    await admin.goto("/admin/firmen");
    await admin.getByRole("link", { name: /Muster GmbH/ }).click();
    for (const [was, dauer, rest] of [["Server eingerichtet", "3:00 h", "2:00 h"], ["Drucker repariert", "2:00 h", "0:00 h"]]) {
      await admin.getByRole("button", { name: "Arbeit buchen" }).click();
      await admin.getByLabel("Was wurde gemacht?").fill(was);
      await admin.getByRole("button", { name: dauer, exact: true }).click();
      await admin.getByRole("button", { name: `${dauer} buchen` }).click();
      await expect(balance(admin)).toHaveAttribute("aria-label", rest);
    }
    await kunde.goto("/verlauf");
    await expect(kunde.getByText("Server eingerichtet")).toBeVisible();
    await expect(kunde.getByText("Drucker repariert")).toBeVisible();
    await kunde.goto("/");
    await expect(balance(kunde)).toHaveAttribute("aria-label", "0:00 h");
  });

  await test.step("6. Weitere 15 Minuten werden abgelehnt, in der Oberfläche und am Server", async () => {
    await admin.getByRole("button", { name: "Arbeit buchen" }).click();
    await admin.getByLabel("Was wurde gemacht?").fill("Zu viel");
    await admin.getByRole("button", { name: "0:15 h", exact: true }).click();
    await expect(admin.getByText("Guthaben reicht nicht")).toBeVisible();
    await expect(admin.getByRole("button", { name: "0:15 h buchen" })).toBeDisabled();

    const id = admin.url().split("/").pop();
    const res = await admin.request.post(`/api/admin/companies/${id}/bookings`, {
      headers: { origin: BASE_URL },
      data: { workDate: "2026-12-01", description: "Zu viel", durationMinutes: 15 },
    });
    expect(res.status()).toBe(409);
    expect((await res.json()).error.code).toBe("INSUFFICIENT_BALANCE");
  });
});

test("US-13: anfragen, annehmen, erledigen: erst am Ende sinkt das Guthaben", async ({ browser }) => {
  const companyId = await makeCompany("Muster GmbH", 600);
  const kunde = await loginAs(browser, (await makeUser("customer", companyId)).email);
  const admin = await loginAs(browser, (await makeUser("admin")).email);

  await kunde.getByRole("button", { name: "Arbeit anfragen" }).click();
  await kunde.getByLabel("Was soll gemacht werden?").fill("Laptop einrichten");
  await kunde.getByRole("button", { name: "1:30 h", exact: true }).click();
  await expect(kunde.getByText("8:30 h")).toBeVisible(); // geschätzter Rest
  await kunde.getByRole("button", { name: "Anfrage senden" }).click();
  await kunde.getByRole("button", { name: "Fertig" }).click();
  await expect(kunde.getByRole("heading", { name: "Arbeit angefragt" })).toBeVisible();

  await admin.goto("/admin/anfragen");
  await expect(admin.getByRole("link", { name: "Mitteilungen, 1 neu" })).toBeVisible();
  await expect(admin.getByRole("button", { name: "Zeit buchen" })).toHaveCount(0); // erst annehmen
  await admin.getByRole("button", { name: "Annehmen" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Annehmen" }).click();
  await expect(admin.getByRole("heading", { name: "Angenommen" })).toBeVisible();

  await kunde.goto("/anfragen");
  await expect(kunde.getByRole("heading", { name: "Arbeit angenommen" })).toBeVisible();
  await kunde.goto("/");
  await expect(balance(kunde)).toHaveAttribute("aria-label", "10:00 h");

  // Die Arbeit dauert länger: erst fragen, dann buchen
  await admin.getByRole("button", { name: "Zeit buchen" }).click();
  await expect(admin.getByLabel("Was wurde gemacht?")).toHaveValue("Laptop einrichten");
  await admin.getByRole("button", { name: "3:00 h", exact: true }).click();
  await expect(admin.getByText(/Freigegeben sind nur noch 1:30 h/)).toBeVisible();
  await expect(admin.getByRole("button", { name: "3:00 h buchen" })).toBeDisabled();
  await admin.keyboard.press("Escape");
  await admin.getByRole("button", { name: "Mehr Zeit anfragen" }).click();
  await admin.getByRole("button", { name: "1:30 h", exact: true }).click();
  await admin.getByLabel("Warum?").fill("Daten übertragen");
  await admin.getByRole("button", { name: "1:30 h anfragen" }).click();
  await expect(admin.getByText("Der Kunde entscheidet über mehr Zeit")).toBeVisible();

  await kunde.goto("/anfragen");
  await expect(kunde.getByRole("list", { name: "Zusätzliche Zeit" })).toContainText("Daten übertragen");
  await kunde.getByRole("button", { name: "Zustimmen" }).click();
  await kunde.getByRole("button", { name: "Ja, freigeben" }).click();
  await expect(kunde.getByText(/freigegeben 3:00 h/)).toBeVisible();

  // Zwei Termine: zuerst 1:00 h, die Arbeit geht noch weiter, dann der Rest
  await admin.goto("/admin/anfragen");
  await admin.getByRole("button", { name: "Zeit buchen" }).click();
  await admin.getByRole("button", { name: "1:00 h", exact: true }).click();
  await admin.getByRole("button", { name: "Noch nicht" }).click();
  await admin.getByRole("button", { name: "1:00 h buchen" }).click();
  await expect(admin.getByText(/schon gebucht 1:00 h/)).toBeVisible();
  await admin.getByRole("button", { name: "Zeit buchen" }).click();
  await admin.getByRole("button", { name: "2:00 h buchen" }).click(); // der freigegebene Rest ist vorausgefüllt
  await expect(admin.getByText("Keine offenen Anfragen")).toBeVisible();

  await kunde.goto("/");
  await expect(balance(kunde)).toHaveAttribute("aria-label", "7:00 h");
  await kunde.getByRole("link", { name: /Mitteilungen, \d neu/ }).click();
  await expect(kunde.getByText(/2:00 h abgebucht, noch 7:00 h übrig/)).toBeVisible();
  await expect(kunde.getByRole("link", { name: "Mitteilungen", exact: true })).toBeVisible(); // gelesen
});

test("US-15: der Kunde sieht, bis wann seine Stunden gelten; der Admin verlängert verfallene mit Grund", async ({ browser }) => {
  const companyId = await makeCompany("Muster GmbH", 600);
  await sql`update package set expires_on = current_date - 3 where company_id = ${companyId}`;
  const kunde = await loginAs(browser, (await makeUser("customer", companyId)).email);
  const admin = await loginAs(browser, (await makeUser("admin")).email);
  await expect(balance(kunde)).toHaveAttribute("aria-label", "0:00 h");

  await admin.goto(`/admin/firmen/${companyId}`);
  await expect(admin.getByText("10:00 h verfallen")).toBeVisible();
  await admin.getByRole("button", { name: "Verlängern" }).click();
  await admin.getByLabel("Grund").fill("Kulanz");
  await admin.getByRole("dialog").getByRole("button", { name: "Verlängern" }).click();
  await expect(balance(admin)).toHaveAttribute("aria-label", "10:00 h");

  await kunde.reload();
  await expect(balance(kunde)).toHaveAttribute("aria-label", "10:00 h");
  await expect(kunde.getByText("verlängert: Kulanz")).toBeVisible();
});

test("US-05: eine nicht verschickte Einladung ist am Kunden vermerkt, bis eine klappt", async ({ browser }) => {
  const companyId = await makeCompany("Muster GmbH");
  const { id } = await makeUser("customer", companyId);
  await sql`update "user" set invite_failed_at = now() where id = ${id}`;
  const admin = await loginAs(browser, (await makeUser("admin")).email);
  await admin.goto("/admin/firmen");
  await expect(admin.getByText("Einladung nicht verschickt")).toBeVisible();
  await admin.getByRole("link", { name: /Muster GmbH/ }).click();
  await expect(admin.getByText(/konnte am .* nicht verschickt werden/)).toBeVisible();
  await admin.getByRole("button", { name: "Zugang schicken" }).click();
  await admin.getByRole("button", { name: "Link schicken" }).click();
  await admin.getByRole("button", { name: "Fertig" }).click();
  await expect(admin.getByText("Einladung nicht verschickt")).toHaveCount(0);
});
