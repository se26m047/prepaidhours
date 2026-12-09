import { mutation } from "@/lib/api";
import { markPaid } from "@/modules/packages/service";

export const POST = mutation(({ actor, params }) => markPaid(actor, params.id));
