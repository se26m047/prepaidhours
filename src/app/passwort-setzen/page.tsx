import { Suspense } from "react";
import { SetPasswordForm } from "../_components/auth-forms";

export default function SetPasswordPage() {
  return (
    <main className="auth">
      <div className="auth-card">
        <div className="brand"><span className="brand-mark">PH</span>PrepaidHours</div>
        <div>
          <h1>Passwort setzen</h1>
          <p>Danach melden Sie sich mit Ihrer E-Mail und diesem Passwort an.</p>
        </div>
        <Suspense>
          <SetPasswordForm />
        </Suspense>
      </div>
    </main>
  );
}
