# AI-Einsatz

Wir haben Claude (Anthropic) verwendet. In Phase 1 für die Anforderungen, in Phase 2 für die Architektur.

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

Wir haben **Next.js + PostgreSQL** und **Hetzner** gewählt.

## 2. Architektur, Datenmodell, API und ADRs entwerfen

Prompt (sinngemäß):
> Phase 2 ist jetzt dran. Erstelle docs/architecture.md (zwei Varianten vergleichen, Technologieauswahl begründen, C4-Diagramm, Datenmodell, API-Design), docs/hosting.md (mindestens zwei Hosting-Optionen mit Kosten) und mindestens zwei ADRs, passend zu unseren Anforderungen.

Was Claude gemacht hat:
- Zwei Varianten verglichen (modularer Monolith vs. SPA + eigene API) und Microservices mit Begründung ausgeschlossen.
- Den Überbuchungsschutz (NFA-01) als wichtigste Architekturentscheidung erkannt und drei Lösungen verglichen (Guthaben berechnen + Sperre, Rest pro Paket speichern + Sperre + `CHECK`, `SERIALIZABLE`), siehe ADR-002.
- Für die Hosting-Preise eine Websuche gemacht. Dabei waren die Quellen nicht einig: Manche nennen noch den alten Servertyp CX22 und Preise von vor der Hetzner-Preiserhöhung im Juni 2026, andere schon CX23 mit ca. 5,49 €. Deshalb stehen die Preise in `hosting.md` als „ca." mit dem Hinweis, sie vor der Abgabe zu prüfen.

## 3. Architektur von einer zweiten AI prüfen lassen

Den Entwurf haben wir von einer zweiten Claude-Instanz prüfen lassen. Sie hat den Gedankengang des Entwurfs nicht gekannt, sondern nur die fertigen Dokumente gelesen. So sollte sie nicht einfach bestätigen, was die erste Instanz geschrieben hat.

Prompt (gekürzt):
> Du bist ein kritischer Software-Architekt. Lies requirements.md und mvp.md (die Quelle der Wahrheit), dann architecture.md, hosting.md und die ADRs. Finde echte Schwächen, Risiken, Widersprüche zu den Anforderungen, Over-Engineering und unbegründete Entscheidungen. Prüfe besonders, ob Datenmodell und Buchungsablauf US-07, US-08 und NFA-01 wirklich erfüllen, ob die API zum Datenmodell passt und wo es Sicherheitslücken gibt. Höchstens 8 Befunde, je mit Begründung, Vorschlag und Schweregrad.

Ergebnis: 8 Befunde. Das Review fand die Grundarchitektur passend, vor allem die Rückverfolgbarkeit auf die Anforderungs-IDs und den zweifachen Überbuchungsschutz. Die Lücken lagen bei Abläufen, an die wir nicht gedacht hatten.

## 4. Unsere kritische Prüfung der Befunde

Zu jedem Befund hat die erste Claude-Instanz eine Empfehlung gemacht. Wir haben jeden Befund geprüft und entschieden. Zweimal haben wir uns bewusst gegen die Empfehlung entschieden.

| # | Befund (Schwere) | Empfehlung der AI | Unsere Entscheidung | Begründung |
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

Was die AI übersehen hätte, wenn wir nur den ersten Entwurf genommen hätten: Befund 2. Wir hatten den Überbuchungsschutz für das Buchen sauber gelöst und dachten, damit ist NFA-01 erledigt. Ein doppelter Klick auf „bezahlt" hätte das Guthaben trotzdem falsch gemacht, und zwar so, dass kein `CHECK` anschlägt.

## Fazit Phase 2

Claude war gut darin, die Anforderungen in technische Entscheidungen zu übersetzen und Alternativen gegenüberzustellen. Den größten Wert hatte aber das zweite, unabhängige Review: Der Entwurf allein hat überzeugend gewirkt und trotzdem Lücken gehabt. Bei zwei Empfehlungen haben wir uns bewusst anders entschieden, weil sie nicht zu unserer Zielgruppe bzw. zu unserem Grundsatz „nichts löschen" gepasst haben. Die Arbeitsteilung hat sich bewährt: Die AI schlägt Optionen vor, eine unabhängige AI sucht Schwächen, und wir entscheiden. Fakten wie Preise mussten wir selbst nachprüfen, weil die Quellen sich widersprochen haben.

