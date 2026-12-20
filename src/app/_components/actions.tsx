"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatMinutes as fmt } from "@/lib/time";
import { postJson } from "./post";
import { Sheet } from "./sheet";
import { BoxIcon, ChevronIcon, ClockIcon, MailIcon, MoreIcon, PlusIcon, UserPlusIcon } from "./icons";

// ---------------------------------------------------------------------------
// Gemeinsame Bausteine
// ---------------------------------------------------------------------------

/** Schickt JSON an die API, zeigt Fehler, lädt die Seite nach Erfolg neu. */
function useAction(onDone: () => void) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(url: string, body: unknown = {}) {
    setBusy(true);
    setError(null);
    const res = await postJson(url, body);
    setBusy(false);
    if (!res.ok) return setError(res.message);
    onDone();
    router.refresh();
  }
  return { busy, error, run, setError };
}

function Tile({ icon, label, onClick, primary }: { icon: React.ReactNode; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button type="button" className={`tile${primary ? " primary" : ""}`} onClick={onClick}>
      <span className="icon">{icon}</span>
      {label}
    </button>
  );
}

function Chips({ options, value, onChange, format }: { options: number[]; value: number | null; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <div className={`chips${options.length > 5 ? " many" : ""}`} role="group">
      {options.map((o) => (
        <button key={o} type="button" className="chip" aria-pressed={value === o} onClick={() => onChange(o)}>
          {format(o)}
        </button>
      ))}
    </div>
  );
}

type As = "tile" | "link" | "item" | "button" | "small" | "none";

/** Heutiges Datum in der Zeitzone des Geräts, als JJJJ-MM-TT */
const localDate = (offsetDays = 0) => { const d = new Date(); d.setDate(d.getDate() + offsetDays); return d.toLocaleDateString("sv-SE"); };

/** Derselbe Auslöser in vier Formen: Kachel, Link unten in einer Karte, Eintrag im „…“-Menü, normaler Knopf */
function Trigger({ as, icon, label, onClick, primary }: { as: As; icon: React.ReactNode; label: string; onClick: () => void; primary?: boolean }) {
  if (as === "link") return <button type="button" className="card-link" onClick={onClick}>{label}</button>;
  if (as === "item") return <button type="button" className="menu-item" onClick={onClick}><span className="icon">{icon}</span><span>{label}</span><ChevronIcon /></button>;
  if (as === "button") return <button type="button" className="btn" onClick={onClick}>{icon}{label}</button>;
  if (as === "small") return <button type="button" className="btn small" onClick={onClick}>{label}</button>;
  if (as === "none") return null;
  return <Tile primary={primary} icon={icon} label={label} onClick={onClick} />;
}

/** „…“ unten rechts in einer Karte: weitere, seltenere Aktionen */
export function MoreMenu({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="more" aria-label="Weitere Aktionen" onClick={() => setOpen(true)}><MoreIcon /></button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className="menu">{children}</div>
      </Sheet>
    </>
  );
}

const ErrorText = ({ text }: { text: string | null }) => (text ? <p className="msg error" role="alert">{text}</p> : null);

// ---------------------------------------------------------------------------
// Kunde
// ---------------------------------------------------------------------------

/** US-04: Stunden anfragen, mit fertigen Größen zum Antippen. Inhalt für Panel und eigene Seite. */
function RequestHoursForm({ onDone }: { onDone?: () => void }) {
  const [hours, setHours] = useState<number | null>(10);
  const [sent, setSent] = useState(false);
  const a = useAction(() => setSent(true));
  if (sent) {
    return (
      <>
        <div className="hint"><p><strong>Anfrage gesendet</strong>Sie bekommen die Rechnung per E-Mail. Die Anfrage erscheint auf Ihrer Übersicht unter „Unterwegs“.</p></div>
        {onDone ? <button className="btn block" onClick={onDone}>Fertig</button> : <a className="btn block" href="/">Zur Übersicht</a>}
      </>
    );
  }
  return (
    <>
      <Chips options={[5, 10, 20, 40]} value={hours} onChange={setHours} format={(h) => `${h} h`} />
      <button className="btn block" disabled={!hours || a.busy} onClick={() => a.run("/api/me/packages", { hours })}>
        {hours} Stunden anfragen
      </button>
      <ErrorText text={a.error} />
    </>
  );
}

