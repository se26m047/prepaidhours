import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { listMyBookings } from "@/modules/bookings/service";
import { formatDate, formatMinutes } from "@/lib/time";

// US-03: alle Arbeiten, neueste zuerst, 50 pro Seite
export default async function History({ searchParams }: { searchParams: Promise<{ seite?: string }> }) {
  const actor = await pageActor("customer");
  const page = Math.max(1, Number((await searchParams).seite) || 1);
  const { rows, total, pageSize } = await listMyBookings(actor, page);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const used = rows.filter((b) => !b.cancelledAt).reduce((s, b) => s + b.durationMinutes, 0);
  return (
    <>
      <div className="hello">
        <h1>Alle Arbeiten</h1>
        <p>{total === 0 ? "Noch nichts gebucht." : `${total} Einträge, neueste zuerst. Auf dieser Seite: ${formatMinutes(used)}.`}</p>
      </div>
      <section className="card">
        {rows.length === 0 ? (
          <div className="empty"><strong>Noch keine Arbeiten</strong>Hier steht später jede erledigte Arbeit mit Datum und Dauer.</div>
        ) : (
          <div className="rows">
            {rows.map((b) => (
              <div className="row" key={b.id}>
                <div className="row-main">
                  <div className="row-title">{b.description}</div>
                  <div className="row-sub">{formatDate(b.workDate)}{b.cancelledAt && ` · storniert: ${b.cancelReason}`}</div>
                </div>
                <span className={`amount${b.cancelledAt ? " struck" : ""}`}>{formatMinutes(b.durationMinutes)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      {pages > 1 && (
        <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center" }}>
          {page > 1 && <Link className="btn small ghost" href={`/verlauf?seite=${page - 1}`}>Neuere</Link>}
          <span className="row-sub">Seite {page} von {pages}</span>
          {page < pages && <Link className="btn small ghost" href={`/verlauf?seite=${page + 1}`}>Ältere</Link>}
        </div>
      )}
    </>
  );
}
