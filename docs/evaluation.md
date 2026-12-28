# Evaluation: Projektergebnis und AI-Einsatz

Dieses Dokument bewertet, was aus PrepaidHours geworden ist und was der Einsatz von AI dabei gebracht und gekostet hat. Stand: 28.12.2026. Zahlen aus Git gelten bis Commit `c234a5f`, Testergebnisse für den heutigen Stand.

**Das Wichtigste in vier Sätzen**
- Alle Must-Anforderungen sind umgesetzt, und die zentrale Regel hält: Niemand kann mehr Stunden buchen, als bezahlt sind.
- Produktidee, Umfang, Technologie, Hosting, Abläufe und Bedienung haben wir entschieden. Den Code hat die AI nach diesen Vorgaben geschrieben (Abschnitt 9).
- Technische Fehler haben meist Tests oder eine zweite AI gefunden. Fehlende Regeln und eine unverständliche Bedienung sind erst aufgefallen, als wir die App selbst benutzt haben.
- Am besten war die AI dort, wo sie genaue Vorgaben, feste Regeln und eine unabhängige Prüfung hatte.

## 1. Wie diese Evaluation entstanden ist

| Kennzeichnung | Bedeutung |
|---|---|
| **gemessen** | aus Git, Testläufen oder den Zeitstempeln der AI-Sitzungen berechnet |
| **dokumentiert** | steht in unseren Dokumenten oder im Sitzungsprotokoll |
| **Einschätzung** | Meinung des Teams, nicht gemessen |

Die Fakten hat Claude aus dem Repository und den Protokollen der Sitzungen zu Phase 2 bis 4 zusammengetragen. Getrennte Instanzen haben sie danach gegen die Quellen geprüft und dabei mehrere Angaben korrigiert. Auch der Text wurde mit Claude formuliert. Unsere eigenen Einschätzungen stehen gesammelt in Abschnitt 9.

**Was wir nicht belegen können:** Zu Phase 1 gibt es kein Protokoll, nur unsere Beschreibung in [ai-usage.md](ai-usage.md). Unsere Zeit außerhalb der AI-Sitzungen (lesen, besprechen, ausprobieren) haben wir nicht aufgeschrieben.

## 2. Projektergebnis: geplant und erreicht

Vergleichsmaßstab ist der Stand vom Ende der Phase 1 (Commit `9e70295`).

| Anforderung | Prio | Ergebnis | Nachweis |
|---|---|---|---|
| US-01 Login | Must | erfüllt | `auth.test.ts`, E2E |
| US-02 Guthaben, US-03 Verlauf | Must | erfüllt | `rules.test.ts`, `companies.test.ts` |
| US-04 Paket anfragen, US-05 Kunden anlegen | Must | erfüllt, der echte Mailversand ist nicht getestet | `api.test.ts`, `auth.test.ts` |
| US-06 Paket anlegen und bezahlt markieren | Must | erfüllt, in der Oberfläche mit vier festen Paketgrößen | `bookings.test.ts` |
| US-07 Buchen, US-08 Nicht überbuchen | Must | erfüllt | `allocate.test.ts`, `bookings.test.ts` |
| US-09 Warnung | Should | erfüllt | `rules.test.ts`, `limits.test.ts` |
| US-10 Storno | Should | erfüllt | `bookings.test.ts` |
| US-11 Export | Could | erfüllt | `api.test.ts` |
| NFA-01 Guthaben nie negativ | | erfüllt: 10 gleichzeitige Buchungen auf 5 h, genau 5 gehen durch | `bookings.test.ts` |
| NFA-02 Passwörter, fremde Daten | | erfüllt | `password.test.ts`, `api.test.ts` |
| NFA-03 unter 2 s bei 1000 Buchungen | | erfüllt, auf einem stark ausgelasteten Laptop zeitweise nicht, siehe unten | `quality.spec.ts` |
| NFA-04 ab 360 px | | erfüllt im automatischen Test | `quality.spec.ts` |

Der komplette Ablauf aus [mvp.md](mvp.md) läuft als End-to-End-Test im Browser durch.

