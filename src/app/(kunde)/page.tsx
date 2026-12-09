import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { getMyCompany } from "@/modules/companies/service";
import { listMyBookings } from "@/modules/bookings/service";
import { listMyPackages } from "@/modules/packages/service";
import { formatDate, formatMinutes } from "@/lib/time";
import { STATUS_LABEL } from "@/modules/packages/labels";

// US-02 Guthaben, US-03 letzte Buchungen
export default async function Dashboard() {
  const actor = await pageActor("customer");
  const [company, packages, bookings] = await Promise.all([getMyCompany(actor), listMyPackages(actor), listMyBookings(actor)]);
  const waiting = packages.filter((p) => p.status === "requested" || p.status === "open");
  return (
    <>
      <h1>{company.name}</h1>
      <div className="card">
        <p className="muted">Restguthaben</p>
        <p className="balance">{formatMinutes(company.balanceMinutes)}</p>
      </div>

      {waiting.length > 0 && (
        <>
          <h2>Wartende Pakete</h2>
          <ul className="list">
            {waiting.map((p) => (
              <li key={p.id}>
                <span className="num">{formatMinutes(p.totalMinutes)}</span>
                <span className="pill warn">{STATUS_LABEL[p.status]}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Letzte Buchungen</h2>
      {bookings.rows.length === 0 ? (
        <p className="muted">Noch keine Buchungen.</p>
      ) : (
        <ul className="list">
          {bookings.rows.slice(0, 5).map((b) => (
            <li key={b.id}>
              <span>{formatDate(b.workDate)} · {b.description}</span>
              <span className="num">{b.cancelledAt ? <span className="pill off">storniert</span> : formatMinutes(b.durationMinutes)}</span>
            </li>
          ))}
        </ul>
      )}
      <p><Link href="/verlauf">Ganzen Verlauf ansehen</Link></p>
    </>
  );
}
