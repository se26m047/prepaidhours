# Tests und Qualität

Dieses Dokument beschreibt, was wir wie testen und warum, was dabei herausgekommen ist und was die Zahlen aussagen. Das AI-Code-Review steht in [review.md](review.md).

## Teststrategie

Das größte Risiko von PrepaidHours ist ein **falsches Guthaben**: Dann wird Arbeit geleistet, die niemand bezahlt hat, oder der Kunde verliert bezahlte Stunden. Das zweitgrößte ist, dass ein **Kunde fremde Daten** sieht. Dort testen wir am gründlichsten, auch mit gleichzeitigen Zugriffen. Texte und Aussehen testen wir kaum.

| Ebene | Was | Womit | Warum auf dieser Ebene |
|---|---|---|---|
| Unit | Aufteilung auf Pakete, Zeit- und Datumsformat, Passwort-Hash | Vitest, ohne Datenbank | reine Regeln, viele Grenzfälle, sofortiges Ergebnis |
| Integration | Services, API-Routen, Login und Berechtigungen zusammen mit der Datenbank | Vitest gegen eine **echte PostgreSQL 16** | Sperren, CHECKs und Trigger sind Teil der Logik. Ein Mock würde genau das nicht prüfen |
| End-to-End | der MVP-Ablauf und die Qualitätsanforderungen im Browser | Playwright gegen den Produktions-Build | zeigt, dass Oberfläche, API und Datenbank zusammen funktionieren |

**Grundsätze**
- Das erwartete Ergebnis kommt aus `requirements.md`, nicht aus dem Code.
- Zu jedem Erfolgsfall gehören Fehlerfall und Grenzwert, zum Beispiel 14, 15 und 16 Minuten.
- Abgelehnt heißt: Der Test prüft die Meldung **und** dass sich in der Datenbank nichts geändert hat.
- Schlägt ein Test fehl, ändern wir den Code, nicht die Erwartung.
- Nicht ersetzt werden Datenbank, Login und Sitzungen. Nur E-Mails werden abgefangen und für abgelaufene Links die Uhr vorgestellt.

## Tests ausführen

```bash
npm test                  # Unit und Integration
npm run test:coverage     # dasselbe mit Testabdeckung (Details in coverage/index.html)
npm run test:mutation     # prüft die Tests selbst, siehe unten
npx playwright install chromium   # einmalig
npm run test:e2e          # Build und End-to-End-Tests
```

Nötig ist nur eine PostgreSQL 16, Standard `localhost:5433` (siehe README), sonst über `TEST_DATABASE_URL` und `E2E_DATABASE_URL`. Die Testdatenbanken legen die Tests selbst an und bauen sie vor jedem Lauf neu auf. Gelöscht werden nur Datenbanken, deren Name auf `_test` oder `_e2e` endet. Jede Testdatei läuft in ihrer eigenen Datenbank, jeder Test beginnt leer, es gibt keine Wiederholungen bei Fehlern. Damit die Tests nicht nur auf einem Rechner funktionieren, gibt es den Ablauf `.github/workflows/tests.yml`, der bei jedem Push alles auf einem frischen Server ausführt.

## Von der Anforderung zum Test

