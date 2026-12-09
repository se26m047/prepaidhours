import { redirect } from "next/navigation";

// US-04: feste Adresse zum Nachkaufen (z. B. für einen Link in einer E-Mail).
// Öffnet die Übersicht mit dem Panel „Stunden nachkaufen“.
export default function RequestPackage() {
  redirect("/?nachkaufen=1");
}
