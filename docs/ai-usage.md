# AI-Einsatz

Wir haben Claude (Anthropic) in allen Phasen verwendet. Die Gesamtbewertung steht in [evaluation.md](evaluation.md). Beim Abgleich mit den Sitzungsprotokollen in Phase 5 haben wir einige Stellen in diesem Dokument richtiggestellt, vor allem, wer etwas entschieden oder geprüft hat.

# Phase 1: Anforderungen

## 1. User Stories erstellen

Wir haben Claude die Aufgabenstellung und unsere Idee gegeben und gefragt, ob es daraus User Stories und Anforderungen machen kann.

Prompt:
> Hier ist die Aufgabe für Phase 1. Unsere Idee: Kunden kaufen Stundenpakete im Voraus, wir buchen die Arbeit davon ab und die Kunden sehen ihr Restguthaben. Erstelle User Stories mit Akzeptanzkriterien, funktionale und nichtfunktionale Anforderungen und einen MVP-Vorschlag.

Was gut war:
- Wir hatten sehr schnell eine Struktur, mit der wir weiterarbeiten konnten.
- Das Format der User Stories hat gepasst.

Was wir ändern mussten:
- Einige Akzeptanzkriterien waren zu ungenau, zum Beispiel „das Guthaben wird richtig angezeigt". Das kann man nicht testen. Wir haben das durch konkrete Zahlen ersetzt.
- „Das System soll schnell sein" war als Anforderung nutzlos. Jetzt steht da unter 2 Sekunden bei 1000 Buchungen.
- Online-Zahlung war als Must drin. Das ist für ein Semester zu viel, deshalb haben wir es rausgenommen.
- Es waren mehr Stories als nötig. Wir haben auf 11 gekürzt.

## 2. Anforderungen prüfen

Danach haben wir Claude die Anforderungen nochmal gegeben und nach Fehlern suchen lassen.

Prompt:
> Prüfe diese Anforderungen auf Widersprüche, Lücken und Sachen, die man nicht testen kann. Sag bei jedem Problem, welche Anforderung es betrifft und wie man es lösen könnte.

Was gefunden wurde und was wir gemacht haben:
- Es war nicht klar, was passiert, wenn eine Buchung größer ist als der Rest im ältesten Paket. Das stimmt, wir haben festgelegt, dass auf zwei Pakete aufgeteilt wird.
- Wenn man das Überbuchen nur im Frontend verhindert, kann es bei zwei gleichzeitigen Buchungen trotzdem passieren. Das war der wichtigste Hinweis, daran hatten wir nicht gedacht.
- Es war unklar, ob angefragte Pakete schon zum Guthaben zählen. Jetzt steht drin, dass sie das nicht tun.
- Claude hat vorgeschlagen, dass man bei zu wenig Guthaben einen Teil buchen kann. Das haben wir abgelehnt, weil dann genau das passiert, was wir verhindern wollen.
- Claude hat vorgeschlagen, dass Pakete nach 12 Monaten verfallen. Das ist eher eine rechtliche Frage, das haben wir als offen markiert.

## Fazit Phase 1

Die AI war gut darin, schnell einen Entwurf zu machen und Lücken zu finden. Aber was das Produkt genau können soll, mussten wir selbst entscheiden. Zwei Vorschläge hätten unser eigentliches Ziel kaputtgemacht, wenn wir sie einfach übernommen hätten.

# Phase 2: Architektur und Design

In Phase 2 haben wir Claude Code (Claude Opus 5.5) direkt im Repository verwendet. Es hatte also `requirements.md` und `mvp.md` als Grundlage. Wir haben AI für drei Sachen eingesetzt: Technologien abfragen, Architektur entwerfen und die Architektur von einer zweiten, unabhängigen AI prüfen lassen.

## 1. Technologie und Hosting festlegen

Claude hat zuerst nicht losgeschrieben, sondern zwei Fragen gestellt: welcher Stack (Next.js, Django, Spring Boot) und welches Hosting (Hetzner, Render, FH-Infrastruktur). Begründung: Laut Kurs muss das Team die Technik verstehen und verteidigen können, also soll das Team entscheiden.

