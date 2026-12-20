import { pageActor } from "@/modules/auth/session";
import { listMyBookings } from "@/modules/bookings/service";
import { formatDate, formatMinutes, parsePage } from "@/lib/time";
import { Band, Pager } from "../../_components/blocks";
import { DownloadIcon } from "../../_components/icons";

// US-03: alle Arbeiten, neueste zuerst, 50 pro Seite
export default async function History({ searchParams }: { searchParams: Promise<{ seite?: string }> }) {
  const actor = await pageActor("customer");
  const page = parsePage((await searchParams).seite);
  const { rows, total, pageSize } = await listMyBookings(actor, page);
  const used = rows.filter((b) => !b.cancelledAt).reduce((s, b) => s + b.durationMinutes, 0);
  return (
    <>
      <Band title="Verlauf" sub={total === 0 ? "Noch nichts gebucht." : <>{total} {total === 1 ? "Arbeit" : "Arbeiten"}, neueste zuerst · <span className="nowrap">{formatMinutes(used)}</span> auf dieser Seite</>} />
      <section className="card lift">
        {rows.length === 0 ? (
          <div className="empty"><strong>Noch keine Arbeiten</strong>Hier steht später jede erledigte Arbeit mit Datum und Dauer.</div>
        ) : (
          <div className="rows">
            {rows.map((b) => (
              <div className="row" key={b.id}>
                <div className="row-main">
                  <div className="row-title">{b.description}</div>
                  <div className="row-sub">{formatDate(b.workDate)}{b.cancelledAt && ` · storniert: ${b.cancelReason}`}</div>
                  {b.overrunReason && <div className="row-sub warn">länger als geschätzt: {b.overrunReason}</div>}
                </div>
                <span className={`amount${b.cancelledAt ? " struck" : " minus"}`}>{b.cancelledAt ? "" : "− "}{formatMinutes(b.durationMinutes)}</span>
              </div>
            ))}
          </div>
        )}
        {total > 0 && <a href="/api/me/bookings.csv" className="card-link row-link"><DownloadIcon /> Als Excel herunterladen (CSV)</a>}
      </section>
      <Pager page={page} total={total} pageSize={pageSize} href="/verlauf" />
    </>
  );
}