| Anforderung | Erfolgsfall | Fehler- und Grenzfälle | Wo |
|---|---|---|---|
| US-01, FA-01 Login | Anmeldung, Rolle und Firma aus der Sitzung | falsches Passwort, unbekannte E-Mail und Konto ohne Passwort geben dieselbe Antwort; 6. Versuch gesperrt; veränderte Sitzung ungültig | `auth`, E2E |
| US-02, FA-03 Guthaben | 10 h + 5 h − 12 h = 3:00 h | angefragt, offen, abgelehnt zählen nicht; Firma ohne Pakete | `rules`, `companies` |
| US-03 Verlauf | neueste zuerst | Reihenfolge der Eingabe egal; HTML erscheint als Text | `rules`, E2E |
| US-04, FA-04, FA-05 Paket anfragen | Anfrage, Annahme, Bezahlung | 0, −5, 0,1 h, „abc“; ohne Grund ablehnen; verbotene Statuswechsel; Maildienst fällt aus | `api`, E2E |
| US-05 Kunden anlegen | Einladung bis zum ersten Login | Pflichtfelder; dieselbe E-Mail gleichzeitig; Link nach 47:59 h und 48:01 h; alter Link nach neuem | `auth` |
| US-06 Bezahlt | Guthaben steigt | zweimal gleichzeitig „bezahlt“; Stundensatz ändern | `bookings`, `api` |
| US-07, FA-06, FA-07 Buchen | Aufteilung 0:30 h + 0:30 h | 14, 16, 0, −15 Minuten; 30. Februar; unbezahltes älteres Paket | `allocate`, `rules` |
| US-08, FA-08, NFA-01 Nicht überbuchen | 5 von 10 gleichzeitigen Buchungen | 1:15 h bei 1:00 h Guthaben, kein Teilabzug; buchen, stornieren und bezahlen gleichzeitig | `bookings`, `rules`, `api`, E2E |
| US-09, FA-09 Warnung | eine Mail unter 2 h | genau 2:00 h keine; gleichzeitig nur eine | `rules`, `bookings` |
| US-10, FA-10 Storno | Stunden gehen an dieselben Pakete zurück | zweimal gleichzeitig | `bookings` |
| US-11 Export | vollständig über mehrere Seiten | Sonderzeichen, Formeln, fremde Firma | `api` |
| US-12, FA-11 Passwort | nur das neue gilt, alle Geräte abgemeldet | 59 und 61 Minuten; 9 und 10 Zeichen; Link nur einmal benutzbar | `auth` |
| US-13, FA-12 Arbeit anfragen | Anfrage, Buchung mit echter Dauer | zweimal erledigen; fremde Firma; Storno öffnet wieder | `work-requests`, `review`, E2E |
| FA-14 Obergrenze (R-15) | 10 Anfragen pro Stunde | die 11. auch bei gleichzeitigen Anfragen abgelehnt; andere Firma nicht betroffen; nach einer Stunde wieder möglich | `limits` |
| US-13 Zusätzliche Zeit | fragen, zustimmen, an zwei Tagen buchen | 1:45 h bei freigegebenen 1:30 h; Kunde lehnt ab; zwei gleichzeitige Buchungen; fremde Firma; nach dem Erledigen | `extra`, `work-requests`, E2E |
| US-15, FA-15 Ablauf | 24 Monate gültig, Hinweis 90 und 30 Tage vorher | letzter Tag und Tag danach; Job zweimal gleichzeitig; verlängern nach dem Ablauf | `expiry`, E2E |
| US-05 Einladung nicht verschickt | Vermerk verschwindet nach erfolgreichem Versand | Maildienst fällt aus | `invite`, E2E |
| US-14, FA-13 Mitteilungen | beide Seiten sehen, was passiert ist | abgelehnte Aktion erzeugt keine Mitteilung; nur eigene sichtbar | `inbox`, E2E |
| FA-02, NFA-02 Fremde Daten | – | alle Admin-Routen ohne Login und als Kunde; mitgeschickte fremde Firma; fremde Seiten | `api`, E2E |
| NFA-03 Schnell | 1000 Buchungen | – | E2E |
| NFA-04 Handy | alle Seiten bei 360 px | sehr lange Wörter | E2E |

`auth` steht für `tests/integration/auth.test.ts` und so weiter.

## AI bei den Tests

**Testfälle ohne Kenntnis des Codes.** Eine AI, die Code *und* Tests schreibt, baut denselben Denkfehler leicht zweimal ein. Deshalb hat eine zweite Claude-Instanz die Testfälle **nur aus `requirements.md` und `mvp.md`** abgeleitet und durfte den Code nicht öffnen. Ergebnis: 64 Testfälle und 22 offene Fragen. Der Abgleich mit den 27 vorhandenen Tests zeigte große Lücken: Login, Einladung, API-Routen und Export waren gar nicht automatisch getestet.

**Was wir daraus gemacht haben.** Nicht alles wurde übernommen. Fälle, die es schon gab oder die dasselbe prüfen, haben wir weggelassen. Bei den offenen Fragen haben wir nichts geraten. Eine davon (Was wird aus der Arbeitsanfrage, wenn die Buchung storniert wird?) war ein echter Fehler, siehe R-03.

**Fehlerhafte und unvollständige AI-Ergebnisse.**
- *Unvollständige Tests:* Die 27 Tests aus Phase 3 hat die AI zusammen mit dem Code geschrieben, und alle waren grün. Die neuen Tests haben im selben Code sofort fünf Fehler gefunden. Die alten Tests waren nicht falsch, sie haben nur dort geprüft, wo die AI beim Programmieren schon aufgepasst hatte.
- *Falscher Code:* Die AI hat den Text der Passwort-Mail davon abhängig gemacht, ob der Kunde schon ein Passwort hat. Das klingt richtig, stimmt aber in zwei Fällen nicht. Der Test vergleicht deshalb den Text mit der **tatsächlichen Gültigkeit in der Datenbank** und nicht mit der Regel im Code.
- *Falsche Entwarnung:* Das AI-Review hat eine Umgehung des Login-Limits ausgeschlossen, die unser Test nachstellen konnte, siehe [review.md](review.md).

## Ergebnisse

Stand 28.12.2026, lokal auf einem MacBook, mit allen Änderungen aus Phase 5.

| Lauf | Ergebnis |
|---|---|
| Unit und Integration | 139 von 139 bestanden, 16 Dateien (Phase 3: 27 Tests, Ende Phase 4: 110) |
| End-to-End | 14 von 14 bestanden (Ende Phase 4: 8) |
| Eingebaute Fehler gefunden | 16 von 16 (Ende Phase 4: 12) |
| NFA-01 | 10 gleichzeitige Buchungen auf 5 h: genau 5 gehen durch |
| NFA-03 | Übersicht mit 1000 Buchungen, zehnmal geladen: Median 0,6 s, langsamster Aufruf 0,7 s. Auf dem stark ausgelasteten Laptop gab es auch Läufe über 2 s, siehe [evaluation.md](evaluation.md) |
| NFA-04 | alle Seiten bei 360 px Breite ohne seitliches Scrollen |

