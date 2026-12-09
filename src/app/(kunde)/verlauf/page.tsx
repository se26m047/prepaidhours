import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { listMyBookings } from "@/modules/bookings/service";
import { formatDate, formatMinutes } from "@/lib/time";

// US-03: alle Buchungen, neueste zuerst, 50 pro Seite
export default async function History({ searchParams }: { searchParams: Promise<{ seite?: string }> }) {
  const actor = await pageActor("customer");
  const page = Math.max(1, Number((await searchParams).seite) || 1);
  const { rows, total, pageSize } = await listMyBookings(actor, page);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <>
      <h1>Verlauf</h1>
      <p className="lede">{total} Buchungen · <a href="/api/me/bookings.csv">Als CSV herunterladen</a></p>
      <ul className="list">
        {rows.map((b) => (
          <li key={b.id}>
            <span>
              {formatDate(b.workDate)} · {b.description}
              {b.cancelledAt && <span className="muted"> (storniert: {b.cancelReason})</span>}
            </span>
            <span className="num">{b.cancelledAt ? <span className="pill off">storniert</span> : formatMinutes(b.durationMinutes)}</span>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <p className="muted">
          Seite {page} von {pages}
          {page > 1 && <> · <Link href={`/verlauf?seite=${page - 1}`}>zurück</Link></>}
          {page < pages && <> · <Link href={`/verlauf?seite=${page + 1}`}>weiter</Link></>}
        </p>
      )}
    </>
  );
}
