"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "./post";

/**
 * Ein Formular, das seine Felder als JSON an eine API-Route schickt.
 * toBody wandelt die Eingaben um (z. B. Euro in Cent), damit die API nur Zahlen bekommt.
 */
function useSubmit(url: string, toBody: (f: FormData) => unknown, onDone?: (data: unknown) => void) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>, success: string) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError(null);
    setDone(null);
    const res = await postJson(url, toBody(new FormData(form)));
    setBusy(false);
    if (!res.ok) return setError(res.message);
    form.reset();
    setDone(success);
    onDone?.(res.data);
    router.refresh();
  }
  return { busy, error, done, submit };
}

const num = (f: FormData, k: string) => Number(String(f.get(k) ?? "").replace(",", "."));
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const euroToCents = (f: FormData, k: string) => Math.round(num(f, k) * 100);

function Status({ error, done }: { error: string | null; done: string | null }) {
  if (error) return <p className="error" role="alert">{error}</p>;
  if (done) return <p className="ok" role="status">{done}</p>;
  return null;
}

export function RequestPackageForm() {
  const s = useSubmit("/api/me/packages", (f) => ({ hours: num(f, "hours") }));
  return (
    <form className="stack" onSubmit={(e) => s.submit(e, "Anfrage gesendet. Das Paket zählt, sobald es bezahlt ist.")}>
      <label>
        Stunden
        <input name="hours" type="number" min="0.25" step="0.25" required defaultValue="5" />
      </label>
      <button disabled={s.busy}>Paket anfragen</button>
      <Status {...s} />
    </form>
  );
}

export function CreateCustomerForm() {
  const s = useSubmit("/api/admin/companies", (f) => ({
    companyName: str(f, "companyName"),
    name: str(f, "name"),
    email: str(f, "email"),
  }));
  return (
    <form className="stack" onSubmit={(e) => s.submit(e, "Kunde angelegt, Einladung verschickt.")}>
      <label>Firmenname<input name="companyName" required /></label>
      <label>Name<input name="name" required /></label>
      <label>E-Mail<input name="email" type="email" required /></label>
      <button disabled={s.busy}>Kunden anlegen</button>
      <Status {...s} />
    </form>
  );
}

export function CreatePackageForm({ companyId }: { companyId: string }) {
  const s = useSubmit(`/api/admin/companies/${companyId}/packages`, (f) => ({
    hours: num(f, "hours"),
    hourlyRateCents: euroToCents(f, "rate"),
  }));
  return (
    <form className="inline" onSubmit={(e) => s.submit(e, "Paket angelegt (offen).")}>
      <label>Stunden<input name="hours" type="number" min="0.25" step="0.25" required /></label>
      <label>Stundensatz €<input name="rate" type="number" min="0.01" step="0.01" required /></label>
      <button disabled={s.busy}>Paket anlegen</button>
      <Status {...s} />
    </form>
  );
}

export function BookingForm({ companyId }: { companyId: string }) {
  const today = new Date().toISOString().slice(0, 10);
  const s = useSubmit(`/api/admin/companies/${companyId}/bookings`, (f) => ({
    workDate: str(f, "workDate"),
    description: str(f, "description"),
    durationMinutes: Math.round(num(f, "hours") * 60),
  }));
  return (
    <form className="stack" onSubmit={(e) => s.submit(e, "Gebucht.")}>
      <label>Datum<input name="workDate" type="date" required defaultValue={today} /></label>
      <label>Beschreibung<input name="description" required maxLength={500} /></label>
      <label>Dauer in Stunden (15-Minuten-Schritte)<input name="hours" type="number" min="0.25" step="0.25" required /></label>
      <button disabled={s.busy}>Buchen</button>
      <Status {...s} />
    </form>
  );
}

export function ConfirmPackageForm({ packageId }: { packageId: string }) {
  const s = useSubmit(`/api/admin/packages/${packageId}/confirm`, (f) => ({ hourlyRateCents: euroToCents(f, "rate") }));
  return (
    <form className="inline" onSubmit={(e) => s.submit(e, "Bestätigt.")}>
      <input name="rate" type="number" min="0.01" step="0.01" placeholder="Stundensatz €" aria-label="Stundensatz in Euro" required />
      <button disabled={s.busy}>Bestätigen</button>
      <Status {...s} />
    </form>
  );
}

/** Eine Aktion mit Grund (Ablehnen, Stornieren) */
export function ReasonForm({ url, label }: { url: string; label: string }) {
  const s = useSubmit(url, (f) => ({ reason: str(f, "reason") }));
  return (
    <form className="inline" onSubmit={(e) => s.submit(e, "Erledigt.")}>
      <input name="reason" placeholder="Grund" aria-label="Grund" required />
      <button className="secondary" disabled={s.busy}>{label}</button>
      <Status {...s} />
    </form>
  );
}

/** Eine Aktion ohne Eingabe (als bezahlt markieren, Einladung erneut senden) */
export function ActionButton({ url, label, success }: { url: string; label: string; success: string }) {
  const s = useSubmit(url, () => ({}));
  return (
    <form className="inline" onSubmit={(e) => s.submit(e, success)}>
      <button disabled={s.busy}>{label}</button>
      <Status {...s} />
    </form>
  );
}
