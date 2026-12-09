import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { listLowBalance } from "@/modules/companies/service";
import { listRequests } from "@/modules/packages/service";
import { formatDate, formatMinutes } from "@/lib/time";
import { ConfirmPackageForm, ReasonForm } from "../_components/forms";

// Admin-Eingang: offene Anfragen aller Firmen und Firmen mit wenig Guthaben
export default async function Inbox() {
  const actor = await pageActor("admin");
  const [requests, low] = await Promise.all([listRequests(actor), listLowBalance(actor)]);
  return (
    <>
      <h1>Eingang</h1>
      <h2>Paketanfragen</h2>
      {requests.length === 0 ? (
        <p className="muted">Keine offenen Anfragen.</p>
      ) : (
        <ul className="list">
          {requests.map((r) => (
            <li key={r.id}>
              <span>
                <Link href={`/admin/firmen/${r.companyId}`}>{r.companyName}</Link>{" "}
                <span className="num">{formatMinutes(r.totalMinutes)}</span>{" "}
                <span className="muted">vom {formatDate(r.requestedAt)}</span>
              </span>
              <ConfirmPackageForm packageId={r.id} />
              <ReasonForm url={`/api/admin/packages/${r.id}/reject`} label="Ablehnen" />
            </li>
          ))}
        </ul>
      )}
      <h2>Wenig Guthaben (unter 2 h)</h2>
      {low.length === 0 ? (
        <p className="muted">Alle Firmen haben genug Guthaben.</p>
      ) : (
        <ul className="list">
          {low.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/firmen/${c.id}`}>{c.name}</Link>
              <span className="num">{formatMinutes(c.balanceMinutes)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
