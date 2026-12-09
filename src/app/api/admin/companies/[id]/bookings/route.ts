import { mutation } from "@/lib/api";
import { createBooking } from "@/modules/bookings/service";

// US-07, US-08: Arbeit buchen
export const POST = mutation(({ actor, body, params }) => createBooking(actor, params.id, body), 201);
