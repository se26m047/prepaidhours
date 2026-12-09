import { pageActor } from "@/modules/auth/session";
import { Header } from "../_components/header";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  await pageActor("customer");
  return (
    <>
      <Header links={[{ href: "/", label: "Übersicht" }, { href: "/verlauf", label: "Verlauf" }, { href: "/paket-anfragen", label: "Paket anfragen" }]} />
      <main className="wrap">{children}</main>
    </>
  );
}