# Phase 3: Implementierung

Auch in Phase 3 haben wir Claude Code (Claude Opus 5.5) direkt im Repository verwendet. Grundlage waren `docs/architecture.md` und die ADRs. Wir haben nicht die ganze Anwendung mit einem Prompt erzeugt, sondern in kleinen Schritten, jeder mit einem eigenen Commit (siehe `git log`): Setup, Datenbank, Buchen, Pakete, Login, API, Seiten.

## 1. Neue Funktion generieren: Buchen mit Aufteilung auf Pakete

Auftrag an Claude Code (sinngemäß):
> Implementiere US-07 und US-08 nach ADR-002. Trenne die Regel „ältestes Paket zuerst, aufteilen, sonst ganz ablehnen“ als reine Funktion ohne Datenbank ab, damit wir sie einzeln testen können. Der Service sperrt die bezahlten Pakete mit FOR UPDATE und schreibt Buchung, Restminuten und Zuordnung in einer Transaktion.

Ergebnis: `src/modules/bookings/allocate.ts` (reine Funktion, 5 Unit-Tests) und `createBooking` in `src/modules/bookings/service.ts`. Die eigene Datei `allocate.ts` war schon in der Projektstruktur in `docs/architecture.md` geplant. So bleibt die Regel lesbar und ohne Datenbank testbar.

## 2. Fehler analysieren und beheben

**Typfehler beim Passwort-Hashing.** Der erste Entwurf hat `Algorithm.Argon2id` aus `@node-rs/argon2` verwendet. `tsc` meldete:

> TS2748: Cannot access ambient const enums when 'isolatedModules' is enabled.

Ursache: Die Bibliothek exportiert den Algorithmus als `const enum`, und Next.js kompiliert jede Datei einzeln (`isolatedModules`). So einen Enum kann man dann nicht als Wert verwenden. Die Lösung ist der Zahlenwert (2) direkt. Weil eine nackte Zahl leicht falsch sein kann, liegt das Hashing jetzt in einer eigenen Datei `src/modules/auth/password.ts`, und ein Test prüft, dass der Hash wirklich mit `$argon2id$` beginnt.

**Fehlermeldungen im Probelauf.** Beim Durchspielen des MVP-Ablaufs über die echte API kamen zwei Meldungen mit Rohwerten zurück: „Übrig sind nur noch 0 Minuten“ und „das Paket ist im Status paid“. US-08 verlangt eine verständliche Meldung, wie viel noch übrig ist. Jetzt steht dort „0:00 h“ und „schon bezahlt“.

**Guthaben 0:00 h in den Firmenlisten.** Beim Testen der neuen Oberfläche auf dem iPad zeigte eine Firma mit 25 bezahlten Stunden ein Guthaben von 0:00 h. Die Tests waren grün, weil sie das Guthaben nur über `balanceOf()` prüften, nicht über die Listen. Ursache: Die AI hat das Guthaben als Unterabfrage mit Drizzle-Spalten geschrieben. Bei einer Abfrage über nur eine Tabelle lässt Drizzle die Tabellennamen weg, so wurde daraus `"company_id" = "id"`, und PostgreSQL verglich zwei Spalten derselben Paketzeile. Jetzt nennt die Unterabfrage ihre Tabellen ausdrücklich, und ein neuer Test prüft das Guthaben mit zwei Firmen in allen vier Abfragen. Mit der alten Abfrage schlägt dieser Test fehl.

## 3. Refactoring

- **Passwort-Hashing an einer Stelle:** Better Auth und das Seed-Skript haben das Hashing zuerst jeweils selbst aufgerufen. Jetzt verwenden beide `hashPassword()` aus `password.ts`. Damit kann der Algorithmus nur an einer Stelle falsch sein.
- **Status-Texte:** Die deutschen Bezeichnungen der Paketstatus lagen zuerst bei den Seiten. Als auch der Service sie für Fehlermeldungen brauchte, haben wir sie nach `src/modules/packages/labels.ts` verschoben, damit der Service nicht von der Oberfläche abhängt.

## 4. Was wir an der AI-Arbeit selbst geprüft haben

