import Link from "next/link";
import { notFound } from "next/navigation";
import { pageActor } from "@/modules/auth/session";
import { getCompany } from "@/modules/companies/service";
import { listBookings } from "@/modules/bookings/service";
import { listPackages } from "@/modules/packages/service";
import { AppError } from "@/lib/errors";
import { formatDate, formatMinutes } from "@/lib/time";
import { BookWorkAction, CancelBookingAction, NewPackageAction, PackageNextStep, ResendInviteAction } from "../../../_components/actions";
import { BalanceCard, PackageSteps, packageSubtitle, purchasedOfActive } from "../../../_components/blocks";

export default async function CompanyDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await pageActor("admin");
  const { id } = await params;
  const company = await getCompany(actor, id).catch((err) => {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  });
  const [packages, bookings] = await Promise.all([listPackages(id), listBookings(id)]);
  const contact = company.contacts[0];
  return (
    <>
      <div className="hello">
        <p className="crumb"><Link href="/admin/firmen">← Kunden</Link></p>
        <h1>{company.name}</h1>
        {contact && <p>{contact.name} · {contact.email}</p>}
      </div>

      <BalanceCard balance={company.balanceMinutes} purchased={purchasedOfActive(packages)} audience="admin" />

      <div className="tiles">
        <BookWorkAction companyId={id} balanceMinutes={company.balanceMinutes} />
        <NewPackageAction companyId={id} />
        {contact && <ResendInviteAction userId={contact.id} email={contact.email} />}
      </div>

      <section className="card">
        <h2>Gekaufte Stunden</h2>
        {packages.length === 0 ? (
          <div className="empty"><strong>Noch keine Stunden gekauft</strong>Erst wenn Stunden bezahlt sind, kann Arbeit gebucht werden. Legen Sie Stunden an oder warten Sie auf die Anfrage des Kunden.</div>
        ) : (
          <div className="rows">
            {packages.map((p) => (
              <div className="row" key={p.id}>
                <div className="row-main">
                  <div className="row-title">{formatMinutes(p.totalMinutes)} gekauft</div>
                  <div className="row-sub">{packageSubtitle(p, "admin")}</div>
                  <PackageSteps status={p.status} />
                </div>
                <PackageNextStep id={p.id} status={p.status} totalMinutes={p.totalMinutes} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Gebuchte Arbeiten</h2>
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
                <span className={`amount${b.cancelledAt ? " struck" : ""}`}>{formatMinutes(b.durationMinutes)}</span>
                {!b.cancelledAt && <CancelBookingAction id={b.id} label={`${b.description}, ${formatMinutes(b.durationMinutes)}`} />}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