**NFA-03 genauer.** Auf dem GitHub-Server lud die Übersicht im Stand von Phase 4 in höchstens 0,08 s. Auf unserem Laptop schwankte der langsamste von zehn Aufrufen je nach Lauf zwischen 0,7 s und 3,9 s, im letzten Lauf am 28.12. waren es 0,7 s. Die Auslastung des Laptops ist eine naheliegende Erklärung, aber nicht bewiesen: Auch die bestandenen Läufe fanden unter hoher Last statt.

**Was dazugekommen ist**

| Neu | Phase | Auslöser |
|---|---|---|
| Passwort vergessen (US-12), Status „abgelehnt“ | 2 | Architektur-Review durch eine zweite AI, Entscheidung von uns |
| Arbeit anfragen (US-13) | 3 | unsere Frage beim Ausprobieren: Wie bekommt der Kunde eigentlich Arbeit für seine Stunden? |
| Annehmen mit Termin, Grund bei längerer Dauer, Mitteilungen (US-14) | nach 4 | Ausprobieren der fertig getesteten App |
| Zusätzliche Zeit nur mit Zustimmung (US-13), Ablauf nach 24 Monaten (US-15), Hinweis bei nicht verschickter Einladung (US-05) | 5 | offene Produktfragen, von uns entschieden |

**Was nicht fertig ist**
- Die App ist nicht auf einem Server veröffentlicht. Hosting und Cloudflare sind geplant und beschrieben, aber nie ausgeführt.
- Das Docker-Image haben wir erst in Phase 5 gebaut, seitdem läuft das bei jedem Push auf GitHub. Die `docker-compose.yml` hatte von Phase 3 bis 20.12. einen Syntaxfehler, den auch das AI-Review nicht gemeldet hat.
- Es wurde noch keine echte E-Mail verschickt.

## 3. Verwendete Tools und Modelle

| Phase | Tool und Modell | Einsatz |
|---|---|---|
| 1 Anforderungen | Claude Opus (Version nicht festgehalten) | Entwurf der User Stories, Prüfung auf Lücken |
| 2 Architektur | Claude Code, Claude Opus 5.5 | Entwurf, Vergleich von Varianten, ADRs; eine zweite Instanz als Prüfer |
| 3 Implementierung | Claude Code, Claude Opus 5.5 | Code, Tests, Fehlersuche, Oberfläche |
| 4 Tests | Claude Code, Claude Opus 5.5 | drei Rollen: Testfälle, Code-Review, Umsetzung |
| 5 Evaluation | Claude Code, Claude Opus 5.6 | Belege sammeln und prüfen, Text formulieren, unsere letzten Produktentscheidungen umsetzen und testen |

Alle prüfenden Instanzen in Phase 2 und 4 waren dasselbe Modell wie der Entwickler. „Unabhängig“ heißt bei uns also: ohne den bisherigen Gesprächsverlauf, aber nicht mit anderem Wissen.

## 4. Wie intensiv haben wir AI genutzt?

**Wie viel wurde selbst programmiert?** Nichts, der Code kommt von Claude. Das passt zu den Belegen: 39 von 41 Commits sind als gemeinsam mit Claude erstellt gekennzeichnet. Die zwei anderen enthalten keinen Programmcode. 97 % der Codezeilen (ohne SQL) stehen wörtlich so in den Protokollen der AI.

| gemessen | Phase 2 | Phase 3 | Phase 4 | danach |
|---|---|---|---|---|
| aktive Sitzungszeit | 1 h 28 min | 2 h 42 min | 1 h 57 min | 1 h 21 min |
| eigene Nachrichten an die AI | 33 | 27 | 3 | 11 |
| Aktionen der AI (Dateien lesen, schreiben, Befehle) | 173 | 310 | 99 | 54 |

*Aktive Sitzungszeit: Summe aller Pausen unter 10 Minuten. Darin steckt auch Wartezeit auf AI und Tests. Es ist keine Arbeitszeit und keine Zeitersparnis. „Danach“ meint den 20.12. nach Abschluss der Phase 4. Prüfende Instanzen sind nicht enthalten.*

In Phase 4 haben wir in den Sitzungen am seltensten eingegriffen. Unser wichtigster Beitrag zur Qualität kam direkt danach: Beim Ausprobieren haben wir die Lücken gefunden, die alle Tests übersehen hatten.

## 5. AI in den einzelnen Phasen

