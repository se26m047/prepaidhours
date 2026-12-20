import { getActor } from "@/modules/auth/session";
import { countUnread } from "@/modules/notifications/inbox";

// US-14: Zahl an der Glocke, wird regelmäßig abgefragt
export async function GET(req: Request) {
  const actor = await getActor(req.headers);
  if (!actor) return Response.json({ error: { code: "UNAUTHENTICATED", message: "Bitte melde dich an." } }, { status: 401 });
  return Response.json({ unread: await countUnread(actor) });
}
