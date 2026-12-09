import { mutation } from "@/lib/api";
import { cancelBooking } from "@/modules/bookings/service";

// US-10: Buchung stornieren, mit Grund
export const POST = mutation(({ actor, body, params }) => cancelBooking(actor, params.id, body));
