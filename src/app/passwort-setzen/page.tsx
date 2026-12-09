import { Suspense } from "react";
import { SetPasswordForm } from "../_components/auth-forms";

export default function SetPasswordPage() {
  return (
    <main className="auth">
      <h1>Passwort setzen</h1>
      <Suspense>
        <SetPasswordForm />
      </Suspense>
    </main>
  );
}
