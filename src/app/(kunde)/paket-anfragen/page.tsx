import { RequestPackageForm } from "../../_components/forms";

// US-04
export default function RequestPackage() {
  return (
    <>
      <h1>Paket anfragen</h1>
      <p className="lede">Wir schicken Ihnen eine Rechnung. Sobald sie bezahlt ist, steigt Ihr Guthaben.</p>
      <RequestPackageForm />
    </>
  );
}
