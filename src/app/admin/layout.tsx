import { pageActor } from "@/modules/auth/session";
import { Header } from "../_components/header";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await pageActor("admin");
  return (
    <>
      <Header links={[{ href: "/admin", label: "Heute" }, { href: "/admin/firmen", label: "Kunden" }]} who="Admin" />
      <main className="page">{children}</main>
    </>
  );
}
