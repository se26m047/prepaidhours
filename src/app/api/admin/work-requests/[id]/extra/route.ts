import { mutation } from "@/lib/api";
import { proposeExtra } from "@/modules/work-requests/extra";

// US-13: Admin fragt zusätzliche Zeit für eine Arbeit an
export const POST = mutation(({ actor, body, params }) => proposeExtra(actor, params.id, body), 201);
