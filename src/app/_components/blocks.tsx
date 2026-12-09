import { formatCents, formatDate, formatMinutes } from "@/lib/time";
import { LOW_BALANCE_MINUTES } from "@/modules/bookings/service";

/** Restguthaben groß, mit Balken und einem Satz, was er bedeutet (US-02, US-09) */
export function BalanceCard({ balance, purchased, audience, children }: {
  balance: number;
  purchased: number;
  audience: "kunde" | "admin";
  children?: React.ReactNode;
}) {
  const level = balance <= 0 ? "empty" : balance < LOW_BALANCE_MINUTES ? "low" : "ok";
  const pct = purchased > 0 ? Math.max(0, Math.min(100, (balance / purchased) * 100)) : 0;
  const note = {
    kunde: {
      empty: "Ihr Guthaben ist aufgebraucht. Neue Arbeiten können erst gebucht werden, wenn neue Stunden bezahlt sind.",
      low: "Ihr Guthaben wird knapp. Am besten jetzt Stunden nachkaufen.",
      ok: "So viel Zeit steht für Ihre IT-Arbeiten noch bereit.",
    },
    admin: {
      empty: "Kein Guthaben. Buchen geht erst wieder, wenn neue Stunden bezahlt sind.",
      low: "Unter 2 Stunden. Der Kunde wurde per E-Mail erinnert.",
      ok: "Dieses Guthaben kann gebucht werden.",
    },
  }[audience][level];
  return (
    <section className="balance-card" aria-label="Restguthaben">
      <span className="balance-label">Restguthaben</span>
      <span className={`balance-value${level === "ok" ? "" : " " + level}`}>{formatMinutes(balance)}</span>
      {purchased > 0 && <div className={`meter${level === "low" ? " low" : ""}`} aria-hidden><span style={{ width: `${pct}%` }} /></div>}
      <p className="balance-note">{note}</p>
      {children}
    </section>
  );
}

type Pkg = { id: string; status: "requested" | "open" | "paid" | "rejected"; totalMinutes: number; remainingMinutes: number; hourlyRateCents: number | null; rejectReason: string | null; requestedAt: Date; paidAt: Date | null };

const STEP = { requested: 0, open: 1, paid: 2 } as const;

/** Wo ein Paket gerade steht: Angefragt → Rechnung → Bezahlt */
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
      return `bezahlt am ${formatDate(p.paidAt!)} · noch ${formatMinutes(p.remainingMinutes)} übrig`;
    case "rejected":
      return `abgelehnt: ${p.rejectReason}`;
  }
}

/** Gekaufte Minuten der Pakete, die noch Guthaben haben: Basis für den Balken */
export function purchasedOfActive(packages: Pkg[]) {
  return packages.filter((p) => p.status === "paid" && p.remainingMinutes > 0).reduce((s, p) => s + p.totalMinutes, 0);
}