Wir haben **Next.js + PostgreSQL** und **Hetzner** gewählt. Beides war auch die Empfehlung der AI.

## 2. Architektur, Datenmodell, API und ADRs entwerfen

Grundlage waren die Aufgabenstellung und unsere Anforderungen aus Phase 1. Daraus hat die AI diesen Arbeitsauftrag abgeleitet:
> Phase 2 ist jetzt dran. Erstelle docs/architecture.md (zwei Varianten vergleichen, Technologieauswahl begründen, C4-Diagramm, Datenmodell, API-Design), docs/hosting.md (mindestens zwei Hosting-Optionen mit Kosten) und mindestens zwei ADRs, passend zu unseren Anforderungen.

Was Claude gemacht hat:
- Zwei Varianten verglichen (modularer Monolith vs. SPA + eigene API) und Microservices mit Begründung ausgeschlossen.
- Den Überbuchungsschutz (NFA-01) als wichtigste Architekturentscheidung erkannt und drei Lösungen verglichen (Guthaben berechnen + Sperre, Rest pro Paket speichern + Sperre + `CHECK`, `SERIALIZABLE`), siehe ADR-002.
- Für die Hosting-Preise eine Websuche gemacht. Dabei waren die Quellen nicht einig: Manche nennen noch den alten Servertyp CX22 und Preise von vor der Hetzner-Preiserhöhung im Juni 2026, andere schon CX23 mit ca. 5,49 €. In Phase 5 haben wir die Preise mit den Seiten der Anbieter verglichen und in `hosting.md` korrigiert.

## 3. Architektur von einer zweiten AI prüfen lassen

Den Entwurf hat eine zweite Claude-Instanz geprüft. Den Auftrag dafür hat die erste Instanz formuliert. Sie hat den Gedankengang des Entwurfs nicht gekannt, sondern nur die fertigen Dokumente gelesen. So sollte sie nicht einfach bestätigen, was die erste Instanz geschrieben hat.

Prompt (gekürzt, aus dem Englischen übersetzt):
> Du bist ein kritischer Software-Architekt. Lies requirements.md und mvp.md (die Quelle der Wahrheit), dann architecture.md, hosting.md und die ADRs. Finde echte Schwächen, Risiken, Widersprüche zu den Anforderungen, Over-Engineering und unbegründete Entscheidungen. Prüfe besonders, ob Datenmodell und Buchungsablauf US-07, US-08 und NFA-01 wirklich erfüllen, ob die API zum Datenmodell passt und wo es Sicherheitslücken gibt. Höchstens 8 Befunde, je mit Begründung, Vorschlag und Schweregrad.

Ergebnis: 8 Befunde. Das Review fand die Grundarchitektur passend, vor allem die Rückverfolgbarkeit auf die Anforderungs-IDs und den zweifachen Überbuchungsschutz. Die Lücken lagen bei Abläufen, die im Entwurf fehlten.

## 4. Entscheidungen zu den Befunden

Die Tabelle zeigt zu jedem Befund die Empfehlung der AI und die Entscheidung. Zweimal haben wir anders entschieden, als die AI empfohlen hat.