| Phase | Hat gut funktioniert | Hat nicht gut funktioniert |
|---|---|---|
| Anforderungen | schnelle Struktur; Hinweis auf gleichzeitiges Buchen | ungenaue Kriterien, zu viel Umfang. Die Lücken bei US-13 hat auch später keine AI gemeldet |
| Architektur | Varianten vergleichen; zweite Instanz findet Lücken | überzeugender Text trotz Lücken; Preise nur teilweise mit Quelle |
| Implementierung | die Buchungslogik hat bis heute gehalten | die erste Oberfläche war für uns nicht bedienbar; Guthaben zeigte 0:00 h |
| Tests | viele Grenzfälle; Fehler im eigenen Code gefunden | eine Korrektur machte den Hauptablauf kaputt; Tests bestätigten eine unvollständige Anforderung |

## 6. Vier AI-Interaktionen im Detail

**Warum diese vier?** Sie decken Architektur, Implementierung, Tests und Anforderungen ab. Zwei sind gelungen, zwei problematisch. Zu allen gibt es Protokoll und Commit, sie sind also nachvollziehbar. Prompts sind wörtlich zitiert, Kürzungen mit […] markiert. Mit „die AI“ ist immer Claude Code mit Claude Opus 5.5 gemeint.

### 6.1 Eine zweite AI prüft die Architektur (gelungen)

| | |
|---|---|
| **Context** | Der Entwurf aus Phase 2 schützte das Buchen mit einer Sperre. Zu „bezahlt“ stand nur, dass das Restguthaben auf die volle Paketgröße gesetzt wird. |
| **Tool & Model** | Claude Code, Claude Opus 5.5, eigene Instanz ohne den bisherigen Verlauf |
| **Prompt** | *„You are a critical senior software architect reviewing a university semester project's Phase 2 […] documents. Be adversarial but fair; find real weaknesses, risks, contradictions with requirements, over-engineering, and unjustified choices.“* Formuliert hat ihn die erste AI-Instanz. |
| **Result** | 8 Befunde in etwa 1,5 Minuten. Der wichtigste: Ein doppelter Klick auf „bezahlt“ setzt schon verbrauchte Stunden zurück, und keine Regel der Datenbank merkt es. |
| **Evaluation** | Korrekt und wertvoll, derselbe Fehlertyp wie das Überbuchen an anderer Stelle. Nicht vollständig: Dass Kunden keine Arbeit anfragen konnten, fiel nicht auf. |
| **Human Intervention** | Wir haben Befund 2 und 4 angenommen und uns bei 1 und 5 gegen die Empfehlung entschieden: „Passwort vergessen“ kam sofort ins MVP, und Anfragen werden abgelehnt statt gelöscht. Die übrigen Punkte hat die AI nach unseren Regeln entschieden. |
| **Aufwand** | 2 Commits (`2ccb37e`, `570e467`), 318 neue Zeilen Dokumentation |
| **Lessons Learned** | Ein überzeugender Entwurf ist noch kein geprüfter Entwurf. Beim nächsten Mal halten wir bei jeder Entscheidung sofort fest, wer sie warum getroffen hat. |

### 6.2 Buchen ohne Überbuchen, und die Frage, ob der Test etwas taugt (gelungen)

| | |
|---|---|
| **Context** | Kern der App (US-08, NFA-01): Bei 10 gleichzeitigen Buchungen auf 5 h dürfen genau 5 durchgehen. |
| **Tool & Model** | Claude Code, Claude Opus 5.5 |
| **Prompt** | Die Aufgabenstellung der Phase 3 als Bild und ein Satz: *„Do phase 3 cloudflare option 1“*. Die genaue Vorgabe stand in ADR-002. |
| **Result** | `allocate()` verteilt die Minuten auf die Pakete, `createBooking()` sperrt die Pakete, bucht und zieht ab. Alle 17 Tests waren beim ersten Lauf grün. |
| **Evaluation** | Korrekt, beim Abbuchen ist bis heute kein Fehler aufgetaucht. Die AI hat ihrem grünen Test nicht vertraut und die Sperre testweise entfernt: Der Test schlug fehl, nur 2 statt 5 Buchungen gingen durch. |
| **Human Intervention** | Keine am Code. Festgelegt haben wir die Regeln davor: keine Teilbuchung, ältestes Paket zuerst, ganz oder gar nicht. |
| **Aufwand** | Commit `332c2dd`, 427 neue Zeilen. Das Abbuchen musste nie korrigiert werden. In Phase 5 kam eine Sperre auf der Firma dazu, damit auch die Warnung bei wenig Guthaben immer stimmt (R-09) |
| **Lessons Learned** | Eine genaue Architektur ist der bessere Prompt. Ein Test zählt erst, wenn man ihn einmal scheitern gesehen hat. |

