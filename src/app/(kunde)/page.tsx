import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { getMyCompany } from "@/modules/companies/service";
import { listMyBookings } from "@/modules/bookings/service";
import { listMyPackages } from "@/modules/packages/service";
import { formatDate, formatMinutes } from "@/lib/time";
import { RequestPackageAction } from "../_components/actions";
import { BalanceCard, PackageSteps, packageSubtitle, purchasedOfActive } from "../_components/blocks";
import { DownloadIcon, ListIcon } from "../_components/icons";

// US-02 Guthaben, US-03 letzte Arbeiten, US-04 nachkaufen: alles auf einer Seite
export default async function Dashboard() {
  const actor = await pageActor("customer");
  const [company, packages, bookings] = await Promise.all([getMyCompany(actor), listMyPackages(actor), listMyBookings(actor)]);
  const pending = packages.filter((p) => p.status === "requested" || p.status === "open");
  return (
    <>
      <div className="hello">
        <h1>{company.name}</h1>
        <p>Ihr Stundenkonto beim IT-Dienstleister.</p>
      </div>

      <BalanceCard balance={company.balanceMinutes} purchased={purchasedOfActive(packages)} audience="kunde" />

      <div className="tiles">
        <RequestPackageAction />
        <Link href="/verlauf" className="tile"><span className="icon"><ListIcon /></span>Alle Arbeiten</Link>
        <a href="/api/me/bookings.csv" className="tile"><span className="icon"><DownloadIcon /></span>Als Excel (CSV)</a>
      </div>

      {pending.length > 0 && (
        <section className="card">
          <h2>Unterwegs</h2>
          <div className="rows">
            {pending.map((p) => (
              <div className="row" key={p.id}>
                <div className="row-main">
                  <div className="row-title">{formatMinutes(p.totalMinutes)} angefragt</div>
                  <div className="row-sub">{packageSubtitle(p, "kunde")}</div>
                </div>
                <PackageSteps status={p.status} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h2>Zuletzt erledigt</h2>
        {bookings.rows.length === 0 ? (
          <div className="empty"><strong>Noch keine Arbeiten</strong>Sobald Ihr Dienstleister etwas für Sie erledigt, sehen Sie es hier.</div>
        ) : (
          <div className="rows">
            {bookings.rows.slice(0, 5).map((b) => (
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
    </>
  );
}