| # | Befund (Schwere) | Empfehlung der AI | Entscheidung | Begründung |
|---|---|---|---|---|
| 1 | Kunde kann sich aussperren: kein „Einladung erneut senden", kein „Passwort vergessen" (hoch) | Erneut senden ins MVP, „Passwort vergessen" später als Could | **Beides ins MVP**, US-12 als Must (**gegen** die Empfehlung) | Unsere Kunden sind technisch nicht fit (siehe Zielgruppe im README). Wenn der Zugang nur über einen Anruf beim Dienstleister wiederherstellbar ist, scheitert der Grundablauf an einer verlorenen E-Mail. |
| 2 | Statuswechsel nicht atomar: zweimal „bezahlt" setzt das Restguthaben zurück, zweimal stornieren gibt doppelt zurück (hoch) | Bedingte Updates, eine Sperrreihenfolge, Tests mit Doppelklick | **Angenommen** | Das ist dieselbe Art Fehler wie das Überbuchen aus Phase 1, nur an einer anderen Stelle. |
| 3 | Zwei Wege in jede Funktion (Seiten und REST-API), Berechtigung in der Middleware (mittel bis hoch) | Nur einen Weg, Berechtigung in die Services | **Teilweise angenommen:** Berechtigung in die Services, Seiten nur lesend, Änderungen nur über die REST-API. **Abgelehnt:** der Vorschlag, auf Server Actions umzustellen | Eine ausdrückliche, testbare API ist ein Deliverable von Phase 2 und lässt sich mit Playwright direkt testen. Die Middleware bleibt nur eine Umleitung zum Login. |
| 4 | Sicherheit hört bei Hashing und Cookies auf (mittel) | Rate-Limit, `Origin`-Prüfung, Passwortregeln, Sessions nach Passwortwechsel löschen | **Angenommen** | – |
| 4a | Folge aus 1 und 4: so viel Login-Sicherheit selbst bauen? | – | **Login mit Better Auth statt eigener Sessions** (ADR-004) | Die fehlenden Funktionen sind dort eingebaut und getestet. Sicherheitskritischen Code selbst zu schreiben, ist für unser Projekt das größere Risiko. |
| 5 | Falsche Paketanfragen können nie entfernt werden, Status und Stundensatz nur im Code abgesichert (mittel) | Angefragte Pakete löschen dürfen, FA-04 unverändert lassen, mehr `CHECK`s | **Neuer Status „abgelehnt"** mit Grund, FA-04 geändert, `CHECK`s übernommen (**gegen** die Empfehlung) | Eine Ablehnung bleibt nachvollziehbar, statt spurlos zu verschwinden. Das passt dazu, dass wir auch Buchungen nicht löschen, sondern stornieren. |
| 6 | Warnung bei wenig Guthaben (US-09) ungenau, würde nur einmal im Leben kommen (mittel bis niedrig) | Regel zum Setzen und Zurücksetzen festlegen | **Angenommen** | – |
| 7 | Betrieb: Migrationen beim Start, kein Monitoring, Spam-Gefahr (mittel bis niedrig) | Eigener Migrationsschritt, Uptime-Check, SPF/DKIM, Restore-Test vor der Demo | **Angenommen** | – |
| 8 | Hosting-Vergleich leicht schief: `FOR UPDATE` ginge auch mit Vercel + Neon (niedrig) | Begründung korrigieren | **Angenommen**, `hosting.md` und ADR-003 korrigiert | Die Entscheidung bleibt gleich, aber sie soll auf den richtigen Gründen stehen. |

Was im ersten Entwurf gefehlt hat: Befund 2. Der Überbuchungsschutz war nur für das Buchen gelöst. Gefunden hat die Lücke erst die zweite Instanz. Ein doppelter Klick auf „bezahlt" hätte das Guthaben trotzdem falsch gemacht, und zwar so, dass kein `CHECK` anschlägt.

## Fazit Phase 2

Claude war gut darin, die Anforderungen in technische Entscheidungen zu übersetzen und Alternativen gegenüberzustellen. Den größten Wert hatte aber das zweite, unabhängige Review: Der Entwurf allein hat überzeugend gewirkt und trotzdem Lücken gehabt. Bei zwei Empfehlungen haben wir uns bewusst anders entschieden, weil sie nicht zu unserer Zielgruppe bzw. zu unserem Grundsatz „nichts löschen" gepasst haben.

# Phase 3: Implementierung

Auch in Phase 3 haben wir Claude Code (Claude Opus 5.5) direkt im Repository verwendet. Grundlage waren `docs/architecture.md` und die ADRs. Der Auftrag für die Grundversion war die Aufgabenstellung und ein kurzer Satz. Die AI hat die Arbeit selbst in Schritte aufgeteilt (Setup, Datenbank, Buchen, Pakete, Login, API, Seiten) und die Commits am Ende nach diesen Themen getrennt. Mit unserem Feedback Schritt für Schritt entstanden ist danach die Überarbeitung der Oberfläche.

## 1. Neue Funktion generieren: Buchen mit Aufteilung auf Pakete

