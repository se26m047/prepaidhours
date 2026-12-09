import { pageActor } from "@/modules/auth/session";
import { Header } from "../_components/header";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await pageActor("admin");
  return (
    <>
      <Header links={[{ href: "/admin", label: "Heute", icon: "inbox" }, { href: "/admin/firmen", label: "Kunden", icon: "users" }]} who="Admin" role="Administrator" />
      <main className="page">{children}</main>
    </>
  );
}
