import { mutation } from "@/lib/api";
import { createWorkRequest } from "@/modules/work-requests/service";

// US-13: Kunde fragt Arbeit an
export const POST = mutation(({ actor, body }) => createWorkRequest(actor, body), 201);
