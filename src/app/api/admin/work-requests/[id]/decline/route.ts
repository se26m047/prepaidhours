import { mutation } from "@/lib/api";
import { declineWorkRequest } from "@/modules/work-requests/service";

// US-13: Admin lehnt eine Arbeitsanfrage mit Grund ab
export const POST = mutation(({ actor, body, params }) => declineWorkRequest(actor, params.id, body));