Vorgabe aus der Architektur, nach der die AI gearbeitet hat (kein eigener Prompt von uns):
> Implementiere US-07 und US-08 nach ADR-002. Trenne die Regel „ältestes Paket zuerst, aufteilen, sonst ganz ablehnen“ als reine Funktion ohne Datenbank ab, damit wir sie einzeln testen können. Der Service sperrt die bezahlten Pakete mit FOR UPDATE und schreibt Buchung, Restminuten und Zuordnung in einer Transaktion.

Ergebnis: `src/modules/bookings/allocate.ts` (reine Funktion, 5 Unit-Tests) und `createBooking` in `src/modules/bookings/service.ts`. Die eigene Datei `allocate.ts` war schon in der Projektstruktur in `docs/architecture.md` geplant. So bleibt die Regel lesbar und ohne Datenbank testbar.

## 2. Fehler analysieren und beheben

**Typfehler beim Passwort-Hashing.** Der erste Entwurf hat `Algorithm.Argon2id` aus `@node-rs/argon2` verwendet. `tsc` meldete:

> TS2748: Cannot access ambient const enums when 'isolatedModules' is enabled.

Ursache: Die Bibliothek exportiert den Algorithmus als `const enum`, und Next.js kompiliert jede Datei einzeln (`isolatedModules`). So einen Enum kann man dann nicht als Wert verwenden. Die Lösung ist der Zahlenwert (2) direkt. Weil eine nackte Zahl leicht falsch sein kann, liegt das Hashing jetzt in einer eigenen Datei `src/modules/auth/password.ts`, und ein Test prüft, dass der Hash wirklich mit `$argon2id$` beginnt.

**Fehlermeldungen im Probelauf.** Beim Durchspielen des MVP-Ablaufs über die echte API kamen zwei Meldungen mit Rohwerten zurück: „Übrig sind nur noch 0 Minuten“ und „das Paket ist im Status paid“. US-08 verlangt eine verständliche Meldung, wie viel noch übrig ist. Jetzt steht dort „0:00 h“ und „schon bezahlt“.

**Guthaben 0:00 h in den Firmenlisten.** Beim Testen auf dem iPad zeigte eine Firma trotz bezahlter Stunden ein Guthaben von 0:00 h. Kurz danach fiel derselbe Fehler unabhängig davon auch der AI auf ihren Screenshots auf. Die Tests waren grün, weil sie das Guthaben nur über `balanceOf()` prüften, nicht über die Listen. Ursache: Die AI hat das Guthaben als Unterabfrage mit Drizzle-Spalten geschrieben. Bei einer Abfrage über nur eine Tabelle lässt Drizzle die Tabellennamen weg, so wurde daraus `"company_id" = "id"`, und PostgreSQL verglich zwei Spalten derselben Paketzeile. Jetzt nennt die Unterabfrage ihre Tabellen ausdrücklich, und ein neuer Test prüft das Guthaben mit zwei Firmen in allen vier Abfragen. Mit der alten Abfrage schlägt dieser Test fehl.

## 3. Refactoring

- **Passwort-Hashing an einer Stelle:** Better Auth und das Seed-Skript haben das Hashing zuerst jeweils selbst aufgerufen. Jetzt verwenden beide `hashPassword()` aus `password.ts`. Damit kann der Algorithmus nur an einer Stelle falsch sein.
- **Status-Texte:** Die deutschen Bezeichnungen der Paketstatus lagen zuerst bei den Seiten. Als auch der Service sie für Fehlermeldungen brauchte, haben wir sie nach `src/modules/packages/labels.ts` verschoben, damit der Service nicht von der Oberfläche abhängt.

## 4. Wie die AI-Arbeit geprüft wurde

