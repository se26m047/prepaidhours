import Link from "next/link";
import { formatCents, formatDate, formatMinutes, today } from "@/lib/time";
import { LOW_BALANCE_MINUTES } from "@/modules/bookings/service";
import type { Thread } from "@/modules/work-requests/extra";
import { BoxIcon, ClockIcon, ListIcon } from "./icons";

/** Farbiges Band oben mit großem Titel. Die erste Karte danach (Klasse "lift") liegt halb darüber. */
export function Band({ title, sub, kicker }: { title: string; sub?: React.ReactNode; kicker?: React.ReactNode }) {
  return (
    <div className="band">
      <div className="band-in">
        {kicker && <div className="band-kicker">{kicker}</div>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}

/** Stunden groß, Minuten klein und hochgestellt: 25:00 h liest sich als „25 Stunden“. */
export function Hours({ minutes, tone }: { minutes: number; tone?: "ok" | "low" | "empty" | "muted" }) {
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, "0");
  return (
    <span className={`hours${tone ? " " + tone : ""}`} aria-label={formatMinutes(minutes)}>
      {h}<span className="hours-min">:{m}</span><span className="hours-unit">h</span>
    </span>
  );
}

/** Kleine Kennzahlen, immer alle sichtbar */
export function Strip({ items, lift }: { items: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: "warn" | "ok" }[]; lift?: boolean }) {
  return (
    <div className={`strip${lift ? " lift" : ""}`} style={{ "--cols": items.length, "--cols-phone": items.length === 4 ? 2 : items.length } as React.CSSProperties}>
      {items.map((i) => (
        <div className="scard" key={i.label}>
          <span className="scard-label">{i.label}</span>
          <b className="scard-value">{i.value}</b>
          {i.note && <span className={`scard-note${i.tone ? " " + i.tone : ""}`}>{i.note}</span>}
        </div>
      ))}
    </div>
  );
}

/** Restguthaben als Hauptkarte, mit dem wichtigsten nächsten Schritt unten (US-02, US-09) */
export function BalanceCard({ balance, purchased, audience, foot, lift }: {
  balance: number;
  purchased: number;
  audience: "kunde" | "admin";
  foot?: React.ReactNode;
  lift?: boolean;
}) {
  const level = balance <= 0 ? "empty" : balance < LOW_BALANCE_MINUTES ? "low" : "ok";
  const pct = purchased > 0 ? Math.max(0, Math.min(100, (balance / purchased) * 100)) : 0;
  const note = {
    kunde: {
      empty: "Ihr Guthaben ist aufgebraucht. Neue Arbeiten können erst gebucht werden, wenn neue Stunden bezahlt sind.",
      low: "Ihr Guthaben wird knapp. Am besten jetzt Stunden nachkaufen.",
      ok: purchased > 0 ? `von ${formatMinutes(purchased)} gekauften Stunden übrig` : "So viel Zeit steht für Ihre IT-Arbeiten bereit.",
    },
    admin: {
      empty: "Kein Guthaben. Buchen geht erst wieder, wenn neue Stunden bezahlt sind.",
      low: "Unter 2 Stunden. Der Kunde sollte bald nachkaufen.",
      ok: purchased > 0 ? `von ${formatMinutes(purchased)} bezahlten Stunden übrig` : "Dieses Guthaben kann gebucht werden.",
    },
  }[audience][level];
  return (
    <article className={`pcard balance ${level}${lift ? " lift" : ""}`} aria-label="Restguthaben">
      <div className="pcard-body">
        <div className="pcard-top">
          <h2>Restguthaben</h2>
          <span className="icon-circle"><ClockIcon /></span>
        </div>
        <Hours minutes={balance} tone={level} />
        {purchased > 0 && <div className={`meter${level === "ok" ? "" : " " + level}`} aria-hidden><span style={{ width: `${pct}%` }} /></div>}
        <p className="pcard-sub">{note}</p>
      </div>
      {foot && <div className="pcard-foot">{foot}</div>}
    </article>
  );
}

type Pkg = { id: string; status: "requested" | "open" | "paid" | "rejected"; totalMinutes: number; remainingMinutes: number; hourlyRateCents: number | null; rejectReason: string | null; requestedAt: Date; paidAt: Date | null; expiresOn: string | null; extensionReason: string | null };

/** US-15: bezahlt, mit Rest, aber nicht mehr gültig */
export const isExpired = (p: Pkg) => p.status === "paid" && p.remainingMinutes > 0 && p.expiresOn! < today();
const isUsable = (p: Pkg) => p.status === "paid" && p.remainingMinutes > 0 && !isExpired(p);

const STEP = { requested: 0, open: 1, paid: 2 } as const;

/** Wo eine Anfrage gerade steht: Angefragt → Rechnung offen → Bezahlt */
export function PackageSteps({ status }: { status: Pkg["status"] }) {
  if (status === "rejected") return <span className="badge off">abgelehnt</span>;
  const now = STEP[status];
  const label = ["Angefragt", "Rechnung offen", "Bezahlt"];
  return (
    <span className="steps">
      {label.map((l, i) => (
        <span key={l} className={i < now ? "done" : i === now ? "now" : ""}>{i > 0 && "→ "}{l}</span>
      ))}
    </span>
  );
}

