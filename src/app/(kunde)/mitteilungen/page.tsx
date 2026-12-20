import { pageActor } from "@/modules/auth/session";
import { listMyNotifications } from "@/modules/notifications/inbox";
import { InboxView } from "../../_components/inbox";

export default async function Notifications() {
  const actor = await pageActor("customer");
  return <InboxView items={await listMyNotifications(actor)} />;
}