### 6.3 Eine Korrektur macht den Hauptablauf kaputt (problematisch)

| | |
|---|---|
| **Context** | Das Code-Review fand, dass ungültige Adressen wie `/admin/firmen/abc` einen Serverfehler auslösen (R-04). |
| **Tool & Model** | Claude Code, Claude Opus 5.5 |
| **Prompt** | Kein eigener Prompt von uns. Arbeitsauftrag war der Vorschlag aus dem Review: *„IDs zentral mit `z.uuid()` prüfen […]“* |
| **Result** | Eine zentrale Prüfung für alle Routen. Danach konnte man keine Kunden mehr anlegen und keine Stunden mehr anfragen. |
| **Evaluation** | Fehlerhaft, obwohl **110 von 110 Tests grün** waren. Next.js übergibt bei Adressen ohne ID keine Parameter. Der Testhelfer, auch von der AI geschrieben, übergab ein leeres Objekt. Code und Test hatten dieselbe falsche Annahme. |
| **Human Intervention** | Keine. Gefunden hat es der erste Lauf des End-to-End-Tests im Browser. |
| **Aufwand** | Commit `ffead97`, 4 neue Zeilen, etwa 4,5 Minuten vom sichtbaren Fehler bis zum Commit. Der Fehler war 33 Minuten in lokalen Commits und wurde nie gepusht. |
| **Lessons Learned** | Eine Korrektur der AI ist neuer, ungeprüfter Code. Schreibt dieselbe AI Code und Testhelfer, steckt ein Denkfehler leicht in beiden. Mindestens ein Test muss die echte App von außen benutzen. |

### 6.4 Aus 1:30 h werden 3:00 h, und niemand sagt etwas (problematisch)

| | |
|---|---|
| **Context** | Phase 4 war fertig: 110 Tests, 8 Browser-Tests und 12 von 12 absichtlich eingebauten Fehlern gefunden. Danach haben wir die App selbst angesehen. |
| **Tool & Model** | Claude Code, Claude Opus 5.5 |
| **Prompt** | *„A client asked for 90 minutes laptop setup and admin booked three hours and it was finished […]“* und später *„But client requests work you accept and then you have to do it and then you reduce their hours once youre done“* |
| **Result** | Vorher tat die App genau, was in der Anforderung stand. Danach: anfragen, annehmen mit Termin, Arbeit machen, echte Dauer buchen. Dauerte es länger als geschätzt, war ein Grund Pflicht, und der Kunde sah ihn. |
| **Evaluation** | Das erste Ergebnis war unvollständig, weil die **Anforderung** unvollständig war. Die Kriterien von US-13 hatte die AI formuliert. Ihr eigener Testfall sah eine Anfrage über 1:30 h und eine Buchung über 2:15 h sogar als richtig an. |
| **Human Intervention** | Wir haben die Lücke gefunden und den richtigen Ablauf beschrieben. Den Pflichtgrund hat die AI vorgeschlagen. In Phase 5 haben wir ihn durch eine strengere Regel ersetzt: Der Kunde muss jeder zusätzlichen Zeit zustimmen, bevor sie gebucht wird. |
| **Aufwand** | Commit `c234a5f`, 750 neue Zeilen ohne automatisch erzeugte Datenbankdatei, etwa 65 Minuten ab der Beschreibung des Ablaufs |
| **Lessons Learned** | Tests prüfen, ob die App die Anforderung erfüllt, nicht ob die Anforderung stimmt. Selbst als Kunde und als Admin durchklicken gehört vor die automatischen Tests, nicht danach. |

## 7. Erfolgreiche und problematische Ergebnisse im Vergleich

