import { pageActor } from "@/modules/auth/session";
import { getMyCompany } from "@/modules/companies/service";
import { Header } from "../_components/header";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const actor = await pageActor("customer");
  const company = await getMyCompany(actor);
  return (
    <>
      <Header links={[{ href: "/", label: "Übersicht", icon: "home" }, { href: "/verlauf", label: "Verlauf", icon: "list" }]} who={company.name} account="/konto" />
      <main className="page">{children}</main>
    </>
  );
}
