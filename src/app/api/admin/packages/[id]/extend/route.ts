import { mutation } from "@/lib/api";
import { extendPackage } from "@/modules/packages/expiry";

// US-15: Stunden verlängern, mit Grund
export const POST = mutation(({ actor, body, params }) => extendPackage(actor, params.id, body));
