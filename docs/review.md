# AI-Code-Review

## Vorgehen

Geprüft wurde der Stand `28bd2b8` (Ende Phase 3) von einer **zweiten, unabhängigen Claude-Instanz**. Sie kannte weder den Entstehungsweg noch unsere eigenen Vermutungen, durfte nur lesen und bekam als Maßstab `docs/requirements.md`. Die AI-Dokumentation (`ai-usage.md`) war ausgenommen, damit sie nicht unsere eigene Einschätzung wiederholt.

Auftrag (gekürzt):
> Prüfe jeden der fünf Aspekte ausdrücklich: 1. Bugs und Logikfehler, 2. Fehlerbehandlung und Eingabevalidierung, 3. Sicherheit, 4. Codequalität und Wartbarkeit, 5. unnötige Komplexität und Duplikate. Zu jedem Befund: Datei und Zeile, konkrete Eingabe und falsches Ergebnis, Schweregrad, Vorschlag, und ob du es durch Codelesen bestätigt hast oder nur vermutest. Höchstens 18 Befunde. Nenne auch, was du vermutet und ausgeschlossen hast.

Das Ergebnis haben wir nicht als Nachweis genommen, sondern als Liste von Behauptungen. Jeder Befund wurde am Code nachvollzogen. Wo es ging, gab es **zuerst einen Test, der fehlschlägt**, und erst danach die Korrektur.

## Befunde und Bewertung

Schwere laut Review, Bewertung nach unserer Prüfung.

| # | Aspekt | Befund | Schwere | Bewertung und Ergebnis |
|---|---|---|---|---|
| R-01 | Betrieb | Docker-Image baut ohne Umgebungsvariablen nicht, weil `env.ts` schon beim Build prüft | hoch | **Bestätigt, behoben:** Ohne diese Werte bricht `next build` tatsächlich ab. Das Dockerfile setzt jetzt Platzhalter nur für den Build-Schritt. Geprüft mit `next build`, das Image selbst haben wir noch nicht gebaut |
| R-02 | Logik | In der Oberfläche lassen sich nur zehn feste Dauern buchen, 1:15 h zum Beispiel nicht (US-07) | mittel | **Bestätigt, behoben:** zusätzliches Feld für jede Dauer in 15er-Schritten |
| R-03 | Logik | Wird eine Buchung storniert, bleibt die Arbeitsanfrage „erledigt“ und kann nie richtig gebucht werden | mittel | **Bestätigt, behoben:** Storno öffnet die Anfrage in derselben Transaktion wieder |
| R-04 | Validierung | Ungültige IDs, Seitenzahlen, zu große Stundensätze und Jahr 0 ergeben 500 statt 4xx | mittel | **Bestätigt, behoben:** gemeinsame Regeln in `src/lib/validation.ts` |
| R-05 | Logik | Der Kunde sieht abgelehnte Paketanfragen nicht, obwohl der Admin liest, dass er sie mit Grund sieht | mittel | **Bestätigt, behoben:** 30 Tage auf der Übersicht sichtbar |
| R-06 | Sicherheit | Mail nennt die falsche Gültigkeit des Links; ältere Links gelten nach dem Zurücksetzen weiter | mittel | **Bestätigt, behoben:** Anlass statt „hat Passwort“ entscheidet; nach dem Zurücksetzen werden alle Links gelöscht |
| R-07 | Sicherheit | „Passwort vergessen“ wartet auf den Maildienst, die Antwortzeit verrät, ob es das Konto gibt (US-12) | mittel | **Bestätigt am Code, behoben:** Versand im Hintergrund. Die Zeit selbst haben wir nicht gemessen |
| R-08 | Fehlerbehandlung | Kein Timeout beim Mailversand, eine hängende Mail hält die Buchung auf | mittel | **Bestätigt am Code, behoben:** Abbruch nach 5 Sekunden |
| R-09 | Logik | Wird genau während einer Buchung ein Paket bezahlt, kann eine spätere Warnung unter 2 h ausfallen | mittel | **Nachvollziehbar, bewusst nicht behoben.** Das Guthaben bleibt richtig, betroffen ist nur eine Erinnerung (US-09, Should). Der Vorschlag, zusätzlich die Firma zu sperren, würde die Sperrlogik aus ADR-002 ändern, also die wichtigste Stelle der App. Als bekannte Grenze dokumentiert |
| R-10 | Logik | Der Admin sieht nur die neuesten 50 Buchungen und kann ältere nicht stornieren | mittel | **Bestätigt, behoben:** Blättern wie im Verlauf des Kunden |
| R-11 | Betrieb | Compose-Datei: falscher Datenbank-Host im Container, kein Neustart nach Absturz, Container läuft als root, unnötige Dateien im Image | mittel | **Größtenteils behoben.** Offen: Version von `cloudflared` festlegen und Log-Begrenzung, beides beim ersten echten Deployment |
| R-12 | Fehlerbehandlung | Bei zu vielen Versuchen steht „Passwort ist falsch“ bzw. „Link ist unterwegs“ | niedrig | **Bestätigt, behoben.** Für uns wichtiger als „niedrig“: Ein gesperrter Kunde würde sonst sein richtiges Passwort für falsch halten. Offen: Der Admin erfährt nicht, wenn eine Einladung nicht verschickt werden konnte, er kann sie aber neu senden |
| R-13 | Logik | Nach Mitternacht zeigt der Server (UTC) noch das Datum von gestern | niedrig | **Bestätigt, behoben:** Anzeige immer in Wiener Zeit |
| R-14 | Sicherheit | CSV-Export: Beschreibungen mit `=` führt Excel als Formel aus; Sortierung nicht eindeutig | niedrig | **Bestätigt, behoben** |
| R-15 | Sicherheit | Ein Kunde kann beliebig viele Anfragen schicken und so das Mail-Kontingent verbrauchen | niedrig | **Richtig, nicht behoben.** Kunden sind bekannte Firmen mit eigenem Konto, kein offenes Formular. Eine Obergrenze wäre eine neue fachliche Regel |
| R-16 | Wartbarkeit | `listPackages` und `listBookings` prüfen keine Berechtigung, gegen unsere eigene Regel | niedrig | **Bestätigt, behoben.** Es war kein Datenleck, aber beim nächsten Aufrufer hätte es eines werden können |
| R-17 | Logik | Text „wurde per E-Mail erinnert“ stimmt nicht immer; Anzahl der Arbeiten zählt stornierte mit | niedrig | **Text behoben.** Die Anzahl bleibt: Sie passt zum Verlauf, der stornierte Einträge auch zeigt (FA-10) |
| R-18 | Duplikate | Guthaben-Abfrage, Zeitformat und einige Formulare mehrfach vorhanden | niedrig | **Teilweise behoben:** Guthaben-Abfrage und Zeitformat gibt es nur noch einmal, dort gab es schon einen Fehler. Ähnliche Formulare bleiben getrennt, eine gemeinsame Komponente mit vielen Optionen wäre nicht einfacher |

