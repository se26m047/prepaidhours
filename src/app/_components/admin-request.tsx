import Link from "next/link";
import type { Thread } from "@/modules/work-requests/extra";
import { AcceptWorkRequestAction, BookWorkAction, DeclineWorkRequestAction, ProposeExtraAction } from "./actions";
import { WorkRequestCard } from "./blocks";

type Req = { id: string; companyId: string; companyName: string; description: string; status: "open" | "accepted" | "done" | "declined"; wantedDate: string; plannedDate: string | null; estimatedMinutes: number; balanceMinutes: number } & Thread;

/** US-13 für den Admin: annehmen, Arbeit machen, echte Zeit buchen. Reicht die freigegebene Zeit nicht: zuerst fragen. */
export function AdminRequest({ r, linkCompany }: { r: Req; linkCompany?: boolean }) {
  const waiting = r.extras.some((e) => e.status === "proposed");
  return (
    <WorkRequestCard
      r={r}
      title={linkCompany ? <Link href={`/admin/firmen/${r.companyId}`}>{r.companyName}</Link> : undefined}
      foot={<>
        <span className="foot-label">{r.status === "open" ? "Neue Anfrage" : waiting ? "Der Kunde entscheidet über mehr Zeit" : "Angenommen, noch zu erledigen"}</span>
        <div className="foot-actions">
          {r.bookedMinutes === 0 && <DeclineWorkRequestAction id={r.id} description={r.description} />}
          {r.status === "accepted" && !waiting && <ProposeExtraAction id={r.id} description={r.description} />}
          {r.status === "open"
            ? <AcceptWorkRequestAction id={r.id} description={r.description} wantedDate={r.wantedDate} />
            : <BookWorkAction as="small" label="Zeit buchen" key={r.approvedMinutes - r.bookedMinutes} companyId={r.companyId} balanceMinutes={r.balanceMinutes} request={r} />}
        </div>
      </>}
    />
  );
}
