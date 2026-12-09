import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { listCompanies } from "@/modules/companies/service";
import { formatMinutes } from "@/lib/time";
import { CreateCustomerForm } from "../../_components/forms";

export default async function Companies() {
  const actor = await pageActor("admin");
  const companies = await listCompanies(actor);
  return (
    <>
      <h1>Firmen</h1>
      <ul className="list">
        {companies.map((c) => (
          <li key={c.id}>
            <Link href={`/admin/firmen/${c.id}`}>{c.name}</Link>
            <span className="num">{formatMinutes(c.balanceMinutes)}</span>
          </li>
        ))}
      </ul>
      <h2>Neuen Kunden anlegen</h2>
      <CreateCustomerForm />
    </>
  );
}