### Testabdeckung (Unit und Integration)

| Bereich | Zeilen | Zweige |
|---|---|---|
| Gesamt (`src/lib`, `src/modules`, `src/app/api`) | 93 % | 94 % |
| Buchen (`modules/bookings`) | 100 % | 100 % |
| Arbeitsanfragen (`modules/work-requests`) | 100 % | 95 % |
| Login (`modules/auth`) | 95 % | 97 % |
| Pakete (`modules/packages`) | 89 % | 96 % |
| E-Mail und Mitteilungen (`modules/notifications`) | 88 % | 95 % |

**Was die Zahlen bedeuten.** Beim Buchen, wo Fehler Geld kosten, ist jede Zeile abgedeckt. Die Lücken sind bekannt: der echte Versand über Brevo, die Umleitung zum Login und Listen für die Admin-Seiten. Die letzten beiden laufen in den E2E-Tests, die hier nicht mitzählen. 100 % als Ziel haben wir nicht gesetzt, denn dafür würden Tests entstehen, die nur Zeilen ausführen.

### Finden die Tests Fehler?

`npm run test:mutation` baut nacheinander sechzehn Fehler in eine Kopie des Codes ein, zum Beispiel „Sperren beim Buchen entfernt“, „Admin-Prüfung entfernt“ oder „Einladung gilt 47 statt 48 Stunden“. Jedes Mal muss ein Test fehlschlagen. Ergebnis: **16 von 16**.

Beim ersten Lauf blieb ein Fehler unentdeckt: „zweimal stornieren möglich“. Der Test dazu war grün, aber aus dem falschen Grund. In seinem Beispiel hat zufällig ein CHECK in der Datenbank den zweiten Storno verhindert. Bei einem Kunden mit mehreren Buchungen hätte dieser CHECK nicht gegriffen, und die Stunden wären doppelt zurückgekommen. Der Code war richtig, aber niemand hätte gemerkt, wenn er es nicht mehr ist. Der Test hat jetzt ein Beispiel mit mehreren Buchungen. Die Testabdeckung lag an dieser Stelle schon vorher bei 100 %.

## Gefundene Fehler

| Gefunden durch | Fehler | Ursache | Behoben |
|---|---|---|---|
| Testfälle aus den Anforderungen | 500 bei ungültiger ID oder zu großem Stundensatz | Prüfung nur nach Fachregeln, nicht nach dem, was die Datenbank annimmt | ja |
| Testfälle aus den Anforderungen | falsche Gültigkeit in der Passwort-Mail | Text hing am Zustand des Kontos statt am Anlass | ja |
| Testfälle aus den Anforderungen | Formel im CSV-Export | nur das CSV-Format beachtet, nicht Excel | ja |
| eigene Prüfung | Login-Limit umgehbar | IP-Adresse aus einem Header, den der Besucher setzen kann | ja |
| AI-Review | siehe [review.md](review.md), 18 Befunde | | ja, einzelne nur teilweise |
| E2E-Test MVP-Ablauf | Kunden anlegen und Stunden anfragen ging nach der Korrektur zu R-04 gar nicht mehr | **Fehler in unserer eigenen Korrektur:** Next.js übergibt bei Adressen ohne ID keine Parameter. Die Integrationstests waren grün, weil ihr Helfer ein leeres Objekt übergab | ja, auch der Helfer verhält sich jetzt wie Next.js |
| E2E-Test 360 px | Admin-Seite einer Firma scrollt bei langem Firmennamen seitlich | Überschriften durften lange Wörter nicht umbrechen | ja |

Der vorletzte Fall ist für uns der lehrreichste: 110 grüne Tests, und trotzdem war der wichtigste Ablauf kaputt. Die Attrappe im Testhelfer hatte eine falsche Annahme über Next.js. Deshalb testen wir auf drei Ebenen.

Zu R-03, R-04, R-06, R-14, R-16 und den Fehlern aus dieser Tabelle gibt es automatische Tests, die mit dem fehlerhaften Code fehlschlagen. Die Tests zu R-09 und R-15 (`limits.test.ts`) sind zuerst mit dem alten Code fehlgeschlagen. Für R-02, R-05, R-10 und R-17 prüfen vier Browser-Tests (`tests/e2e/review.spec.ts`) das richtige Verhalten.

## Grenzen

- Die Testabdeckung zählt ausgeführte Zeilen, nicht richtiges Verhalten. Der Fehler bei der Passwort-Mail lag in einer Zeile, die jeder Test ausgeführt hätte.
- Der echte Mailversand über Brevo und der Cloudflare Tunnel sind nicht automatisch getestet. Das Docker-Image wird bei jedem Push auf GitHub gebaut und mit Datenbank und Migrationen gestartet.
- Getestet wird mit Chromium. Safari haben wir nur von Hand auf dem iPad benutzt.