export function RequestPackageAction({ as = "tile", startOpen = false }: { as?: As; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [key, setKey] = useState(0);
  const router = useRouter();
  // Über /paket-anfragen geöffnet: beim Schließen die Adresse wieder auf die Übersicht setzen
  const close = () => { setOpen(false); setKey((k) => k + 1); if (startOpen) router.replace("/"); };
  return (
    <>
      <Trigger as={as} primary icon={<PlusIcon />} label="Stunden nachkaufen" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={close} title="Stunden nachkaufen" subtitle="Wählen Sie, wie viele Stunden Sie möchten. Sie bekommen eine Rechnung, und sobald sie bezahlt ist, steht das Guthaben bereit.">
        <RequestHoursForm key={key} onDone={close} />
      </Sheet>
    </>
  );
}


// ---------------------------------------------------------------------------
// Admin: Firma
// ---------------------------------------------------------------------------

const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480];

/** US-07: Arbeit buchen. Zeigt vorher, wie viel danach übrig bleibt (US-08). */
export function BookWorkAction({ companyId, balanceMinutes, as = "tile", label = "Arbeit buchen", request }: {
  companyId: string;
  balanceMinutes: number;
  as?: As;
  label?: string;
  /** US-13: Buchung zu einer Arbeitsanfrage, Felder sind vorausgefüllt */
  request?: { id: string; description: string; estimatedMinutes: number; wantedDate: string };
}) {
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState<number | null>(request?.estimatedMinutes ?? 60);
  // Freies Feld erst auf Wunsch, oder wenn die angefragte Dauer keinen eigenen Knopf hat
  const [otherDuration, setOtherDuration] = useState(request ? !DURATIONS.includes(request.estimatedMinutes) : false);
  const [description, setDescription] = useState(request?.description ?? "");
  const [date, setDate] = useState(() => (request && request.wantedDate <= localDate() ? request.wantedDate : localDate()));
  const a = useAction(() => { setOpen(false); setDescription(""); });
  const after = balanceMinutes - (minutes ?? 0);
  const tooMuch = minutes !== null && after < 0;
  const over = request && minutes ? minutes - request.estimatedMinutes : 0;
  const [overrunReason, setOverrunReason] = useState("");
  return (
    <>
      <Trigger as={as} primary icon={<ClockIcon />} label={label} onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Arbeit buchen" subtitle={request ? "Aus der Anfrage des Kunden übernommen. Tragen Sie die tatsächliche Dauer ein. Danach ist die Anfrage erledigt." : "Die Zeit wird vom Guthaben abgezogen, die zuerst gekauften Stunden zuerst."}>
        <form className="form" onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/companies/${companyId}/bookings`, { workDate: date, description, durationMinutes: minutes, ...(request ? { workRequestId: request.id } : {}), ...(over > 0 ? { overrunReason } : {}) }); }}>
          <label className="field"><span>Was wurde gemacht?</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="z. B. Drucker eingerichtet" required maxLength={500} />
          </label>
          <div className="field"><span>Wie lange?</span>
            <Chips options={DURATIONS} value={minutes} onChange={setMinutes} format={fmt} />
          </div>
          {otherDuration ? (
            <label className="field"><span>Andere Dauer in Minuten (15er-Schritte)</span>
              <input type="number" inputMode="numeric" min={15} step={15} value={minutes ?? ""} onChange={(e) => setMinutes(e.target.value ? Number(e.target.value) : null)} />
            </label>
          ) : <button type="button" className="linkish" onClick={() => setOtherDuration(true)}>Andere Dauer eingeben</button>}
          <label className="field"><span>Wann?</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          {over > 0 && (
            <label className="field"><span className="warn">{fmt(over)} länger als geschätzt. Warum? Der Kunde sieht das.</span>
              <input value={overrunReason} onChange={(e) => setOverrunReason(e.target.value)} placeholder="z. B. Daten mussten übertragen werden" required maxLength={500} />
            </label>
          )}
          <div className={`preview${tooMuch ? " bad" : ""}`}>
            <span>Danach übrig</span><b>{tooMuch ? "Guthaben reicht nicht" : fmt(after)}</b>
          </div>
          <button className="btn block" disabled={!minutes || !description.trim() || tooMuch || (over > 0 && !overrunReason.trim()) || a.busy}>
            {minutes ? `${fmt(minutes)} buchen` : "Dauer wählen"}
          </button>
          <ErrorText text={a.error} />
        </form>
      </Sheet>
    </>
  );
}

/** US-06: Paket direkt anlegen (z. B. nach Telefonat) */
export function NewPackageAction({ companyId, as = "tile" }: { companyId: string; as?: As }) {
  const [open, setOpen] = useState(false);
  const [hours, setHours] = useState<number | null>(10);
  const [rate, setRate] = useState("");
  const a = useAction(() => setOpen(false));
  const cents = Math.round(Number(rate.replace(",", ".")) * 100);
  return (
    <>
      <Trigger as={as} icon={<BoxIcon />} label="Stunden anlegen" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Stunden anlegen" subtitle="Zum Beispiel nach einem Telefonat. Die Stunden zählen erst, wenn Sie den Zahlungseingang bestätigen. Der Stundensatz lässt sich danach nicht mehr ändern.">
        <form className="form" onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/companies/${companyId}/packages`, { hours, hourlyRateCents: cents }); }}>
          <div className="field"><span>Stunden</span><Chips options={[5, 10, 20, 40]} value={hours} onChange={setHours} format={(h) => `${h} h`} /></div>
          <label className="field"><span>Stundensatz in Euro</span>
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="z. B. 90" required />
          </label>
          <button className="btn block" disabled={!hours || !(cents > 0) || a.busy}>Stunden anlegen</button>
          <ErrorText text={a.error} />
        </form>
      </Sheet>
    </>
  );
}

