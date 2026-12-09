import { mutation } from "@/lib/api";
import { rejectPackage } from "@/modules/packages/service";

export const POST = mutation(({ actor, body, params }) => rejectPackage(actor, params.id, body));
