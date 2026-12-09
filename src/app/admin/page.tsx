import Link from "next/link";
import { pageActor } from "@/modules/auth/session";
import { listLowBalance } from "@/modules/companies/service";
import { listByStatus } from "@/modules/packages/service";
import { formatCents, formatDate, formatMinutes } from "@/lib/time";
import { NewCustomerAction, PackageNextStep } from "../_components/actions";
import { ChevronIcon } from "../_components/icons";

// Admin-Start: alles, was heute eine Entscheidung braucht, mit dem nächsten Schritt direkt daneben
export default async function Today() {
  const actor = await pageActor("admin");
  const [requests, unpaid, low] = await Promise.all([
    listByStatus(actor, "requested"),
    listByStatus(actor, "open"),
    listLowBalance(actor),
  ]);
  const todo = requests.length + unpaid.length;
  return (
    <>
      <div className="hello">
        <h1>Heute</h1>
        <p>{todo === 0 ? "Nichts zu erledigen. Alle Anfragen und Rechnungen sind bearbeitet." : `${todo} ${todo === 1 ? "Sache wartet" : "Sachen warten"} auf Sie.`}</p>
      </div>

      <div className="tiles">
        <NewCustomerAction asTile />
        <Link href="/admin/firmen" className="tile"><span className="icon"><ChevronIcon /></span>Alle Kunden</Link>
      </div>

      <section className="card">
        <h2>Neue Stunden-Anfragen</h2>
        {requests.length === 0 ? (
          <div className="empty"><strong>Keine Anfragen</strong>Wenn ein Kunde Stunden nachkauft, erscheint die Anfrage hier. Sie nehmen sie an und tragen den Stundensatz ein.</div>
        ) : (
          <div className="rows">
            {requests.map((r) => (
              <div className="row" key={r.id}>
                <div className="row-main">
                  <div className="row-title"><Link href={`/admin/firmen/${r.companyId}`}>{r.companyName}</Link> möchte {formatMinutes(r.totalMinutes)} kaufen</div>
                  <div className="row-sub">angefragt am {formatDate(r.requestedAt)}</div>
                </div>
                <PackageNextStep id={r.id} status={r.status} totalMinutes={r.totalMinutes} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Rechnungen offen</h2>
        {unpaid.length === 0 ? (
          <div className="empty"><strong>Keine offenen Rechnungen</strong>Angenommene Anfragen warten hier, bis die Zahlung eingegangen ist. Erst dann zählt das Guthaben.</div>
        ) : (
          <div className="rows">
            {unpaid.map((p) => (
              <div className="row" key={p.id}>
                <div className="row-main">
                  <div className="row-title"><Link href={`/admin/firmen/${p.companyId}`}>{p.companyName}</Link> · {formatMinutes(p.totalMinutes)}</div>
                  <div className="row-sub">Rechnung über {formatCents(((p.hourlyRateCents ?? 0) * p.totalMinutes) / 60)}</div>
                </div>
                <PackageNextStep id={p.id} status={p.status} totalMinutes={p.totalMinutes} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Wenig Guthaben</h2>
        {low.length === 0 ? (
          <div className="empty"><strong>Alles im grünen Bereich</strong>Kunden mit weniger als 2 Stunden erscheinen hier. Sie bekommen automatisch eine Erinnerung per E-Mail.</div>
        ) : (
          <div className="rows">
            {low.map((c) => (
              <Link className="row link" href={`/admin/firmen/${c.id}`} key={c.id}>
                <div className="row-main">
                  <div className="row-title">{c.name}</div>
                  <div className="row-sub">{c.balanceMinutes <= 0 ? "Guthaben aufgebraucht" : "unter 2 Stunden"}</div>
                </div>
                <span className={`amount${c.balanceMinutes <= 0 ? " bad" : " low"}`}>{formatMinutes(c.balanceMinutes)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