- **Ist der wichtigste Test überhaupt aussagekräftig?** Alle 17 Tests waren beim ersten Lauf grün. Das haben wir nicht einfach geglaubt. Wir haben die Zeilensperre (`.for("update")`) testweise entfernt: Der Test aus NFA-01 schlug fehl, nur 2 statt 5 Buchungen gingen durch. Erst damit war klar, dass der Test den Fehler wirklich findet. Die Sperre ist danach wieder drin.
- **Verhält sich Better Auth so, wie der Entwurf annimmt?** Die Einladung setzt voraus, dass Better Auth beim Passwort-Reset ein Konto anlegt, wenn der Benutzer noch keins hat. Das stand nicht in der Doku. Wir haben es im Quellcode von Better Auth nachgelesen (`resetCredentialPassword`) und im Probelauf bestätigt.
- **Abhängigkeiten:** Alle Pakete sind auf eine feste Version gepinnt. Für E-Mails verwenden wir kein SDK, sondern einen einzigen `fetch`-Aufruf an die Brevo-API. Statt einer UI-Bibliothek gibt es eine CSS-Datei.

## Unterschiede zwischen AI-Vorschlag und finaler Umsetzung

| Stelle | AI-Vorschlag | Final | Warum |
|---|---|---|---|
| Argon2-Algorithmus | `Algorithm.Argon2id` | Zahlenwert in eigener Datei plus Test | Typfehler mit `isolatedModules`, Test sichert den Wert ab |
| Fehlermeldung Überbuchung | Minuten als Zahl | `h:mm` wie im Rest der App | US-08: verständliche Meldung |
| Middleware für Umleitungen | in der Architektur geplant | Umleitung in den Layouts | gleiche Wirkung, weniger Code, siehe `docs/implementation.md` |
| Caddy für HTTPS | Phase-2-Architektur | Cloudflare Tunnel | ADR-005 |
| Guthaben in Firmenlisten | Unterabfrage mit Drizzle-Spalten | Tabellennamen ausdrücklich, eigener Test | ergab immer 0:00 h, siehe oben |
| Bedienung | Formulare direkt auf der Seite | ein nächster Schritt pro Ansicht, Aktionen in einem Panel, Dauer zum Antippen | im Test auf dem iPad war die erste Version ohne Erklärung nicht bedienbar |
| Arbeitsanfrage (US-13) | keine, die Anforderung fehlte | neue Tabelle, Erledigen nur zusammen mit der Buchung | beim Test auf dem iPad fiel auf, dass Kunden keine Arbeit anfordern konnten; die Entscheidung dafür war unsere, die Umsetzung und 7 Tests hat die AI geschrieben, die Tests haben wir mit einer absichtlich kaputten Bedingung geprüft |

## Fazit Phase 3

Claude Code hat den größten Teil des Codes geschrieben. Den Unterschied haben die kleinen Schritte und die Prüfungen danach gemacht: der Typfehler, die unverständlichen Meldungen, das falsche Guthaben in den Listen und die Frage, ob der wichtigste Test überhaupt etwas prüft, sind erst beim Prüfen aufgefallen und nicht beim Generieren.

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
- **Nicht jeder Vorschlag passt.** Bei R-09 hätte der Vorschlag die Sperrlogik aus ADR-002 verändert, um eine seltene fehlende Erinnerungsmail zu verhindern. Das Risiko steht in keinem Verhältnis zum Nutzen.
- **Auch die Korrekturen wurden geprüft:** Die Tests zu den Befunden liefen zuerst gegen den alten Code und mussten dort fehlschlagen.

## 3. Wer prüft die Tests?

In Phase 3 haben wir einmal von Hand die Zeilensperre entfernt, um zu sehen, ob der Test es merkt. Das macht jetzt `npm run test:mutation` für zwölf wichtige Stellen automatisch. Dieses Ergebnis sagt uns mehr als die Testabdeckung: Abdeckung zeigt, dass eine Zeile gelaufen ist, aber nicht, dass ein Fehler darin auffallen würde.

## Fazit Phase 4

Die AI hat in kurzer Zeit viele Tests und Befunde geliefert. Brauchbar wurden sie durch drei Dinge: getrennte Rollen, der Test gegen den alten Code und die Frage bei jedem Befund, ob er stimmt *und* ob er für unsere Kunden wichtig ist.
