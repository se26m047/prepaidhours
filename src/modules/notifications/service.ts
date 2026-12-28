import { env } from "@/lib/env";
import { formatMinutes } from "@/lib/time";
import { sendMailSafely } from "./mailer";

export function notifyPackageRequested(companyName: string, minutes: number) {
  return sendMailSafely({
    to: env.MAIL_ADMIN_TO,
    subject: `Paketanfrage von ${companyName}`,
    text: `${companyName} hat ein Paket mit ${formatMinutes(minutes)} angefragt.\nBitte im Admin-Eingang bestätigen oder ablehnen.`,
  });
}

export function notifyLowBalance(to: string, balanceMinutes: number) {
  return sendMailSafely({
    to,
    subject: "Ihr Stundenguthaben wird knapp",
    text: `Ihr Guthaben beträgt nur noch ${formatMinutes(balanceMinutes)}.\nSie können im Portal ein neues Paket anfragen.`,
  });
}

export function sendPasswordLink(to: string, url: string, isInvite: boolean) {
  return sendMailSafely(
    isInvite
      ? {
          to,
          subject: "Willkommen bei PrepaidHours",
          text: `Für Sie wurde ein Zugang angelegt.\nÜber diesen Link setzen Sie Ihr Passwort (48 Stunden gültig):\n${url}`,
        }
      : {
          to,
          subject: "Passwort zurücksetzen",
          text: `Über diesen Link setzen Sie ein neues Passwort (1 Stunde gültig):\n${url}\nFalls Sie das nicht angefordert haben, ignorieren Sie diese E-Mail.`,
        },
  );
}

export function notifyWorkRequested(companyName: string, description: string, wantedDate: string, estimatedMinutes: number) {
  const [y, m, d] = wantedDate.split("-");
  return sendMailSafely({
    to: env.MAIL_ADMIN_TO,
    subject: `Arbeitsanfrage von ${companyName}`,
    text: `${companyName} bittet um: ${description}\nGewünscht am ${d}.${m}.${y}, geschätzt ${formatMinutes(estimatedMinutes)}.\nDie Anfrage steht im Portal unter „Heute“.`,
  });
}

/** US-15: 90 und 30 Tage vor dem Ablauf und wenn Stunden verfallen sind */
export function notifyExpiry(to: string, m: { title: string; body: string }) {
  return sendMailSafely({ to, subject: m.title, text: m.body });
}