| Problem | Wer hat es bemerkt? | Was war grün oder „in Ordnung“? |
|---|---|---|
| doppelt „bezahlt“ | zweite AI | der Entwurf wirkte vollständig |
| Guthaben zeigt 0:00 h trotz bezahlter Stunden | wir auf dem iPad, kurz danach unabhängig die AI auf Screenshots | 19 Tests |
| erste Oberfläche nicht verständlich | nur wir | die AI fand die Seiten in Ordnung |
| Login-Limit umgehbar | zusätzlicher Test der AI | das AI-Review hatte es ausgeschlossen, mit einer selbst als ungeprüft markierten Annahme |
| Hauptablauf nach Korrektur kaputt | Browser-Test | 110 Tests |
| Test für doppelten Storno grün aus falschem Grund | eingebaute Fehler (Mutationstest) | 100 % Testabdeckung an dieser Stelle |
| 1:30 h als 3:00 h gebucht | nur wir | 110 Tests, 8 Browser-Tests, Review und Mutationstest |

**Was die gelungenen Fälle gemeinsam haben:** eine genaue Vorgabe (ADR, Anforderung mit Zahlen) und eine Prüfung aus einer anderen Richtung.

**Was die problematischen gemeinsam haben:** eine knappe oder fehlende Vorgabe, und dieselbe AI hat Ergebnis und Prüfung geliefert.

Das sind sieben ausgewählte Fälle aus einem Projekt, keine Statistik über AI allgemein.

## 8. Produktivität, Qualität und Grenzen

### Zeit
Die Grundversion der App (Datenbank, Logik, API, Seiten, Tests) entstand in etwa 42 Minuten (**gemessen**). Eine Aussage wie „AI hat uns X Stunden gespart“ können wir daraus nicht ableiten: Wir haben nichts Vergleichbares ohne AI gebaut und vorher keine Schätzung gemacht.

### Versteckte Kosten (gemessen)
- **Nacharbeit:** 18 von 39 gemeinsam mit der AI erstellten Commits korrigieren oder überarbeiten frühere AI-Ergebnisse. Etwa 40 % der neuen Zeilen in `src` stecken in solchen Commits. Die Zuordnung ist unsere Auswertung, einige dieser Commits enthalten auch neue Funktionen.
- **Oberfläche:** Rund 60 % der ersten Version wurden noch am selben Tag ersetzt.
- **Lange Gespräche:** In Phase 3 war eine Sitzung so lang geworden, dass sie zusammengefasst werden musste, etwa 11 Minuten mitten im Umbau.
- **Ressourcen:** Die Sitzungen zu Phase 2 bis 4 hätten nach öffentlichen API-Preisen vom 25.12.2026 etwa 100 US-Dollar gekostet. Das ist ein Vergleichswert, keine Rechnung. Rund ein Viertel davon entfällt auf das erneute Laden sehr langer Gespräche.

### Qualität

| Kriterium | Beobachtung |
|---|---|
| Korrektheit | Kernlogik stabil. In Listen, Mails, Export und Oberfläche gab es Fehler trotz grüner Tests |
| Wartbarkeit | klare Trennung in Module. Die Guthaben-Abfrage gab es aber mehrfach, und genau dort entstand der 0:00-h-Fehler. Heute gibt es sie einmal |
| Architektur | ADR-002 wurde wie geplant umgesetzt und in Phase 5 um eine Sperre ergänzt. Abweichungen stehen in [implementation.md](implementation.md) |
| Tests | Unit- und Integrationstests von 27 auf 139 gewachsen. Mehr sagt aus, dass 16 von 16 eingebauten Fehlern gefunden wurden |
| Verständlichkeit | der Code ist lesbar, aber die AI schreibt schneller, als man lesen kann. Deshalb stehen die Gründe an den kritischen Stellen als Kommentar und in den ADRs |

