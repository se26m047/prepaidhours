import { RequestHoursInline } from "../../_components/actions";
import { Band } from "../../_components/blocks";

// US-04: eigene Adresse für den Link aus der Warn-E-Mail
export default function RequestPackage() {
  return (
    <>
      <Band title="Stunden nachkaufen" sub="Sie bekommen eine Rechnung. Sobald sie bezahlt ist, steigt Ihr Guthaben." />
      <article className="pcard lift">
        <div className="pcard-body">
          <div className="pcard-top"><h2>Wie viele Stunden?</h2></div>
          <RequestHoursInline />
        </div>
      </article>
    </>
  );
}
