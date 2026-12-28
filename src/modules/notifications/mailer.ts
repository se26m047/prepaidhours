import { env } from "@/lib/env";

export type Mail = { to: string; subject: string; text: string };

// Ohne BREVO_API_KEY werden E-Mails nur in der Konsole ausgegeben (lokale Entwicklung).
export async function sendMail(mail: Mail): Promise<void> {
  if (!env.BREVO_API_KEY) {
    console.info(`\n[E-Mail an ${mail.to}] ${mail.subject}\n${mail.text}\n`);
    return;
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    signal: AbortSignal.timeout(5000), // hängt der Maildienst, darf die Buchung nicht mithängen
    headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: env.MAIL_FROM, name: "PrepaidHours" },
      to: [{ email: mail.to }],
      subject: mail.subject,
      textContent: mail.text,
    }),
  });
  if (!res.ok) throw new Error(`Brevo antwortet mit ${res.status}`);
}

/**
 * E-Mails gehen nach dem Commit raus. Schlägt der Versand fehl, wird das geloggt,
 * die Daten bleiben gespeichert (docs/architecture.md, Regeln für die Module). Gibt zurück, ob es geklappt hat.
 */
export async function sendMailSafely(mail: Mail): Promise<boolean> {
  try {
    await sendMail(mail);
    return true;
  } catch (err) {
    console.error(`E-Mail an ${mail.to} fehlgeschlagen:`, err);
    return false;
  }
}