### Risiken und Grenzen
- **Überzeugend, aber ungeprüft.** Texte und Code klingen fertig, auch wenn etwas fehlt. Die Hosting-Preise der AI wirkten zum Beispiel genau. Beim Vergleich mit den Seiten der Anbieter waren mehrere davon falsch oder veraltet.
- **Vermutung als Tatsache.** Langsame Ladezeiten hat die AI sofort mit dem ausgelasteten Laptop erklärt. Später fiel derselbe Test mehrmals durch, und die Ursache ist bis heute nicht bewiesen.
- **Bestätigt sich selbst.** Anforderung, Code, Test und Bewertung kamen oft vom selben Modell.
- **Fehlende Regeln bleiben unsichtbar.** Die AI füllt Lücken plausibel, statt nachzufragen. Besser wurde es, als der Auftrag „offene Frage“ ausdrücklich als Antwort erlaubt hat: So kamen 22 offene Fragen zusammen, eine davon führte zu einem echten Fehler (R-03).

### Unsere eigenen Fehler
- **Unsere Aufträge waren oft sehr kurz.** Im Auftrag für die erste Version stand nichts zur Bedienung, und genau dort war die Nacharbeit am größten.
- **Wir haben spät selbst ausprobiert.** Die wichtigsten fachlichen Lücken kamen erst nach dem Testen ans Licht.

## 9. Mensch und AI

| Hat die AI gut unterstützt | Hier brauchte es uns |
|---|---|
| Entwürfe, Varianten und Struktur | festlegen, was das Produkt können soll |
| Code nach genauer Vorgabe | merken, dass eine Regel fehlt |
| Grenzfälle, Tests, Fehlersuche | beurteilen, ob jemand die App ohne Erklärung bedienen kann |
| Dokumente gegen den Code abgleichen | gegen eine Empfehlung entscheiden und dafür geradestehen |

### Was wir entschieden haben

| Bereich | Unsere Entscheidungen |
|---|---|
| Produkt | Idee der vorausbezahlten Stunden. Keine Teilbuchung bei zu wenig Guthaben, obwohl die AI sie vorgeschlagen hat |
| Umfang | Online-Zahlung aus dem MVP gestrichen, auf 11 User Stories gekürzt, ungenaue Kriterien durch messbare Werte ersetzt |
| Architektur und Datenbank | Next.js mit PostgreSQL. Doppelte Statuswechsel müssen ausgeschlossen sein. Abgelehnte Anfragen bleiben mit Status erhalten, statt gelöscht zu werden (gegen die AI) |
| Sicherheit | „Passwort vergessen“ sofort ins MVP (gegen die AI), Login-Limit und strengere Prüfungen übernommen. Obergrenze für Anfragen (R-15, gegen die AI) |
| Deployment | Hetzner als Server, Cloudflare Tunnel davor |
| UI/UX | Die erste Oberfläche verworfen. Navigation, Informationen und kritische Aktionen klar getrennt, kritische Aktionen nur mit Bestätigung, einheitliche Karten auf farbigem Kopfbereich |
| Abläufe | Kunden fragen Arbeit im Portal an. Der Admin nimmt an, die Arbeit wird gemacht, erst danach sinkt das Guthaben. Der Kunde zahlt nur, was er freigegeben hat: Zusätzliche Zeit braucht vorher seine Zustimmung, auch an einem anderen Tag |
| Laufzeit | Stunden gelten 24 Monate, mit Hinweisen 90 und 30 Tage vorher. Verlängern aus Kulanz ist möglich |
| Verlässlichkeit | Die Warnung bei wenig Guthaben muss immer kommen: R-09 behoben, obwohl die AI es als Grenze stehen lassen wollte |
| Abnahme | Selbst auf dem iPad als Kunde und Admin getestet. Dabei das falsche Guthaben von 0:00 h und die Buchung von 3:00 h statt 1:30 h gefunden |

### Wie wir die AI gesteuert haben

Unsere kurzen Aufträge waren nicht der ganze Kontext. Dauerhafte Vorgaben lagen der AI schon vor (Context Engineering):

- **Feste Arbeitsregeln:** Entwickelt haben wir auf einem eigenen Branch. Nach `main` kam nur, was wir freigegeben haben.
- **Dokumente als Vorgabe:** Anforderungen und ADRs sind der Maßstab für Code und Tests.
- **Unsere Regeln und früheren Entscheidungen:** Danach bewertet die AI Vorschläge, wenn wir nicht einzeln entscheiden.
- **Übergaben zwischen Sitzungen:** Stand, offene Punkte und Regeln sind festgehalten, damit eine neue Sitzung nicht bei null beginnt.

### Unsere Einschätzung (nicht gemessen)

