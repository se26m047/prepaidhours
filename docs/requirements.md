# Anforderungen

Wir priorisieren mit Must, Should und Could. Must heißt: ohne das funktioniert der Grundablauf nicht.

## User Stories

### US-01 Login (Must)
Als Kunde möchte ich mich mit E-Mail und Passwort einloggen, damit nur ich meine Daten sehe.

Akzeptanzkriterien:
- Mit richtigen Daten komme ich auf mein Dashboard.
- Mit falschen Daten kommt eine Fehlermeldung. Die Meldung sagt nicht, ob es die E-Mail gibt oder nicht.

### US-02 Guthaben sehen (Must)
Als Kunde möchte ich sehen, wie viele Stunden ich noch habe, damit ich weiß, wann ich nachbestellen muss.

Akzeptanzkriterien:
- Ich habe zwei bezahlte Pakete mit 10 h und 5 h, und es wurden 12 h gebucht. Dann steht auf dem Dashboard 3:00 h.
- Ein Paket, das noch nicht bezahlt ist, zählt nicht zum Guthaben. Es wird aber als „wartet auf Zahlung" angezeigt.

### US-03 Verlauf sehen (Must)
Als Kunde möchte ich alle gebuchten Arbeiten sehen, damit ich weiß, wofür meine Stunden draufgegangen sind.

Akzeptanzkriterien:
- Jeder Eintrag zeigt Datum, Beschreibung und Dauer.
- Die neuesten Einträge stehen oben.
- Ich sehe nur die Einträge von meiner eigenen Firma.

### US-04 Paket anfragen (Must)
Als Kunde möchte ich direkt im Portal ein neues Paket anfragen, damit ich nicht extra eine E-Mail schreiben muss.

Akzeptanzkriterien:
- Nach dem Absenden gibt es ein neues Paket mit Status „angefragt".
- Der Dienstleister bekommt eine E-Mail, damit er die Rechnung schicken kann.
- Das Guthaben ändert sich dadurch noch nicht.
- Der Admin kann eine Anfrage mit Grund ablehnen. Sie bekommt dann den Status „abgelehnt" und wird dem Kunden nicht mehr als „wartet auf Zahlung" angezeigt.

### US-05 Kunden anlegen (Must)
Als Admin möchte ich einen neuen Kunden anlegen, damit er das Portal nutzen kann.

Akzeptanzkriterien:
- Ich muss Firmenname, Name und E-Mail angeben.
- Der Kunde bekommt eine E-Mail mit einem Link, über den er sein Passwort setzt. Der Link gilt 48 Stunden.
- Eine E-Mail-Adresse kann nicht zweimal verwendet werden.
- Kann die E-Mail nicht verschickt werden, sieht der Admin das sofort. Am Kunden bleibt es vermerkt, bis eine Einladung verschickt ist.
- Ist der Link abgelaufen oder die E-Mail nicht angekommen, kann der Admin einen neuen Link schicken. Der alte Link gilt dann nicht mehr.

### US-06 Paket anlegen und als bezahlt markieren (Must)
Als Admin möchte ich ein Paket mit Stunden und Stundensatz anlegen und es als bezahlt markieren, wenn das Geld da ist.

Akzeptanzkriterien:
- Stunden und Stundensatz müssen größer als 0 sein.
- Den Stundensatz kann man danach nicht mehr ändern, sonst passt er nicht mehr zur Rechnung.
- Sobald ich auf „bezahlt" klicke, steigt das Guthaben des Kunden um die Stunden des Pakets.

### US-07 Arbeit buchen (Must)
Als Admin möchte ich geleistete Arbeit eintragen, damit sie vom Guthaben abgezogen wird.

Akzeptanzkriterien:
- Ich gebe Datum, Beschreibung und Dauer ein. Die Dauer geht in 15-Minuten-Schritten.
- Es wird immer zuerst vom ältesten bezahlten Paket abgezogen.
- Wenn das älteste Paket nur noch 0:30 h hat und ich 1:00 h buche, werden 0:30 h davon und 0:30 h vom nächsten Paket abgezogen.

### US-08 Nicht überbuchen (Must)
Als Dienstleister möchte ich, dass man nicht mehr buchen kann als bezahlt ist, damit wir nie umsonst arbeiten.

