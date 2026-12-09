import { mutation } from "@/lib/api";
import { createPackage } from "@/modules/packages/service";

// US-06: Paket anlegen (Status open)
export const POST = mutation(({ actor, body, params }) => createPackage(actor, params.id, body), 201);