**Am meisten geholfen** hat uns die AI beim Schreiben des Codes: Die Grundversion stand nach etwa 42 Minuten. Auch bei Tests und Fehlersuche, beim Vergleich von Architekturvarianten und beim Aufbau der Dokumente war sie eine große Hilfe.

**Am meisten gestört** hat uns, dass Ergebnisse fertig klangen, es aber nicht waren. Die erste Oberfläche konnten wir kaum bedienen. Fehlende Regeln hat die AI still mit Annahmen gefüllt, statt nachzufragen oder uns mehrere Möglichkeiten zur Auswahl zu geben.

**Zeit ohne AI:** Für denselben Umfang hätten wir geschätzt das ganze Semester gebraucht. Das ist eine Schätzung, kein Messwert.

**Beim nächsten Projekt** würden wir deutlich mehr Arbeit in die Phase vor dem Programmieren stecken: Abläufe als Kunde und als Admin durchspielen, Regeln und Sonderfälle festlegen und die Oberfläche skizzieren. Unser teuerstes Beispiel: Was bei 1:30 h angefragt und 3:00 h gebucht passieren soll, haben wir erst nach allen Tests geklärt. Die Änderung brauchte 750 neue Zeilen.

**Unsere Sicht auf AI:** Wie gut eine AI arbeitet, hängt vor allem davon ab, wie gut man sie führt: klare Vorgaben, der richtige Kontext und eine Umgebung mit festen Regeln und automatischen Prüfungen. Das aufzubauen braucht Zeit, und die nehmen sich viele nicht. Sie setzen die AI in eine Umgebung, die nicht für sie vorbereitet ist, und dort ist sie wie gelähmt. Unser Projekt zeigt beides: Mit einer genauen Architektur als Vorgabe hat die Buchungslogik gehalten, mit einem Satz als Auftrag war die Oberfläche nicht bedienbar. Mit guter Vorbereitung halten wir den Gewinn an Produktivität für sehr groß. Gemessen haben wir ihn nicht.

**Zusammenarbeit:** Wir haben alle Phasen zu dritt bearbeitet, in gemeinsamen Besprechungen am Telefon. Umgesetzt haben wir das Besprochene dabei an einem Gerät. Deshalb laufen fast alle Commits über die Konten eines Teammitglieds, obwohl die Entscheidungen von uns dreien kommen.

## 10. Lessons Learned

Aus den Belegen oben abgeleitet, jeweils mit einem konkreten Schritt für das nächste Projekt:

| Erkenntnis | Beleg | Nächstes Mal |
|---|---|---|
| Grüne Tests beweisen nicht, dass die Anforderung stimmt | 6.4 | jede neue Funktion zuerst selbst als Kunde und Admin durchspielen |
| Was vor dem Programmieren offen bleibt, wird später teuer | 6.4, Abschnitt 9 | mehr Zeit für Abläufe, Regeln und Skizzen einplanen, bevor Code entsteht |
| Genaue Vorgabe schlägt langen Prompt | 6.2, erste Oberfläche | Zielgruppe, wichtigste Aufgabe und ein Beispielbild in den Auftrag schreiben |
| Wer schreibt, soll nicht allein prüfen | 6.1, 6.3 | eigene Prüfinstanz und mindestens ein Test von außen, von Anfang an |
| Ein Test muss einmal scheitern | 6.2, doppelter Storno | absichtlich eingebaute Fehler schon in der Implementierung verwenden |
| Entscheidungen brauchen einen Namen und einen Grund | 6.1 | Entscheidungsliste führen: Vorschlag, wer entschieden hat, warum |
| Lange Gespräche werden teuer und verlieren Details | Abschnitt 8 | pro Phase eine neue Sitzung mit kurzer Übergabe |

**Wann AI sinnvoll ist:** wenn die Vorgabe klar ist und man das Ergebnis unabhängig prüfen kann. Bei uns waren das Buchungslogik, Tests für Grenzfälle und Architekturvarianten.

**Wann nicht, oder nur mit Vorsicht:** wenn noch unklar ist, was richtig wäre, wenn niemand das Ergebnis prüfen kann, oder wenn man selbst dafür geradestehen muss. Bei uns waren das fehlende Regeln, Bedienbarkeit und die Bewertung von Risiken.