Akzeptanzkriterien:
- Bei 1:00 h Guthaben wird eine Buchung über 1:15 h komplett abgelehnt, mit einer Meldung, wie viel noch übrig ist.
- Das muss auch funktionieren, wenn zwei Admins genau gleichzeitig buchen.

### US-12 Passwort vergessen (Must)
Als Kunde möchte ich mein Passwort selbst zurücksetzen können, damit ich nicht den Dienstleister anrufen muss, wenn ich es vergessen habe.

Akzeptanzkriterien:
- Auf der Login-Seite gebe ich meine E-Mail ein und bekomme einen Link zum Zurücksetzen. Der Link gilt 1 Stunde.
- Die Meldung nach dem Absenden ist immer gleich, auch wenn es die E-Mail nicht gibt.
- Nach dem Zurücksetzen werde ich auf allen Geräten abgemeldet.

### US-09 Warnung bei wenig Guthaben (Should)
Als Kunde möchte ich eine E-Mail bekommen, wenn ich unter 2 Stunden falle, damit ich rechtzeitig nachbestelle. Die E-Mail kommt nur einmal und nicht bei jeder weiteren Buchung.

### US-10 Buchung stornieren (Should)
Als Admin möchte ich eine falsche Buchung stornieren können, damit der Kunde die Stunden zurückbekommt. Die Buchung wird dabei nicht gelöscht, sondern als storniert markiert, mit Grund.

### US-11 Export (Could)
Als Kunde möchte ich meinen Verlauf als CSV herunterladen, damit ich ihn intern weitergeben kann.

### US-13 Arbeit anfragen (Should)
Als Kunde möchte ich im Portal Arbeit anfragen, damit ich nicht extra anrufen oder schreiben muss.

Akzeptanzkriterien:
- Ich gebe an, was gemacht werden soll, an welchem Tag und ungefähr wie lange (15-Minuten-Schritte). Ich sehe vorher, wie viel Guthaben danach geschätzt übrig bleibt.
- Die Anfrage bucht nichts. Abgebucht wird erst, wenn der Admin die Arbeit mit der tatsächlichen Dauer bucht. Ist die Arbeit damit fertig, ist die Anfrage erledigt.
- Der Admin nimmt die Anfrage mit einem Termin an. Vorher kann sie nicht gebucht werden.
- Gebucht wird höchstens die Zeit, die ich freigegeben habe. Das ist zuerst meine eigene Schätzung.
- Braucht die Arbeit länger, fragt der Admin **vorher** zusätzliche Zeit mit einem Grund an. Erst wenn ich zustimme, kann sie gebucht werden. Das geht mehrmals und auch, nachdem die Arbeit schon erledigt war.
- Eine Arbeit kann an mehreren Tagen gebucht werden. Zusammen bleiben die Buchungen in der freigegebenen Zeit.
- Der Admin kann eine Anfrage mit Grund ablehnen. Ich sehe offene und abgelehnte Anfragen auf meiner Übersicht.

### US-14 Mitteilungen (Should)
Als Kunde und als Admin möchte ich in der App sehen, wenn sich etwas getan hat, damit ich nicht selbst nachschauen muss.

Akzeptanzkriterien:
- Eine Glocke zeigt auf jeder Seite, wie viele Mitteilungen neu sind.
- Der Admin bekommt eine Mitteilung, wenn ein Kunde Arbeit oder Stunden anfragt.
- Der Kunde bekommt eine Mitteilung, wenn eine Anfrage angenommen oder abgelehnt, Arbeit gebucht oder storniert, eine Zahlung eingegangen oder das Guthaben knapp ist, und wenn er über zusätzliche Zeit entscheiden soll oder Stunden bald verfallen.
- Jeder sieht nur seine eigenen Mitteilungen. Wer die Liste öffnet, hat sie gelesen.

### US-15 Stunden verfallen (Should)
Als Dienstleister möchte ich, dass bezahlte Stunden nach 24 Monaten verfallen, damit ich nicht unbegrenzt Arbeit schulde. Als Kunde möchte ich rechtzeitig gewarnt werden.

