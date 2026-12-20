import { mutation } from "@/lib/api";
import { markAllRead } from "@/modules/notifications/inbox";

// US-14: alle eigenen Mitteilungen als gelesen markieren
export const POST = mutation(({ actor }) => markAllRead(actor));
