import Link from "next/link";
import { notFound } from "next/navigation";
import { pageActor } from "@/modules/auth/session";
import { getCompany } from "@/modules/companies/service";
import { listBookings } from "@/modules/bookings/service";
import { listPackages } from "@/modules/packages/service";
import { listOpenWorkRequests } from "@/modules/work-requests/service";
import { AppError } from "@/lib/errors";
import { formatDate, formatMinutes, parsePage, today } from "@/lib/time";
import { BookWorkAction, CancelBookingAction, ExtendPackageAction, MoreMenu, NewPackageAction, PackageNextStep, ResendInviteAction } from "../../../_components/actions";
import { AdminRequest } from "../../../_components/admin-request";
import { BalanceCard, Band, isExpired, PackageCard, packageSubtitle, Pager, PaidList, purchasedOfActive, splitPackages } from "../../../_components/blocks";

export default async function CompanyDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ seite?: string }> }) {
  const actor = await pageActor("admin");
  const { id } = await params;
  const page = parsePage((await searchParams).seite);
  const company = await getCompany(actor, id).catch((err) => {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  });
  const [packages, bookings, jobs] = await Promise.all([listPackages(actor, id), listBookings(actor, id, page), listOpenWorkRequests(actor, id)]);
  const { active, past } = splitPackages(packages);
  const open = active.filter((p) => p.status !== "paid");
  const paid = active.filter((p) => p.status === "paid");
  const contact = company.contacts[0];
  return (
    <>
      <Band
        kicker={<Link href="/admin/firmen">← Kunden</Link>}
        title={company.name}
        sub={contact ? `${contact.name} · ${contact.email}` : undefined}
      />

      <BalanceCard
        lift
        balance={company.balanceMinutes}
        purchased={purchasedOfActive(packages)}
        audience="admin"
        foot={<>
          <BookWorkAction as="link" companyId={id} balanceMinutes={company.balanceMinutes} />
          <MoreMenu title="Weitere Aktionen">
            <NewPackageAction as="item" companyId={id} />
            {contact && <ResendInviteAction as="item" userId={contact.id} email={contact.email} />}
          </MoreMenu>
        </>}
      />

      {contact?.inviteFailedAt && (
        <section className="card notice" role="status">
          <div className="empty"><strong>Einladung nicht verschickt</strong>Die E-Mail an {contact.email} konnte am {formatDate(contact.inviteFailedAt)} nicht verschickt werden. Der Kunde kann sich noch nicht anmelden.</div>
          <div className="card-foot plain"><ResendInviteAction as="button" userId={contact.id} email={contact.email} /></div>
        </section>
      )}

      {open.length + jobs.length > 0 && <h2 className="section-title">Zu erledigen</h2>}
      {jobs.map((r) => <AdminRequest key={r.id} r={r} />)}
      {open.map((p) => (
        <PackageCard key={p.id} p={p} audience="admin" foot={<>
          <span className="foot-label">{p.status === "requested" ? "Neue Anfrage" : "Wartet auf Zahlung"}</span>
          <PackageNextStep id={p.id} status={p.status} totalMinutes={p.totalMinutes} />
        </>} />
      ))}

      {paid.length > 0 && <h2 className="section-title">Bezahlte Stunden</h2>}
      {paid.length > 0 && <PaidList packages={paid} action={(p) => p.expiresOn! <= today(90) && <ExtendPackageAction id={p.id} remainingMinutes={p.remainingMinutes} expiresOn={p.expiresOn!} />} />}

      <h2 className="section-title">Gebuchte Arbeiten</h2>
      <section className="card">
        {bookings.rows.length === 0 ? (
          <div className="empty"><strong>Noch nichts gebucht</strong>Mit „Arbeit buchen“ ziehen Sie erledigte Arbeit vom Guthaben ab. Der Kunde sieht sie sofort.</div>
        ) : (
          <div className="rows">
            {bookings.rows.map((b) => (
              <div className="row" key={b.id}>
                <div className="row-main">
                  <div className="row-title">{b.description}</div>
                  <div className="row-sub">{formatDate(b.workDate)}{b.cancelledAt && ` · storniert: ${b.cancelReason}`}</div>
                </div>
                <span className={`amount${b.cancelledAt ? " struck" : " minus"}`}>{b.cancelledAt ? "" : "− "}{formatMinutes(b.durationMinutes)}</span>
                {!b.cancelledAt && <CancelBookingAction id={b.id} label={`${b.description}, ${formatMinutes(b.durationMinutes)}`} />}
              </div>
            ))}
          </div>
        )}
      </section>
      <Pager page={page} total={bookings.total} pageSize={bookings.pageSize} href={`/admin/firmen/${id}`} />

      {past.length > 0 && (
        <>
          <h2 className="section-title">Frühere Stunden</h2>
          <section className="card">
            <div className="rows">
              {past.map((p) => (
                <div className="row" key={p.id}>
                  <div className="row-main">
                    <div className="row-title">{formatMinutes(p.totalMinutes)} {p.status === "rejected" ? "abgelehnt" : isExpired(p) ? "verfallen" : "aufgebraucht"}</div>
                    <div className="row-sub">{packageSubtitle(p, "admin")}</div>
                  </div>
                  {isExpired(p) && <ExtendPackageAction id={p.id} remainingMinutes={p.remainingMinutes} expiresOn={p.expiresOn!} />}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