Akzeptanzkriterien:
- Stunden gelten 24 Monate ab dem Tag der Zahlung. Am letzten Tag zählen sie noch, am Tag danach nicht mehr.
- Der Kunde sieht bei seinen Stunden, bis wann sie gelten, und bekommt 90 und 30 Tage vorher einen Hinweis.
- Der Admin kann Stunden mit Grund verlängern, auch schon verfallene. Der Kunde sieht den Grund.

## Funktionale Anforderungen

| ID | Anforderung | Prio |
|---|---|---|
| FA-01 | Kunden loggen sich mit E-Mail und Passwort ein. | Must |
| FA-02 | Ein Kunde sieht nur die Daten seiner eigenen Firma. | Must |
| FA-03 | Guthaben = bezahlte, nicht verfallene Pakete minus gebuchte Stunden. Angefragte oder offene Pakete zählen nicht. | Must |
| FA-04 | Ein Paket ist entweder angefragt, offen, bezahlt oder abgelehnt. Abgelehnt werden kann nur ein angefragtes Paket. | Must |
| FA-05 | Bei einer Paketanfrage geht eine E-Mail an den Dienstleister. | Must |
| FA-06 | Arbeitszeit wird in 15-Minuten-Schritten gebucht. | Must |
| FA-07 | Gebucht wird immer zuerst vom ältesten bezahlten Paket. Eine Buchung kann auf zwei Pakete aufgeteilt werden. | Must |
| FA-08 | Reicht das Guthaben nicht, wird die ganze Buchung abgelehnt. | Must |
| FA-09 | Unter 2 h Guthaben bekommt der Kunde einmal eine Warnung. | Should |
| FA-10 | Stornierte Buchungen bleiben gespeichert. | Should |
| FA-11 | Kunden können ihr Passwort selbst zurücksetzen, Admins können einen neuen Einladungslink schicken. | Must |
| FA-12 | Ein Kunde kann Arbeit anfragen. Eine Anfrage ändert das Guthaben nicht, muss angenommen sein, und gebucht wird darauf nur von derselben Firma und höchstens die freigegebene Zeit. | Should |
| FA-13 | Kunden und Admins sehen in der App Mitteilungen zu ihren eigenen Vorgängen (US-14). | Should |
| FA-14 | Eine Firma kann höchstens 10 Anfragen pro Stunde schicken, je für Arbeit und für Stunden. | Should |
| FA-15 | Bezahlte Stunden gelten 24 Monate. Der Admin kann sie mit Grund verlängern. | Should |

## Nichtfunktionale Anforderungen

| ID | Anforderung | Wie wir es prüfen |
|---|---|---|
| NFA-01 | Das Guthaben darf nie negativ werden, auch nicht bei gleichzeitigen Buchungen. Das wird in der Datenbank abgesichert und nicht nur im Frontend. | Test: 10 Buchungen zu je 1 h gleichzeitig auf 5 h Guthaben. Genau 5 dürfen durchgehen. |
| NFA-02 | Passwörter werden gehasht gespeichert (bcrypt oder Argon2). Ein Kunde kommt auch über eine geänderte URL nicht an fremde Daten. | Test: Kunde A ruft eine Seite von Kunde B auf und bekommt einen Fehler. |
| NFA-03 | Das Dashboard lädt in unter 2 Sekunden, auch wenn ein Kunde 1000 Buchungen hat. | Mit Testdaten messen. |
| NFA-04 | Die Seiten funktionieren auf dem Handy (ab 360 px Breite). | Am eigenen Handy testen. |

## Was wir geklärt haben

Beim Durchgehen der Anforderungen sind ein paar Fragen aufgekommen, die wir so entschieden haben:

- **Buchung größer als der Rest im Paket?** Wird auf zwei Pakete aufgeteilt.
- **Teilbuchung, wenn das Guthaben nicht ganz reicht?** Nein. Entweder ganz oder gar nicht, sonst arbeiten wir wieder auf Rechnung.
- **Zählen angefragte Pakete schon zum Guthaben?** Nein, erst wenn sie bezahlt sind.
- **Stundensatz nachträglich ändern?** Nein, weil die Rechnung schon draußen ist.
- **Verfallen Stunden?** Ja, 24 Monate nach der Zahlung (US-15, entschieden in Phase 5). Ob diese Frist in einem echten Vertrag zulässig ist, müsste ein Anbieter vor dem Einsatz rechtlich prüfen.

