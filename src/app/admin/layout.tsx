import { pageActor } from "@/modules/auth/session";
import { Header } from "../_components/header";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await pageActor("admin");
  return (
    <>
      <Header links={[{ href: "/admin", label: "Eingang" }, { href: "/admin/firmen", label: "Firmen" }]} />
      <main className="wrap">{children}</main>
    </>
  );
}
