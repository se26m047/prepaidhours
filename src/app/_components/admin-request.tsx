import Link from "next/link";
import { AcceptWorkRequestAction, BookWorkAction, DeclineWorkRequestAction } from "./actions";
import { WorkRequestCard } from "./blocks";

type Req = { id: string; companyId: string; companyName: string; description: string; status: "open" | "accepted" | "done" | "declined"; wantedDate: string; plannedDate: string | null; estimatedMinutes: number; balanceMinutes: number };

/** US-13 für den Admin: zuerst annehmen, dann die Arbeit machen, dann die echte Zeit buchen */
export function AdminRequest({ r, linkCompany }: { r: Req; linkCompany?: boolean }) {
  return (
    <WorkRequestCard
      r={r}
      title={linkCompany ? <Link href={`/admin/firmen/${r.companyId}`}>{r.companyName}</Link> : undefined}
      foot={<>
        <span className="foot-label">{r.status === "open" ? "Neue Anfrage" : "Angenommen, noch zu erledigen"}</span>
        <div className="foot-actions">
          <DeclineWorkRequestAction id={r.id} description={r.description} />
          {r.status === "open"
            ? <AcceptWorkRequestAction id={r.id} description={r.description} wantedDate={r.wantedDate} />
            : <BookWorkAction as="small" label="Erledigt, buchen" companyId={r.companyId} balanceMinutes={r.balanceMinutes} request={r} />}
        </div>
      </>}
    />
  );
}
