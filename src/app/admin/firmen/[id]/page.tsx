import { notFound } from "next/navigation";
import { pageActor } from "@/modules/auth/session";
import { getCompany } from "@/modules/companies/service";
import { listBookings } from "@/modules/bookings/service";
import { listPackages } from "@/modules/packages/service";
import { AppError } from "@/lib/errors";
import { formatCents, formatDate, formatMinutes } from "@/lib/time";
import { STATUS_LABEL } from "@/modules/packages/labels";
import { ActionButton, BookingForm, ConfirmPackageForm, CreatePackageForm, ReasonForm } from "../../../_components/forms";

export default async function CompanyDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await pageActor("admin");
  const { id } = await params;
  const company = await getCompany(actor, id).catch((err) => {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  });
  const [packages, bookings] = await Promise.all([listPackages(id), listBookings(id)]);
  return (
    <>
      <h1>{company.name}</h1>
      <div className="card">
        <p className="muted">Restguthaben</p>
        <p className="balance">{formatMinutes(company.balanceMinutes)}</p>
      </div>

      <h2>Arbeit buchen</h2>
      <BookingForm companyId={id} />

      <h2>Pakete</h2>
      <ul className="list">
        {packages.map((p) => (
          <li key={p.id}>
            <span>
              <span className="num">{formatMinutes(p.totalMinutes)}</span>{" "}
              <span className={p.status === "paid" ? "pill" : p.status === "rejected" ? "pill off" : "pill warn"}>{STATUS_LABEL[p.status]}</span>{" "}
              {p.hourlyRateCents && <span className="muted">{formatCents(p.hourlyRateCents)}/h</span>}
              {p.status === "paid" && <span className="muted"> · Rest {formatMinutes(p.remainingMinutes)}</span>}
              {p.rejectReason && <span className="muted"> · {p.rejectReason}</span>}
            </span>
            {p.status === "requested" && (
              <>
                <ConfirmPackageForm packageId={p.id} />
                <ReasonForm url={`/api/admin/packages/${p.id}/reject`} label="Ablehnen" />
              </>
            )}
            {p.status === "open" && (
              <ActionButton url={`/api/admin/packages/${p.id}/mark-paid`} label="Als bezahlt markieren" success="Bezahlt." />
            )}
          </li>
        ))}
      </ul>
      <div style={{ marginTop: 12 }}>
        <CreatePackageForm companyId={id} />
      </div>

      <h2>Buchungen</h2>
      <ul className="list">
        {bookings.rows.map((b) => (
          <li key={b.id}>
            <span>
              {formatDate(b.workDate)} · {b.description}
              {b.cancelledAt && <span className="muted"> (storniert: {b.cancelReason})</span>}
            </span>
            <span className="num">{formatMinutes(b.durationMinutes)}</span>
            {!b.cancelledAt && <ReasonForm url={`/api/admin/bookings/${b.id}/cancel`} label="Stornieren" />}
          </li>
        ))}
      </ul>

      <h2>Kontakte</h2>
      <ul className="list">
        {company.contacts.map((c) => (
          <li key={c.id}>
            <span>{c.name} <span className="muted">{c.email}</span></span>
            <ActionButton url={`/api/admin/users/${c.id}/resend-invite`} label="Einladung erneut senden" success="Einladung verschickt." />
          </li>
        ))}
      </ul>
    </>
  );
}
