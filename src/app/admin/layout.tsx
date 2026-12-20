import { pageActor } from "@/modules/auth/session";
import { countUnread } from "@/modules/notifications/inbox";
import { Header } from "../_components/header";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const unread = await countUnread(await pageActor("admin"));
  return (
    <>
      <Header links={[{ href: "/admin", label: "Heute", icon: "inbox" }, { href: "/admin/anfragen", label: "Anfragen", icon: "wrench" }, { href: "/admin/firmen", label: "Kunden", icon: "users" }]} who="Admin" account="/admin/konto" inbox="/admin/mitteilungen" unread={unread} />
      <main className="page">{children}</main>
    </>
  );
}