export function ResendInviteAction({ userId, email, as = "tile" }: { userId: string; email: string; as?: As }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const a = useAction(() => setDone(true));
  const close = () => { setOpen(false); setDone(false); };
  return (
    <>
      <Trigger as={as} icon={<MailIcon />} label="Zugang schicken" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={close} title="Zugang neu schicken" subtitle={`${email} bekommt einen neuen Link, um das Passwort zu setzen. Er gilt 48 Stunden, ältere Links werden ungültig.`}>
        {done
          ? <><div className="hint"><p><strong>Verschickt</strong>Die E-Mail ist unterwegs.</p></div><button className="btn block" onClick={close}>Fertig</button></>
          : <><button className="btn block" disabled={a.busy} onClick={() => a.run(`/api/admin/users/${userId}/resend-invite`)}>Link schicken</button><ErrorText text={a.error} /></>}
      </Sheet>
    </>
  );
}

/**
 * Der eine nächste Schritt für ein Paket, je nach Status (FA-04):
 * angefragt → bestätigen oder ablehnen, wartet auf Zahlung → Zahlung eingegangen.
 */
export function PackageNextStep({ id, status, totalMinutes }: { id: string; status: string; totalMinutes: number }) {
  const [sheet, setSheet] = useState<null | "confirm" | "reject" | "paid">(null);
  const [rate, setRate] = useState("");
  const [reason, setReason] = useState("");
  const a = useAction(() => setSheet(null));
  const cents = Math.round(Number(rate.replace(",", ".")) * 100);
  if (status === "requested") {
    return (
      <>
        <div className="foot-actions">
          <button className="btn small quiet" onClick={() => setSheet("reject")}>Ablehnen</button>
          <button className="btn small" onClick={() => setSheet("confirm")}>Annehmen</button>
        </div>
        <Sheet open={sheet === "confirm"} onClose={() => setSheet(null)} title={`${fmt(totalMinutes)} annehmen`} subtitle="Tragen Sie den Stundensatz der Rechnung ein. Danach warten die Stunden auf die Zahlung.">
          <form className="form" onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/packages/${id}/confirm`, { hourlyRateCents: cents }); }}>
            <label className="field"><span>Stundensatz in Euro</span><input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="z. B. 90" required /></label>
            {cents > 0 && <div className="preview"><span>Rechnungsbetrag</span><b>{(cents * totalMinutes / 60 / 100).toLocaleString("de-AT", { style: "currency", currency: "EUR" })}</b></div>}
            <button className="btn block" disabled={!(cents > 0) || a.busy}>Annehmen</button>
            <ErrorText text={a.error} />
          </form>
        </Sheet>
        <Sheet open={sheet === "reject"} onClose={() => setSheet(null)} title="Anfrage ablehnen" subtitle="Der Kunde sieht die Anfrage dann als abgelehnt, mit Ihrem Grund.">
          <form className="form" onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/packages/${id}/reject`, { reason }); }}>
            <label className="field"><span>Grund</span><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="z. B. doppelt angefragt" required /></label>
            <button className="btn block danger" disabled={!reason.trim() || a.busy}>Ablehnen</button>
            <ErrorText text={a.error} />
          </form>
        </Sheet>
      </>
    );
  }
  if (status === "open") {
    return (
      <>
        <button className="btn small" onClick={() => setSheet("paid")}>Zahlung eingegangen</button>
        <Sheet open={sheet === "paid"} onClose={() => setSheet(null)} title="Zahlung eingegangen?" subtitle={`Das Guthaben des Kunden steigt sofort um ${fmt(totalMinutes)}.`}>
          <button className="btn block" disabled={a.busy} onClick={() => a.run(`/api/admin/packages/${id}/mark-paid`)}>Ja, Zahlung ist da</button>
          <ErrorText text={a.error} />
        </Sheet>
      </>
    );
  }
  return null;
}

