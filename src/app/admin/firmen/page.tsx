import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { listCompanies } from "@/modules/companies/service";
import { LOW_BALANCE_MINUTES } from "@/modules/bookings/service";
import { formatMinutes } from "@/lib/time";
import { NewCustomerAction } from "../../_components/actions";

export default async function Companies() {
  const actor = await pageActor("admin");
  const companies = await listCompanies(actor);
  return (
    <>
      <div className="hello split">
        <div>
          <h1>Kunden</h1>
          <p>Tippen Sie auf einen Kunden, um Arbeit zu buchen oder Stunden zu verwalten.</p>
        </div>
        <NewCustomerAction />
      </div>

      <section className="card">
        {companies.length === 0 ? (
          <div className="empty"><strong>Noch keine Kunden</strong>Legen Sie den ersten Kunden an. Er bekommt eine E-Mail, um sein Passwort zu setzen.</div>
        ) : (
          <div className="rows">
            {companies.map((c) => {
              const level = c.balanceMinutes <= 0 ? " bad" : c.balanceMinutes < LOW_BALANCE_MINUTES ? " low" : "";
              return (
                <Link className="row link" href={`/admin/firmen/${c.id}`} key={c.id}>
                  <div className="row-main">
                    <div className="row-title">{c.name}</div>
                    <div className="row-sub">Restguthaben</div>
                  </div>
                  <span className={`amount${level}`}>{formatMinutes(c.balanceMinutes)}</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
