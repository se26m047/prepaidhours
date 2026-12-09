import Link from "next/link";
import { ForgotPasswordForm } from "../_components/auth-forms";

export default function ForgotPage() {
  return (
    <main className="auth">
      <div className="auth-card">
        <div className="brand"><span className="brand-mark">PH</span>PrepaidHours</div>
        <div>
          <h1>Passwort vergessen</h1>
          <p>Wir schicken Ihnen einen Link, um ein neues Passwort zu setzen.</p>
        </div>
        <ForgotPasswordForm />
        <p className="auth-foot"><Link href="/login">Zurück zur Anmeldung</Link></p>
      </div>
    </main>
  );
}
