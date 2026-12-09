import Link from "next/link";
import { ForgotPasswordForm } from "../_components/auth-forms";

export default function ForgotPage() {
  return (
    <main className="auth">
      <h1>Passwort vergessen</h1>
      <p className="lede">Wir schicken Ihnen einen Link, um ein neues Passwort zu setzen.</p>
      <ForgotPasswordForm />
      <p className="muted"><Link href="/login">Zurück zum Login</Link></p>
    </main>
  );
}
