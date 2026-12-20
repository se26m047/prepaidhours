import { pageActor } from "@/modules/auth/session";
import { getMyCompany } from "@/modules/companies/service";
import { countUnread } from "@/modules/notifications/inbox";
import { Header } from "../_components/header";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const actor = await pageActor("customer");
  const [company, unread] = await Promise.all([getMyCompany(actor), countUnread(actor)]);
  return (
    <>
      <Header links={[{ href: "/", label: "Übersicht", icon: "home" }, { href: "/anfragen", label: "Anfragen", icon: "wrench" }, { href: "/verlauf", label: "Verlauf", icon: "list" }]} who={company.name} account="/konto" inbox="/mitteilungen" unread={unread} />
      <main className="page">{children}</main>
    </>
  );
}
