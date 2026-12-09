import { RequestPackageAction } from "../../_components/actions";

// US-04: eigene Adresse für den Link aus der Warn-E-Mail
export default function RequestPackage() {
  return (
    <>
      <div className="hello">
        <h1>Stunden nachkaufen</h1>
        <p>Sie bekommen eine Rechnung. Sobald sie bezahlt ist, steigt Ihr Guthaben.</p>
      </div>
      <div className="card"><RequestPackageAction asTile={false} /></div>
    </>
  );
}
