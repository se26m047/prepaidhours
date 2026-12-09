import { RequestPackageAction } from "../../_components/actions";
import { Band } from "../../_components/blocks";

// US-04: eigene Adresse für den Link aus der Warn-E-Mail
export default function RequestPackage() {
  return (
    <>
      <Band title="Stunden nachkaufen" sub="Sie bekommen eine Rechnung. Sobald sie bezahlt ist, steigt Ihr Guthaben." />
      <div className="card lift"><RequestPackageAction as="button" /></div>
    </>
  );
}
