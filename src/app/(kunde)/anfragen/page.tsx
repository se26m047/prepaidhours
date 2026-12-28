import { pageActor } from "@/modules/auth/session";
import { getMyCompany } from "@/modules/companies/service";
import { listClosedWorkRequests, listMyWorkRequests } from "@/modules/work-requests/service";
import { DecideExtraAction, WorkRequestAction } from "../../_components/actions";
import { Band, ClosedRequests, WorkRequestCard, WorkSteps } from "../../_components/blocks";

// US-13: eigene Arbeitsanfragen mit Stand, darunter die abgeschlossenen
export default async function MyRequests() {
  const actor = await pageActor("customer");
  const [company, mine, closed] = await Promise.all([getMyCompany(actor), listMyWorkRequests(actor), listClosedWorkRequests(actor)]);
  const active = mine.filter((r) => r.status !== "declined");
  return (
    <>
      <Band title="Anfragen" sub="Was Sie beauftragt haben und wie weit es ist." />
      <section className="card lift">
        {active.length === 0 && <div className="empty"><strong>Nichts offen</strong>Beschreiben Sie, was gemacht werden soll. Abgebucht wird erst, wenn die Arbeit erledigt ist.</div>}
        <div className="card-foot plain"><WorkRequestAction as="button" balanceMinutes={company.balanceMinutes} /></div>
      </section>
      {active.map((r) => <WorkRequestCard key={r.id} r={r} foot={<WorkSteps status={r.status} />} decide={(e) => <DecideExtraAction id={e.id} minutes={e.minutes} reason={e.reason} />} />)}
      {closed.length > 0 && <><h2 className="section-title">Abgeschlossen</h2><ClosedRequests items={closed.filter((r) => !active.some((a) => a.id === r.id))} /></>}
    </>
  );
}
