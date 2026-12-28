import { mutation } from "@/lib/api";
import { decideExtra } from "@/modules/work-requests/extra";

// US-13: Kunde lehnt zusätzliche Zeit ab
export const POST = mutation(({ actor, params }) => decideExtra(actor, params.id, false));
