import { mutation } from "@/lib/api";
import { resendInvite } from "@/modules/companies/service";

// US-05: neue Einladung, alter Link wird ungültig
export const POST = mutation(({ actor, params }) => resendInvite(actor, params.id));
