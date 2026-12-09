import Link from "next/link";
import { LoginForm } from "../_components/auth-forms";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ neu?: string }> }) {
  const { neu } = await searchParams;
  return (
    <main className="auth">
      <h1>PrepaidHours</h1>
      <p className="lede">Anmelden, um Guthaben und Buchungen zu sehen.</p>
      {neu && <p className="ok">Passwort gesetzt. Bitte jetzt anmelden.</p>}
      <LoginForm />
      <p className="muted"><Link href="/passwort-vergessen">Passwort vergessen?</Link></p>
    </main>
  );
}
