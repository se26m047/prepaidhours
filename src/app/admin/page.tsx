import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { listLowBalance } from "@/modules/companies/service";
import { listByStatus } from "@/modules/packages/service";
import { listOpenWorkRequests } from "@/modules/work-requests/service";
import { formatCents, formatDate, formatMinutes } from "@/lib/time";
import { BookWorkAction, DeclineWorkRequestAction, PackageNextStep } from "../_components/actions";
import { Band, Hours, Strip, WorkRequestCard } from "../_components/blocks";
import { BoxIcon, ChevronIcon } from "../_components/icons";

const invoice = (p: { hourlyRateCents: number | null; totalMinutes: number }) => ((p.hourlyRateCents ?? 0) * p.totalMinutes) / 60;

// Admin-Start: alles, was heute eine Entscheidung braucht, mit dem nächsten Schritt direkt in der Karte
export default async function Today() {
  const actor = await pageActor("admin");
  const [jobs, requests, unpaid, low] = await Promise.all([
    listOpenWorkRequests(actor),
    listByStatus(actor, "requested"),
    listByStatus(actor, "open"),
    listLowBalance(actor),
  ]);
  const todo = jobs.length + requests.length + unpaid.length;
  const work = [
    ...requests.map((p) => ({ ...p, sub: `möchte Stunden kaufen · angefragt am ${formatDate(p.requestedAt)}` })),
    ...unpaid.map((p) => ({ ...p, sub: `Rechnung über ${formatCents(invoice(p))} offen` })),
  ];
  return (
    <>
      <Band title="Heute" sub={todo === 0 ? "Nichts zu erledigen. Alle Anfragen und Rechnungen sind bearbeitet." : `${todo} ${todo === 1 ? "Sache wartet" : "Sachen warten"} auf Ihre Entscheidung.`} />

      <Strip lift items={[
        { label: "Arbeit angefragt", value: String(jobs.length), note: jobs.length ? "erledigen und buchen" : "keine", tone: jobs.length ? "warn" : "ok" },
        { label: "Stunden angefragt", value: String(requests.length), note: requests.length ? "annehmen oder ablehnen" : "keine", tone: requests.length ? "warn" : "ok" },
        { label: "Rechnungen offen", value: String(unpaid.length), note: unpaid.length ? formatCents(unpaid.reduce((s, p) => s + invoice(p), 0)) : "alles bezahlt", tone: unpaid.length ? "warn" : "ok" },
        { label: "Wenig Guthaben", value: String(low.length), note: low.length ? "unter 2 Stunden" : "alle versorgt", tone: low.length ? "warn" : "ok" },
      ]} />

      <h2 className="section-title">Zu erledigen</h2>
      {jobs.map((r) => (
        <WorkRequestCard
          key={r.id}
          r={{ ...r, status: "open", declineReason: null }}
          title={<Link href={`/admin/firmen/${r.companyId}`}>{r.companyName}</Link>}
          foot={<>
            <span className="foot-label">Arbeitsanfrage</span>
            <div className="foot-actions">
              <DeclineWorkRequestAction id={r.id} description={r.description} />
              <BookWorkAction as="small" label="Erledigt, buchen" companyId={r.companyId} balanceMinutes={r.balanceMinutes} request={r} />
            </div>
          </>}
        />
      ))}

      {jobs.length === 0 && work.length === 0 ? (
        <section className="card"><div className="empty"><strong>Alles erledigt</strong>Wenn ein Kunde Arbeit anfragt oder Stunden nachkauft, erscheint das hier, mit dem nächsten Schritt direkt in der Karte.</div></section>
      ) : work.map((p) => (
        <article className={`pcard ${p.status}`} key={p.id}>
          <div className="pcard-body">
            <div className="pcard-top">
              <h3><Link href={`/admin/firmen/${p.companyId}`}>{p.companyName}</Link></h3>
              <span className="icon-circle"><BoxIcon /></span>
            </div>
            <Hours minutes={p.totalMinutes} tone="muted" />
            <p className="pcard-sub">{p.sub}</p>
          </div>
          <div className="pcard-foot">
            <span className="foot-label">{p.status === "requested" ? "Neue Anfrage" : "Wartet auf Zahlung"}</span>
            <PackageNextStep id={p.id} status={p.status} totalMinutes={p.totalMinutes} />
          </div>
        </article>
      ))}

      {low.length > 0 && (
        <>
          <h2 className="section-title">Wenig Guthaben</h2>
          <section className="card">
            <div className="rows">
              {low.map((c) => (
                <Link className="row link" href={`/admin/firmen/${c.id}`} key={c.id}>
                  <span className="avatar" aria-hidden>{c.name.slice(0, 1)}</span>
                  <div className="row-main">
                    <div className="row-title">{c.name}</div>
                    <div className="row-sub">{c.balanceMinutes <= 0 ? "Guthaben aufgebraucht" : "unter 2 Stunden"}</div>
                  </div>
                  <span className={`amount${c.balanceMinutes <= 0 ? " bad" : " low"}`}>{formatMinutes(c.balanceMinutes)}</span>
                  <span className="chev"><ChevronIcon /></span>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
