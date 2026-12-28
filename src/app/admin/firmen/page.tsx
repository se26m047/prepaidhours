import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { listCompanies } from "@/modules/companies/service";
import { LOW_BALANCE_MINUTES } from "@/modules/bookings/service";
import { formatMinutes } from "@/lib/time";
import { NewCustomerAction } from "../../_components/actions";
import { Band } from "../../_components/blocks";
import { ChevronIcon } from "../../_components/icons";

export default async function Companies() {
  const actor = await pageActor("admin");
  const companies = await listCompanies(actor);
  return (
    <>
      <Band title="Kunden" sub="Tippen Sie auf einen Kunden, um Arbeit zu buchen oder Stunden zu verwalten." />

      <section className="card lift">
        {companies.length === 0 ? (
          <div className="empty"><strong>Noch keine Kunden</strong>Legen Sie den ersten Kunden an. Er bekommt eine E-Mail, um sein Passwort zu setzen.</div>
        ) : (
          <div className="rows">
            {companies.map((c) => {
              const level = c.balanceMinutes <= 0 ? " bad" : c.balanceMinutes < LOW_BALANCE_MINUTES ? " low" : "";
              return (
                <Link className="row link" href={`/admin/firmen/${c.id}`} key={c.id}>
                  <span className="avatar" aria-hidden>{c.name.slice(0, 1)}</span>
                  <div className="row-main">
                    <div className="row-title">{c.name}</div>
                    {c.inviteFailed && <div className="row-sub warn">Einladung nicht verschickt</div>}
                    <div className="row-sub">{level === " bad" ? "kein Guthaben" : level === " low" ? "Guthaben knapp" : "Restguthaben"}</div>
                  </div>
                  <span className={`amount${level}`}>{formatMinutes(c.balanceMinutes)}</span>
                  <span className="chev"><ChevronIcon /></span>
                </Link>
              );
            })}
          </div>
        )}
        <div className="card-foot"><NewCustomerAction as="link" /></div>
      </section>
    </>
  );
}
