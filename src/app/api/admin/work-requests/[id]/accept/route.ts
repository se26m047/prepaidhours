import { mutation } from "@/lib/api";
import { acceptWorkRequest } from "@/modules/work-requests/service";

// US-13: Arbeitsanfrage mit Termin annehmen
export const POST = mutation(({ actor, body, params }) => acceptWorkRequest(actor, params.id, body));
