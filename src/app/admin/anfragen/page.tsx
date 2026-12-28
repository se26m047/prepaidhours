import { pageActor } from "@/modules/auth/session";
import { listClosedWorkRequests, listOpenWorkRequests } from "@/modules/work-requests/service";
import { ProposeExtraAction } from "../../_components/actions";
import { AdminRequest } from "../../_components/admin-request";
import { Band, ClosedRequests } from "../../_components/blocks";

// US-13: alle Arbeitsanfragen in der Reihenfolge, in der sie abgearbeitet werden
export default async function Requests() {
  const actor = await pageActor("admin");
  const [active, closed] = await Promise.all([listOpenWorkRequests(actor), listClosedWorkRequests(actor)]);
  const fresh = active.filter((r) => r.status === "open");
  const accepted = active.filter((r) => r.status === "accepted");
  const groups = ([["Neu", fresh], ["Angenommen", accepted]] as const).filter(([, items]) => items.length > 0);
  return (
    <>
      <Band title="Anfragen" sub={`${fresh.length} neu · ${accepted.length} angenommen`} />
      {active.length === 0 && <section className="card lift"><div className="empty"><strong>Keine offenen Anfragen</strong>Sobald ein Kunde Arbeit anfragt, nehmen Sie sie hier mit einem Termin an.</div></section>}
      {groups.map(([title, items], i) => (
        <div key={title} className={`group${i === 0 ? " lift" : ""}`}>
          <h2 className="section-title">{title}</h2>
          {items.map((r) => <AdminRequest key={r.id} r={r} linkCompany />)}
        </div>
      ))}
      {closed.length > 0 && <><h2 className="section-title">Abgeschlossen</h2><ClosedRequests items={closed} showCompany action={(r) => r.status === "done" && !r.extras.some((e) => e.status === "proposed") && <ProposeExtraAction id={r.id} description={r.description} />} /></>}
    </>
  );
}