- **Ist der wichtigste Test überhaupt aussagekräftig?** Alle 17 Tests waren beim ersten Lauf grün. Die AI hat daraufhin selbst die Zeilensperre (`.for("update")`) testweise entfernt: Der Test aus NFA-01 schlug fehl, nur 2 statt 5 Buchungen gingen durch. Erst damit war klar, dass der Test den Fehler wirklich findet. Die Sperre ist danach wieder drin.
- **Verhält sich Better Auth so, wie der Entwurf annimmt?** Die Einladung setzt voraus, dass Better Auth beim Passwort-Reset ein Konto anlegt, wenn der Benutzer noch keins hat. Die AI hat das im Quellcode von Better Auth nachgelesen (`resetCredentialPassword`) und im Probelauf bestätigt.
- **Abhängigkeiten:** Alle Pakete sind auf eine feste Version gepinnt. Für E-Mails verwenden wir kein SDK, sondern einen einzigen `fetch`-Aufruf an die Brevo-API. Statt einer UI-Bibliothek gibt es eine CSS-Datei.
- **Bedienung:** Wir selbst haben die App auf dem iPad ausprobiert. Dass die erste Oberfläche nicht verständlich war, ist nur dabei aufgefallen.

## Unterschiede zwischen AI-Vorschlag und finaler Umsetzung

| Stelle | AI-Vorschlag | Final | Warum |
|---|---|---|---|
| Argon2-Algorithmus | `Algorithm.Argon2id` | Zahlenwert in eigener Datei plus Test | Typfehler mit `isolatedModules`, Test sichert den Wert ab |
| Fehlermeldung Überbuchung | Minuten als Zahl | `h:mm` wie im Rest der App | US-08: verständliche Meldung |
| Middleware für Umleitungen | in der Architektur geplant | Umleitung in den Layouts | gleiche Wirkung, weniger Code, siehe `docs/implementation.md` |
| Caddy für HTTPS | Phase-2-Architektur | Cloudflare Tunnel | ADR-005 |
| Guthaben in Firmenlisten | Unterabfrage mit Drizzle-Spalten | Tabellennamen ausdrücklich, eigener Test | ergab immer 0:00 h, siehe oben |
| Bedienung | Formulare direkt auf der Seite | ein nächster Schritt pro Ansicht, Aktionen in einem Panel, Dauer zum Antippen | im Test auf dem iPad war die erste Version ohne Erklärung nicht bedienbar |
| Arbeitsanfrage (US-13) | keine, die Anforderung fehlte | neue Tabelle, Erledigen nur zusammen mit der Buchung | beim Test auf dem iPad fiel auf, dass Kunden keine Arbeit anfordern konnten; die AI hat die Lösung vorgeschlagen, wir haben zugestimmt; Umsetzung, 7 Tests und die Gegenprobe mit einer absichtlich kaputten Bedingung kamen von der AI |

## Fazit Phase 3

Claude Code hat den Code geschrieben. Den Unterschied haben die Prüfungen danach gemacht: der Typfehler, die unverständlichen Meldungen, das falsche Guthaben in den Listen und die Frage, ob der wichtigste Test überhaupt etwas prüft, sind erst beim Prüfen aufgefallen und nicht beim Generieren.

# Phase 4: Qualitätssicherung und Tests

Auch hier haben wir Claude Code (Claude Opus 5.5) im Repository verwendet, diesmal in **drei getrennten Rollen**. Der Grund: Eine AI, die ihren eigenen Code prüft, übersieht leicht dieselben Dinge wie beim Schreiben.

| Rolle | Durfte sehen | Auftrag | Ergebnis |
|---|---|---|---|
| Testfälle ableiten | nur `requirements.md` und `mvp.md` | Was muss eine richtige Umsetzung können? Auch Grenzwerte, Fehlerfälle, Gleichzeitigkeit | 64 Testfälle, 22 offene Fragen |
| Code-Review | Code und Anforderungen, nicht diese Datei | fünf Aspekte systematisch prüfen, mit Beleg und Konfidenz | 18 Befunde, 5 ausgeschlossene Vermutungen |
| Umsetzen | alles | Tests schreiben, Befunde nachprüfen, Fehler beheben | siehe `docs/testing.md` und `docs/review.md` |

## 1. Testfälle generieren

Prompt (gekürzt):
> Leite Testfälle nur aus den Anforderungen ab. Öffne nichts anderes im Repository. Bevorzuge Fälle, die einen echten Fehler finden können, mit konkreten Zahlen und konkretem Ergebnis. Ist das Ergebnis aus den Anforderungen nicht entscheidbar, erfinde nichts, sondern schreibe es als offene Frage auf.