export function packageSubtitle(p: Pkg, audience: "kunde" | "admin") {
  switch (p.status) {
    case "requested":
      return audience === "kunde" ? `angefragt am ${formatDate(p.requestedAt)}, wir schicken die Rechnung` : `angefragt am ${formatDate(p.requestedAt)}`;
    case "open":
      return audience === "kunde" ? "Rechnung verschickt, wartet auf Zahlung" : `Rechnung über ${formatCents(((p.hourlyRateCents ?? 0) * p.totalMinutes) / 60)} offen`;
    case "paid":
      return isExpired(p) ? `verfallen am ${formatDate(p.expiresOn!)}, ${formatMinutes(p.remainingMinutes)} nicht verbraucht` : `bezahlt am ${formatDate(p.paidAt!)} · noch ${formatMinutes(p.remainingMinutes)} übrig`;
    case "rejected":
      return `abgelehnt: ${p.rejectReason}`;
  }
}

const CARD_TITLE = { requested: "Angefragt", open: "Rechnung offen", paid: "Bezahlt", rejected: "Abgelehnt" } as const;

/** Eine gekaufte oder angefragte Stundenmenge als Karte; der Streifen oben zeigt den Status */
export function PackageCard({ p, audience, foot }: { p: Pkg; audience: "kunde" | "admin"; foot?: React.ReactNode }) {
  const paid = p.status === "paid";
  return (
    <article className={`pcard ${p.status}`}>
      <div className="pcard-body">
        <div className="pcard-top">
          <h3>{CARD_TITLE[p.status]}</h3>
          <span className="icon-circle"><BoxIcon /></span>
        </div>
        <Hours minutes={paid ? p.remainingMinutes : p.totalMinutes} tone={paid ? "ok" : "muted"} />
        {paid
          ? <><div className="meter" aria-hidden><span style={{ width: `${(p.remainingMinutes / p.totalMinutes) * 100}%` }} /></div><p className="pcard-sub">von {formatMinutes(p.totalMinutes)} übrig · bezahlt am {formatDate(p.paidAt!)}</p></>
          : <p className="pcard-sub">{packageSubtitle(p, audience)}</p>}
      </div>
      {foot && <div className="pcard-foot">{foot}</div>}
    </article>
  );
}

