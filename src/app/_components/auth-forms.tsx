"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { postJson } from "./post";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const res = await postJson("/api/auth/sign-in/email", { email: f.get("email"), password: f.get("password") });
    setBusy(false);
    // US-01: dieselbe Meldung, egal ob die E-Mail existiert
    // Rate-Limit, Serverfehler und fehlende Verbindung sind etwas anderes und verraten kein Konto
    if (!res.ok) return setError(res.status === 429 || res.status === 0 || res.status >= 500 ? res.message : "E-Mail oder Passwort ist falsch.");
    router.replace("/");
    router.refresh();
  }
  return (
    <form className="form" onSubmit={onSubmit}>
      <label className="field"><span>E-Mail</span><input name="email" type="email" autoComplete="email" required /></label>
      <label className="field"><span>Passwort</span><input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="btn block" disabled={busy}>Anmelden</button>
      {error && <p className="msg error" role="alert">{error}</p>}
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const res = await postJson("/api/auth/request-password-reset", {
      email: f.get("email"),
      redirectTo: `${window.location.origin}/passwort-setzen`,
    });
    // US-12: immer dieselbe Antwort, auch wenn es die E-Mail nicht gibt
    // Fehler kommen nur vom Rate-Limit oder der Verbindung, sie verraten kein Konto.
    if (!res.ok) return setError(res.message);
    setSent(true);
  }
  if (sent) return <div className="hint"><p><strong>Schauen Sie in Ihr Postfach</strong>Wenn es ein Konto mit dieser E-Mail gibt, ist der Link unterwegs. Er gilt 1 Stunde.</p></div>;
  return (
    <form className="form" onSubmit={onSubmit}>
      <label className="field"><span>E-Mail</span><input name="email" type="email" autoComplete="email" required /></label>
      <button className="btn block">Link schicken</button>
      {error && <p className="msg error" role="alert">{error}</p>}
    </form>
  );
}

export function SetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token");
  const [error, setError] = useState<string | null>(params.get("error") ? "Der Link ist ungültig oder abgelaufen." : null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("repeat")) return setError("Die Passwörter stimmen nicht überein.");
    const res = await postJson("/api/auth/reset-password", { newPassword: f.get("password"), token });
    if (!res.ok) return setError("Der Link ist ungültig oder abgelaufen, oder das Passwort ist kürzer als 10 Zeichen.");
    router.replace("/login?neu=1");
  }
  if (!token) return <p className="msg error">{error ?? "Der Link ist unvollständig."}</p>;
  return (
    <form className="form" onSubmit={onSubmit}>
      <label className="field"><span>Neues Passwort (mindestens 10 Zeichen)</span><input name="password" type="password" minLength={10} autoComplete="new-password" required /></label>
      <label className="field"><span>Wiederholen</span><input name="repeat" type="password" minLength={10} autoComplete="new-password" required /></label>
      <button className="btn block">Passwort setzen</button>
      {error && <p className="msg error" role="alert">{error}</p>}
    </form>
  );
}