## Änderungen nach Phase 2

Beim Review der Architektur (siehe `docs/ai-usage.md`, Phase 2) sind zwei Lücken in den Anforderungen aufgefallen:

- **Fehlerhafte Paketanfragen** konnten nie entfernt werden. Neu: Status „abgelehnt" (US-04, FA-04).
- **Ein Kunde konnte sich aussperren**, wenn die Einladung nicht ankommt oder er das Passwort vergisst. Neu: Einladung erneut senden (US-05) und Passwort vergessen (US-12, FA-11). US-12 ist Must, weil sonst der Grundablauf an einer verlorenen E-Mail scheitern kann.

## Änderungen in Phase 3

Beim Test des Prototyps auf dem iPad ist eine Lücke aufgefallen: Der Kunde konnte Stunden kaufen, aber keine Arbeit anfordern. Das lief weiter über Telefon und E-Mail, also genau das, was PrepaidHours ersetzen soll. Neu: US-13 und FA-12. Gebucht wird weiterhin nur vom Admin, mit der tatsächlichen Dauer, damit nur geleistete Arbeit vom Guthaben abgeht (US-07, US-08 bleiben unverändert).

## Änderungen in Phase 4

Beim Ableiten der Testfälle ist aufgefallen, dass zwei Regeln nicht festgelegt waren:

- **Was passiert mit einer erledigten Arbeitsanfrage, wenn ihre Buchung storniert wird?** Sie ist wieder angenommen und kann neu gebucht werden. Sonst wäre die Arbeit nicht abgerechnet, und niemand würde es sehen (US-10, US-13, FA-12).
- **Sieht der Kunde eine abgelehnte Paketanfrage?** Ja, mit dem Grund, 30 Tage lang. Als „wartet auf Zahlung“ erscheint sie nicht mehr (US-04).

Beim Ausprobieren der App von Hand sind danach drei Lücken aufgefallen, die kein automatischer Test finden konnte, weil die Anforderung selbst gefehlt hat:

- **Der Schritt „annehmen“ fehlte (US-13).** Neuer Ablauf: Der Kunde fragt an, der Admin nimmt mit einem Termin an, die Arbeit wird gemacht, und erst danach wird die tatsächliche Dauer gebucht. Ohne Annahme kann eine Anfrage nicht gebucht werden.
- **Länger als geschätzt (US-13).** Eine Anfrage über 1:30 h konnte ohne Hinweis mit 3:00 h gebucht werden. Seitdem musste der Admin begründen, warum es länger gedauert hat. In Phase 5 haben wir das durch die Zustimmung des Kunden ersetzt.
- **Niemand erfährt, dass etwas passiert ist.** Neu ist US-14.

## Änderungen in Phase 5

Beim Durchgehen des Code-Reviews haben wir zwei Punkte anders entschieden, als die AI vorgeschlagen hatte (R-09 und R-15 in `docs/review.md`):

- **Die Warnung unter 2 Stunden muss verlässlich kommen** (US-09), auch wenn genau während einer Buchung ein Paket bezahlt wird.
- **Anfragen sind begrenzt** (FA-14), damit niemand das Portal und das Mail-Kontingent überlasten kann.

Danach haben wir die offenen Produktfragen entschieden:

- **Der Kunde zahlt nur, was er freigegeben hat** (US-13). In Phase 4 reichte bei längerer Dauer ein Grund. Verglichen haben wir mit anderer Software: Jobber empfiehlt eine Zustimmung, bevor zusätzliche Arbeit beginnt, und bei Autotask können Kunden Änderungen im Portal freigeben. Wir gehen einen Schritt weiter: Jede zusätzliche Minute braucht die Zustimmung, auch unter den 15 %, ab denen die WKO bei Kostenvoranschlägen eine Verständigung als Richtwert nennt.
- **Stunden verfallen nach 24 Monaten** (US-15), mit zwei Hinweisen und der Möglichkeit, aus Kulanz zu verlängern.
- **Eine nicht verschickte Einladung** (US-05) stand bisher nur im Log des Servers. Jetzt sieht sie der Admin.
