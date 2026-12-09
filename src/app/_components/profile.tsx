import { LogoutAction, PasswordLinkAction } from "./actions";
import { Band } from "./blocks";

type Profile = { name: string; email: string; role: "admin" | "customer"; companyName: string | null };

/** Konto-Seite für beide Rollen: wer angemeldet ist, Passwort, Abmelden */
export function ProfileView({ profile }: { profile: Profile }) {
  return (
    <>
      <Band title="Konto" sub="Ihre Anmeldung bei PrepaidHours" />
      <section className="card lift">
        <div className="profile-head">
          <span className="avatar big" aria-hidden>{profile.name.slice(0, 1).toUpperCase()}</span>
          <div>
            <strong>{profile.name}</strong>
            <span>{profile.role === "admin" ? "Administrator" : `Kunde · ${profile.companyName}`}</span>
          </div>
        </div>
        <dl className="facts">
          <div><dt>E-Mail</dt><dd>{profile.email}</dd></div>
          <div><dt>Rolle</dt><dd>{profile.role === "admin" ? "Administrator: bucht Arbeit, verwaltet Kunden und Stunden" : "Kunde: sieht Guthaben und Arbeiten, kauft Stunden nach"}</dd></div>
          {profile.companyName && <div><dt>Firma</dt><dd>{profile.companyName}</dd></div>}
        </dl>
      </section>
      <h2 className="section-title">Sicherheit</h2>
      <section className="card">
        <div className="menu"><PasswordLinkAction email={profile.email} /></div>
      </section>
      <LogoutAction />
    </>
  );
}
