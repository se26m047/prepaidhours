import { mutation } from "@/lib/api";
import { confirmPackage } from "@/modules/packages/service";

export const POST = mutation(({ actor, body, params }) => confirmPackage(actor, params.id, body));
