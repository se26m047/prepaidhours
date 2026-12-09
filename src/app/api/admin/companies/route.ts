import { mutation } from "@/lib/api";
import { createCustomer } from "@/modules/companies/service";

// US-05: Firma und Kunden anlegen, Einladung verschicken
export const POST = mutation(({ actor, body }) => createCustomer(actor, body), 201);