## Wo das Review falsch lag oder etwas übersehen hat

- **Rate-Limit hinter Cloudflare.** Das Review hat das Umgehen des Login-Limits über einen gefälschten `X-Forwarded-For`-Header *ausgeschlossen*, gestützt auf eine Annahme über Cloudflare, die es selbst als „nicht geprüft“ markiert hat. Unser Test zeigt: Kommt der Header mit nur einem Wert an, zählt die App jeden gefälschten Wert als neuen Besucher, und das Limit greift nie. Jetzt gilt zuerst `cf-connecting-ip`, den Cloudflare selbst setzt.
- **Seitliches Scrollen auf dem Handy** (NFA-04) und der Widerspruch zwischen Testhelfer und Next.js sind beim Lesen nicht aufgefallen. Beides haben erst die End-to-End-Tests gezeigt.
- **Der Schweregrad passt nicht immer.** Das Review bewertet technisch. R-12 trifft Kunden direkt und war „niedrig“, R-09 betrifft nur eine Erinnerungsmail und war „mittel“.
- **„Bestätigt durch Codelesen“ ist kein Test.** Deshalb gibt es zu den behobenen Logikfehlern automatisierte Tests, siehe `docs/testing.md`.

## Fehleranalyse der wichtigsten Befunde

| Befund | Symptom | Ursache | Korrektur | Test |
|---|---|---|---|---|
| R-04 | `/admin/firmen/abc` zeigt einen Serverfehler | Die Eingabe wurde nur nach unseren Regeln geprüft (größer 0), nicht danach, ob die Datenbank sie speichern kann. PostgreSQL lehnte erst bei der Abfrage ab | Prüfung an **einer** Stelle für alle Routen (`lib/api.ts`), gemeinsame Regeln für Text, Datum und Dauer | `api.test.ts`, `review.test.ts`, `format-date.test.ts` |
| R-06 | Mail sagt „48 Stunden“, der Link gilt 1 Stunde | Der Text hing an „hat schon ein Passwort“. Das stimmt nur im Normalfall, nicht wenn ein Eingeladener „Passwort vergessen“ benutzt oder ein aktiver Kunde neu eingeladen wird | Der Anlass entscheidet, nicht der Zustand des Kontos | `auth.test.ts`, `review.test.ts` |
| R-03 | Nach dem Storno fehlt die Anfrage bei Kunde und Admin | US-13 kam nach US-10 dazu. Beim Einbauen wurde nur das Buchen angepasst, nicht das Stornieren | Storno und Wiederöffnen in einer Transaktion | `review.test.ts` |
| R-14 | Excel führt eine Beschreibung als Formel aus | Beim Export wurden nur Anführungszeichen behandelt, also das Format, nicht die Wirkung im Zielprogramm | Apostroph vor `=`, `+`, `-`, `@` | `api.test.ts` |