/** Bezahlte Stunden mit Rest, kompakt in einer Karte: was davon noch übrig ist und bis wann es gilt */
export function PaidList({ packages, action }: { packages: Pkg[]; action?: (p: Pkg) => React.ReactNode }) {
  return (
    <section className="card">
      <div className="rows">
        {packages.map((p) => (
          <div className="row" key={p.id}>
            <span className="icon-circle small paid-dot"><BoxIcon /></span>
            <div className="row-main">
              <div className="row-title">{formatMinutes(p.totalMinutes)} gekauft</div>
              <div className={`row-sub${p.expiresOn! <= today(90) ? " warn" : ""}`}>gültig bis {formatDate(p.expiresOn!)}</div>
              {p.extensionReason && <div className="row-sub">verlängert: {p.extensionReason}</div>}
              <div className="meter thin" aria-hidden><span style={{ width: `${(p.remainingMinutes / p.totalMinutes) * 100}%` }} /></div>
            </div>
            <div className="row-end"><span className="amount">{formatMinutes(p.remainingMinutes)}</span><span className="row-sub">übrig</span></div>
            {action?.(p)}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Gekaufte Minuten der Pakete, die noch Guthaben haben: Basis für den Balken */
export function purchasedOfActive(packages: Pkg[]) {
  return packages.filter(isUsable).reduce((s, p) => s + p.totalMinutes, 0);
}

/** Verbrauchte Minuten über alle bezahlten Pakete, ohne stornierte Buchungen */
export function usedMinutes(packages: Pkg[]) {
  return packages.filter((p) => p.status === "paid").reduce((s, p) => s + p.totalMinutes - p.remainingMinutes, 0);
}

/** Aktiv = bezahlt mit gültigem Rest, angefragt oder offen. Der Rest ist Verlauf. */
export function splitPackages<T extends Pkg>(packages: T[]) {
  const active = packages.filter((p) => p.status === "requested" || p.status === "open" || isUsable(p));
  const past = packages.filter((p) => !active.includes(p));
  return { active, past };
}

/** US-04: Der Kunde sieht eine abgelehnte Anfrage mit Grund noch 30 Tage nach dem Absenden */
export function recentlyRejected(p: Pkg) {
  return p.status === "rejected" && Date.now() - p.requestedAt.getTime() < 30 * 24 * 60 * 60 * 1000;
}

/** Blättern in langen Listen */
export function Pager({ page, total, pageSize, href }: { page: number; total: number; pageSize: number; href: string }) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  return (
    <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center" }}>
      {page > 1 && <Link className="btn small ghost" href={`${href}?seite=${page - 1}`}>Neuere</Link>}
      <span className="row-sub">Seite {page} von {pages}</span>
      {page < pages && <Link className="btn small ghost" href={`${href}?seite=${page + 1}`}>Ältere</Link>}
    </div>
  );
}

type WorkReq = { id: string; description: string; wantedDate: string; plannedDate: string | null; estimatedMinutes: number; status: "open" | "accepted" | "done" | "declined"; declineReason?: string | null } & Thread;

/** Wo eine Arbeitsanfrage steht: Angefragt → Angenommen → Erledigt */
export function WorkSteps({ status }: { status: WorkReq["status"] }) {
  const now = status === "open" ? 0 : status === "accepted" ? 1 : 2;
  return (
    <span className="steps">
      {["Angefragt", "Angenommen", "Erledigt"].map((l, i) => (
        <span key={l} className={i < now ? "done" : i === now ? "now" : ""}>{i > 0 && "→ "}{l}</span>
      ))}
    </span>
  );
}

type ClosedReq = { id: string; companyName: string; description: string; status: string; estimatedMinutes: number; declineReason: string | null; closedAt: Date | null } & Thread;

const EXTRA_LABEL = { proposed: "wartet auf Zustimmung", approved: "freigegeben", declined: "abgelehnt" } as const;

/** US-13: der Verlauf der zusätzlichen Zeit zu einer Arbeit, älteste Frage zuerst */
export function ExtraThread({ r, decide }: { r: Thread; decide?: (e: Thread["extras"][number]) => React.ReactNode }) {
  if (r.extras.length === 0) return null;
  return (
    <ul className="thread" aria-label="Zusätzliche Zeit">
      {r.extras.map((e) => (
        <li key={e.id} className={e.status}>
          <b>+ {formatMinutes(e.minutes)}</b> {EXTRA_LABEL[e.status]}
          <div className="row-sub">{formatDate(e.createdAt)} · {e.reason}</div>
          {e.status === "proposed" && decide?.(e)}
        </li>
      ))}
    </ul>
  );
}

/** Abgeschlossene Anfragen: geschätzt und tatsächlich gebucht nebeneinander */
export function ClosedRequests({ items, showCompany, action }: { items: ClosedReq[]; showCompany?: boolean; action?: (r: ClosedReq) => React.ReactNode }) {
  return (
    <section className="card">
      <div className="rows">
        {items.map((r) => (
          <div className="row" key={r.id}>
            <div className="row-main">
              <div className="row-title">{r.description}</div>
              <div className="row-sub">
                {showCompany && `${r.companyName} · `}
                {r.status === "declined" ? `abgelehnt: ${r.declineReason}` : `erledigt am ${formatDate(r.closedAt!)} · geschätzt ${formatMinutes(r.estimatedMinutes)}`}
              </div>
              <ExtraThread r={r} />
              {action?.(r)}
            </div>
            {r.status === "done" && <span className="amount">{formatMinutes(r.bookedMinutes)}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** „Heute“, „Morgen“ oder das Datum */
export function dayLabel(date: string) {
  if (date === today()) return "heute";
  if (date === today(1)) return "morgen";
  return `am ${formatDate(date)}`;
}

/** US-13: eine Arbeitsanfrage des Kunden als Karte; der Streifen zeigt offen oder abgelehnt */
export function WorkRequestCard({ r, title, foot, decide }: { r: WorkReq; title?: React.ReactNode; foot?: React.ReactNode; decide?: (e: Thread["extras"][number]) => React.ReactNode }) {
  const declined = r.status === "declined";
  return (
    <article className={`pcard ${declined ? "rejected" : r.status === "accepted" || r.status === "done" ? "paid" : "requested"}`}>
      <div className="pcard-body">
        <div className="pcard-top">
          <h3>{title ?? (declined ? "Anfrage abgelehnt" : r.status === "accepted" ? "Arbeit angenommen" : r.status === "done" ? "Arbeit erledigt" : "Arbeit angefragt")}</h3>
          <span className="icon-circle"><ListIcon /></span>
        </div>
        <div className="row-title">{r.description}</div>
        <p className="pcard-sub">
          {declined ? `abgelehnt: ${r.declineReason}` : `${r.status === "accepted" || r.status === "done" ? `geplant ${dayLabel(r.plannedDate!)}` : `gewünscht ${dayLabel(r.wantedDate)}`}${r.approvedMinutes === r.estimatedMinutes ? ` · geschätzt ${formatMinutes(r.estimatedMinutes)}` : ` · freigegeben ${formatMinutes(r.approvedMinutes)}`}${r.bookedMinutes > 0 ? ` · schon gebucht ${formatMinutes(r.bookedMinutes)}` : ""}`}
        </p>
        <ExtraThread r={r} decide={decide} />
      </div>
      {foot && <div className="pcard-foot">{foot}</div>}
    </article>
  );
}