Der letzte Satz war wichtig. Die 22 offenen Fragen zeigen, wo unsere Anforderungen ungenau sind. Ohne ihn hätte die AI die Lücken mit Annahmen gefüllt, und ein Test hätte eine Annahme geprüft.

## 2. Was an den AI-Ergebnissen falsch oder unvollständig war

- **27 grüne Tests, trotzdem Fehler.** Die Tests aus Phase 3 haben Login, API-Routen und Export gar nicht berührt. Die neuen Tests fanden im unveränderten Code sofort fünf Fehler.
- **Das Review hat ein Problem ausgeschlossen, das es gibt** (Login-Limit hinter Cloudflare). Es hatte sich auf eine Annahme gestützt, die es selbst als ungeprüft markiert hatte.
- **Nicht jede Empfehlung passt.** Die AI wollte R-09 (eine seltene fehlende Warnung) und R-15 (unbegrenzt viele Anfragen) nicht beheben. Wir haben in Phase 5 bei beiden anders entschieden: Die Warnung muss verlässlich kommen, und Anfragen sind begrenzt.
- **Auch die Korrekturen wurden geprüft:** Fünf Fehler haben Tests schon vor der Korrektur gezeigt. Die Tests zu weiteren Befunden liefen nachträglich gegen eine Kopie des alten Codes und schlugen dort fehl.

## 3. Wer prüft die Tests?

In Phase 3 hat die AI einmal die Zeilensperre entfernt, um zu sehen, ob der Test es merkt. Das macht jetzt `npm run test:mutation` für sechzehn wichtige Stellen automatisch. Dieses Ergebnis sagt uns mehr als die Testabdeckung: Abdeckung zeigt, dass eine Zeile gelaufen ist, aber nicht, dass ein Fehler darin auffallen würde.

## Fazit Phase 4

Die AI hat in kurzer Zeit viele Tests und Befunde geliefert. Brauchbar wurden sie durch drei Dinge: getrennte Rollen, der Test gegen den alten Code und die Frage, ob ein Befund stimmt *und* ob er für unsere Kunden wichtig ist. Die Bewertung der Befunde kam ebenfalls von der AI, bei R-09 und R-15 haben wir anders entschieden. Drei fachliche Lücken haben wir erst danach beim Ausprobieren gefunden, zum Beispiel dass sich eine Anfrage über 1:30 h ohne Hinweis mit 3:00 h buchen ließ (siehe `docs/requirements.md`, Änderungen in Phase 4).

# Phase 5: Evaluation und letzte Entscheidungen

In Phase 5 haben wir Claude Code mit Claude Opus 5.6 verwendet, für drei Aufgaben:

| Aufgabe | Was die AI gemacht hat | Was von uns kam |
|---|---|---|
| Evaluation | Belege aus Git und den Sitzungen gesammelt, geprüft und formuliert | Einschätzungen, Entscheidungen und Lessons Learned |
| Offene Fragen | Fragen mit mehreren Antworten und ihren Vor- und Nachteilen vorgelegt, andere Software verglichen | jede Entscheidung |
| Umsetzung | Tests und Code nach unseren Entscheidungen | die Regeln, zum Teil gegen den Vorschlag der AI |

## Entscheiden mit Optionen statt mit fertigen Lösungen

In den Phasen davor hat uns gestört, dass die AI Lücken mit Annahmen füllt. In Phase 5 musste sie deshalb zuerst fragen. Ein Beispiel: Was passiert, wenn eine Arbeit länger dauert, als der Kunde geschätzt hat? Zur Auswahl standen eine Zustimmung ab 15 %, ab 50 % oder immer. Wir haben „immer“ gewählt und den Ablauf selbst beschrieben:

> Before extra work it must be approved, you do what you get paid for […] you can book extra on that job like a thread and you add extra hours even if its not on the same day

Daraus ist die Freigabe von zusätzlicher Zeit entstanden (US-13). Alle Entscheidungen aus Phase 5 stehen in `docs/requirements.md`.

## Was wir dabei gelernt haben

Fragen mit echten Alternativen haben besser funktioniert als ein fertiger Vorschlag. Die Regel war klar, bevor Code entstand, und die Tests konnten gegen unsere Entscheidung prüfen statt gegen eine Annahme der AI.