/** US-10: Buchung stornieren, mit Grund */
export function CancelBookingAction({ id, label }: { id: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const a = useAction(() => setOpen(false));
  return (
    <>
      <button className="btn small quiet" onClick={() => setOpen(true)}>Stornieren</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Buchung stornieren" subtitle={`${label}. Die Zeit geht zurück auf das Guthaben, die Buchung bleibt als storniert sichtbar.`}>
        <form className="form" onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/bookings/${id}/cancel`, { reason }); }}>
          <label className="field"><span>Grund</span><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="z. B. falsche Firma" required /></label>
          <button className="btn block danger" disabled={!reason.trim() || a.busy}>Stornieren</button>
          <ErrorText text={a.error} />
        </form>
      </Sheet>
    </>
  );
}

// ---------------------------------------------------------------------------
// Admin: Firmen
// ---------------------------------------------------------------------------

/** US-05: neuen Kunden anlegen, der eine Einladung bekommt */
export function NewCustomerAction({ as = "button" }: { as?: As }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [f, setF] = useState({ companyName: "", name: "", email: "" });
  const a = useAction(() => { setDone(f.email); setF({ companyName: "", name: "", email: "" }); });
  const close = () => { setOpen(false); setDone(null); };
  return (
    <>
      <Trigger as={as} primary icon={as === "button" ? <PlusIcon /> : <UserPlusIcon />} label="Neuer Kunde" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={close} title="Neuer Kunde" subtitle="Der Kunde bekommt eine E-Mail mit einem Link, um sein Passwort zu setzen.">
        {done ? (
          <><div className="hint"><p><strong>Kunde angelegt</strong>Die Einladung an {done} ist unterwegs. Der Link gilt 48 Stunden.</p></div><button className="btn block" onClick={close}>Fertig</button></>
        ) : (
          <form className="form" onSubmit={(e) => { e.preventDefault(); a.run("/api/admin/companies", f); }}>
            <label className="field"><span>Firma</span><input value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} placeholder="z. B. Muster GmbH" required /></label>
            <label className="field"><span>Ansprechperson</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Vor- und Nachname" required /></label>
            <label className="field"><span>E-Mail</span><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
            <button className="btn block" disabled={a.busy}>Anlegen und einladen</button>
            <ErrorText text={a.error} />
          </form>
        )}
      </Sheet>
    </>
  );
}

// ---------------------------------------------------------------------------
// Konto
// ---------------------------------------------------------------------------

/** US-12 vom Konto aus: Link zum neuen Passwort an die eigene Adresse */
export function PasswordLinkAction({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { setOpen(false); setSent(false); setError(null); };
  async function send() {
    setBusy(true);
    const res = await postJson("/api/auth/request-password-reset", { email, redirectTo: `${window.location.origin}/passwort-setzen` });
    setBusy(false);
    if (!res.ok) return setError(res.message);
    setSent(true);
  }
  return (
    <>
      <Trigger as="item" icon={<MailIcon />} label="Passwort ändern" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={close} title="Passwort ändern" subtitle={`Wir schicken einen Link an ${email}. Damit setzen Sie ein neues Passwort. Der Link gilt 1 Stunde.`}>
        {sent
          ? <><div className="hint"><p><strong>Schauen Sie in Ihr Postfach</strong>Der Link ist unterwegs.</p></div><button className="btn block" onClick={close}>Fertig</button></>
          : <><button className="btn block" disabled={busy} onClick={send}>Link schicken</button><ErrorText text={error} /></>}
      </Sheet>
    </>
  );
}

/** Abmelden mit Rückfrage */
export function LogoutAction() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn block danger" onClick={() => setOpen(true)}>Abmelden</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Wirklich abmelden?" subtitle="Beim nächsten Mal melden Sie sich wieder mit E-Mail und Passwort an.">
        <button type="button" className="btn block danger" onClick={async () => { await postJson("/api/auth/sign-out"); router.replace("/login"); router.refresh(); }}>Ja, abmelden</button>
        <button type="button" className="btn block quiet" onClick={() => setOpen(false)}>Angemeldet bleiben</button>
      </Sheet>
    </>
  );
}

// ---------------------------------------------------------------------------
// US-13: Arbeit anfragen (Kunde) und ablehnen (Admin)
// ---------------------------------------------------------------------------

/** Kunde fragt Arbeit an: was, wann, ungefähr wie lange. Gebucht wird später die echte Dauer. */
export function WorkRequestAction({ balanceMinutes, as = "link" }: { balanceMinutes: number; as?: As }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [description, setDescription] = useState("");
  const [day, setDay] = useState<"today" | "tomorrow" | "other">("today");
  const [other, setOther] = useState(() => localDate(2));
  const [minutes, setMinutes] = useState<number | null>(60);
  const a = useAction(() => { setSent(true); setDescription(""); });
  const close = () => { setOpen(false); setSent(false); a.setError(null); };
  const wantedDate = day === "today" ? localDate() : day === "tomorrow" ? localDate(1) : other;
  const after = balanceMinutes - (minutes ?? 0);
  return (
    <>
      <Trigger as={as} primary icon={<ClockIcon />} label="Arbeit anfragen" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={close} title="Arbeit anfragen" subtitle="Ihr Dienstleister sieht die Anfrage sofort. Abgebucht wird erst nach der Arbeit, mit der tatsächlichen Dauer.">
        {sent ? (
          <>
            <div className="hint"><p><strong>Anfrage gesendet</strong>Sie sehen sie auf Ihrer Übersicht unter „Unterwegs“, bis die Arbeit erledigt ist.</p></div>
            <button className="btn block" onClick={close}>Fertig</button>
          </>
        ) : (
          <form className="form" onSubmit={(e) => { e.preventDefault(); a.run("/api/me/work-requests", { description, wantedDate, estimatedMinutes: minutes }); }}>
            <label className="field"><span>Was soll gemacht werden?</span>
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="z. B. Neuen Laptop einrichten" required maxLength={500} />
            </label>
            <div className="field"><span>Wann?</span>
              <div className="chips" role="group">
                {([["today", "Heute"], ["tomorrow", "Morgen"], ["other", "Anderer Tag"]] as const).map(([k, l]) => (
                  <button key={k} type="button" className="chip" aria-pressed={day === k} onClick={() => setDay(k)}>{l}</button>
                ))}
              </div>
              {day === "other" && <input type="date" value={other} min={localDate()} onChange={(e) => setOther(e.target.value)} required />}
            </div>
            <div className="field"><span>Wie lange ungefähr?</span>
              <Chips options={DURATIONS} value={minutes} onChange={setMinutes} format={fmt} />
            </div>
            <div className={`preview${after < 0 ? " bad" : ""}`}>
              <span>Guthaben danach, geschätzt</span><b>{after < 0 ? "reicht nicht" : fmt(after)}</b>
            </div>
            {after < 0 && <p className="msg error">Ihr Guthaben reicht dafür voraussichtlich nicht. Sie können trotzdem anfragen, gebucht werden kann aber nur bezahlte Zeit. Am besten vorher Stunden nachkaufen.</p>}
            <button className="btn block" disabled={!minutes || !description.trim() || a.busy}>Anfrage senden</button>
            <ErrorText text={a.error} />
          </form>
        )}
      </Sheet>
    </>
  );
}

/** US-13: Admin nimmt die Anfrage mit einem Termin an. Gebucht wird erst nach der Arbeit. */
export function AcceptWorkRequestAction({ id, description, wantedDate }: { id: string; description: string; wantedDate: string }) {
  const [open, setOpen] = useState(false);
  const [plannedDate, setPlannedDate] = useState(() => (wantedDate < localDate() ? localDate() : wantedDate));
  const a = useAction(() => setOpen(false));
  return (
    <>
      <button className="btn small" onClick={() => setOpen(true)}>Annehmen</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Anfrage annehmen" subtitle={`„${description}“. Der Kunde bekommt eine Mitteilung mit dem Termin. Abgebucht wird erst, wenn Sie die Arbeit erledigt haben.`}>
        <form className="form" onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/work-requests/${id}/accept`, { plannedDate }); }}>
          <label className="field"><span>Wann machen Sie es?</span><input type="date" value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} required /></label>
          <button className="btn block" disabled={!plannedDate || a.busy}>Annehmen</button>
          <ErrorText text={a.error} />
        </form>
      </Sheet>
    </>
  );
}

export function DeclineWorkRequestAction({ id, description }: { id: string; description: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const a = useAction(() => setOpen(false));
  return (
    <>
      <button className="btn small quiet" onClick={() => setOpen(true)}>Ablehnen</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Anfrage ablehnen" subtitle={`„${description}“. Der Kunde sieht die Anfrage als abgelehnt, mit Ihrem Grund.`}>
        <form className="form" onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/work-requests/${id}/decline`, { reason }); }}>
          <label className="field"><span>Grund</span><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="z. B. Termin erst nächste Woche möglich" required /></label>
          <button className="btn block danger" disabled={!reason.trim() || a.busy}>Ablehnen</button>
          <ErrorText text={a.error} />
        </form>
      </Sheet>
    </>
  );
}
