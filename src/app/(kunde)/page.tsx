import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { getMyCompany } from "@/modules/companies/service";
import { listMyBookings } from "@/modules/bookings/service";
import { listMyPackages } from "@/modules/packages/service";
import { listMyWorkRequests } from "@/modules/work-requests/service";
import { formatDate, formatMinutes } from "@/lib/time";
import { MoreMenu, RequestPackageAction, WorkRequestAction } from "../_components/actions";
import { BalanceCard, Band, PackageCard, PackageSteps, PaidList, purchasedOfActive, recentlyRejected, splitPackages, Strip, usedMinutes, WorkRequestCard, WorkSteps } from "../_components/blocks";
import { ChevronIcon, DownloadIcon, ListIcon } from "../_components/icons";

// US-02 Guthaben, US-03 letzte Arbeiten, US-04 nachkaufen: alles auf einer Seite
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ nachkaufen?: string }> }) {
  const { nachkaufen } = await searchParams;
  const actor = await pageActor("customer");
  const [company, packages, bookings, requests] = await Promise.all([getMyCompany(actor), listMyPackages(actor), listMyBookings(actor), listMyWorkRequests(actor)]);
  const { active } = splitPackages(packages);
  const rejected = packages.filter(recentlyRejected);
  const pending = active.filter((p) => p.status !== "paid");
  const paid = active.filter((p) => p.status === "paid");
  const openRequests = requests.filter((r) => r.status !== "declined");
  return (
    <>
      <Band kicker={company.name} title="Übersicht" sub="Ihr Stundenkonto für IT-Arbeiten" />

      <BalanceCard
        lift
        balance={company.balanceMinutes}
        purchased={purchasedOfActive(packages)}
        audience="kunde"
        foot={<>
          <WorkRequestAction as="link" balanceMinutes={company.balanceMinutes} />
          <MoreMenu title="Mehr">
            <RequestPackageAction as="item" />
            <Link href="/verlauf" className="menu-item"><span className="icon"><ListIcon /></span><span>Alle Arbeiten</span><ChevronIcon /></Link>
            <a href="/api/me/bookings.csv" className="menu-item"><span className="icon"><DownloadIcon /></span><span>Als Excel herunterladen (CSV)</span><ChevronIcon /></a>
          </MoreMenu>
        </>}
      />

      {nachkaufen === "1" && <RequestPackageAction as="none" startOpen />}

      <Strip items={[
        { label: "Verbraucht", value: formatMinutes(usedMinutes(packages)), note: "seit Beginn" },
        { label: "Arbeiten", value: String(bookings.total), note: "erledigt" },
        { label: "Unterwegs", value: String(pending.length + openRequests.length), note: pending.length + openRequests.length ? "Anfrage läuft" : "nichts offen", tone: pending.length + openRequests.length ? "warn" : "ok" },
      ]} />

      {(pending.length > 0 || rejected.length > 0 || requests.length > 0) && (
        <>
          <h2 className="section-title">Unterwegs</h2>
          {requests.map((r) => <WorkRequestCard key={r.id} r={r} foot={r.status === "declined" ? undefined : <WorkSteps status={r.status} />} />)}
          {[...pending, ...rejected].map((p) => <PackageCard key={p.id} p={p} audience="kunde" foot={<PackageSteps status={p.status} />} />)}
        </>
      )}

      {paid.length > 0 && (
        <>
          <h2 className="section-title">Ihre Stunden</h2>
          <PaidList packages={paid} />
        </>
      )}

      <h2 className="section-title">Zuletzt erledigt</h2>
      <section className="card">
        {bookings.rows.length === 0 ? (
          <div className="empty"><strong>Noch keine Arbeiten</strong>Sobald Ihr Dienstleister etwas für Sie erledigt, sehen Sie es hier mit Datum und Dauer.</div>
        ) : (
          <div className="rows">
            {bookings.rows.slice(0, 5).map((b) => (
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
        {bookings.total > 5 && <Link href="/verlauf" className="card-link row-link">Alle {bookings.total} Arbeiten ansehen</Link>}
      </section>
    </>
  );
}
