import Link from "next/link";
import { LoginForm } from "../_components/auth-forms";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ neu?: string }> }) {
  const { neu } = await searchParams;
  return (
    <main className="auth">
      <div className="auth-card">
        <div className="brand"><span className="brand-mark">PH</span>PrepaidHours</div>
        <div>
          <h1>Anmelden</h1>
          <p>Ihr Stundenkonto für IT-Arbeiten: Stunden vorab kaufen, sehen, was erledigt wurde.</p>
        </div>
        {neu && <div className="hint"><p><strong>Passwort gesetzt</strong>Bitte melden Sie sich jetzt an.</p></div>}
        <LoginForm />
        <ol className="how">
          <li><b>Stunden kaufen</b>Sie wählen, wie viele Stunden, und bezahlen die Rechnung.</li>
          <li><b>Arbeit wird gebucht</b>Jede erledigte Aufgabe wird vom Guthaben abgezogen.</li>
          <li><b>Immer im Blick</b>Sie sehen jederzeit, wie viel noch übrig ist.</li>
        </ol>
        <p className="auth-foot"><Link href="/passwort-vergessen">Passwort vergessen?</Link></p>
      </div>
    </main>
  );
}
