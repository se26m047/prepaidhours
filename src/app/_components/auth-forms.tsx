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
    if (!res.ok) return setError("E-Mail oder Passwort ist falsch.");
    router.replace("/");
    router.refresh();
  }
  return (
    <form className="stack" onSubmit={onSubmit}>
      <label>E-Mail<input name="email" type="email" autoComplete="email" required /></label>
      <label>Passwort<input name="password" type="password" autoComplete="current-password" required /></label>
      <button disabled={busy}>Anmelden</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await postJson("/api/auth/request-password-reset", {
      email: f.get("email"),
      redirectTo: `${window.location.origin}/passwort-setzen`,
    });
    // US-12: immer dieselbe Antwort, auch wenn es die E-Mail nicht gibt
    setSent(true);
  }
  if (sent) return <p className="ok">Wenn es ein Konto mit dieser E-Mail gibt, ist der Link unterwegs. Er gilt 1 Stunde.</p>;
  return (
    <form className="stack" onSubmit={onSubmit}>
      <label>E-Mail<input name="email" type="email" required /></label>
      <button>Link schicken</button>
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
  if (!token) return <p className="error">{error ?? "Der Link ist unvollständig."}</p>;
  return (
    <form className="stack" onSubmit={onSubmit}>
      <label>Neues Passwort (mindestens 10 Zeichen)<input name="password" type="password" minLength={10} autoComplete="new-password" required /></label>
      <label>Wiederholen<input name="repeat" type="password" minLength={10} autoComplete="new-password" required /></label>
      <button>Passwort setzen</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      className="secondary"
      onClick={async () => {
        await postJson("/api/auth/sign-out");
        router.replace("/login");
        router.refresh();
      }}
    >
      Abmelden
    </button>
  );
}
