import { mutation } from "@/lib/api";
import { requestPackage } from "@/modules/packages/service";

// US-04: Kunde fragt ein Paket an
export const POST = mutation(({ actor, body }) => requestPackage(actor, body), 201);
