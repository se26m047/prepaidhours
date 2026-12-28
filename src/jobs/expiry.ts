import { sendExpiryNotices } from "@/modules/packages/expiry";

// US-15: einmal am Tag starten (docs/hosting.md), danach beendet sich der Prozess
const sent = await sendExpiryNotices();
console.log(`Hinweise zum Ablauf verschickt: ${sent}`);
process.exit(0);
