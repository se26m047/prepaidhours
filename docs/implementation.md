# Implementierung

Dieses Dokument beschreibt, wie der Prototyp aufgebaut ist, welche Anforderungen er umsetzt und wo die Umsetzung von der Architektur aus Phase 2 abweicht. Die Architektur selbst steht in `docs/architecture.md`, der Start in der `README.md`.

## Projektstruktur

```
src/
  app/                      Seiten (lesen) und API-Routen (schreiben)
    (kunde)/                Übersicht, Verlauf, Paket anfragen
    admin/                  Heute (was eine Entscheidung braucht), Kunden, Kunden-Detail
    api/                    REST-Routen, api/auth/[...all] für Better Auth
    _components/            Aktionen in Panels (actions, sheet), Guthaben-Karte (blocks), Kopfzeile
  lib/                      Fehler, Zeit- und Geldformat, Konfiguration, API-Hülle
  modules/
    auth/                   Better Auth, Passwort-Hashing, Rollenprüfung (Actor)
    bookings/               allocate.ts (reine Aufteilungsfunktion), service.ts
    packages/               Anfragen, Bestätigen, Ablehnen, Bezahlt
    companies/              Kunden anlegen, Einladung, Übersicht mit Guthaben
    work-requests/          Arbeitsanfragen der Kunden (US-13)
    notifications/          E-Mails über Brevo, lokal in der Konsole
  db/
    schema.ts               Drizzle-Schema mit allen CHECK-Constraints
    migrations/             SQL-Migrationen, 0001 enthält den Trigger, 0002 die Arbeitsanfragen
    seed.ts                 erster Admin, mit --demo die Muster GmbH
tests/
  unit/                     Aufteilung auf Pakete, Passwort-Hashing, Zeit und Datum
  integration/              Services, API-Routen und Login gegen PostgreSQL
  e2e/                      MVP-Ablauf und Qualitätsanforderungen im Browser (Playwright)
  mutation/                 prüft mit eingebauten Fehlern, ob die Tests sie finden
```

Die Regel aus ADR-001 gilt im Code: Seiten und API-Routen enthalten keine Geschäftslogik. Sie rufen eine Service-Funktion auf, und jede Service-Funktion prüft als Erstes mit `requireAdmin` oder `requireCustomer`, wer handelt. Die Firma eines Kunden kommt dabei immer aus der Session.

## Umgesetzte Anforderungen

| Story | Umsetzung | Wo |
|---|---|---|
| US-01 Login | Better Auth, gleiche Meldung bei unbekannter E-Mail und falschem Passwort, Rate-Limit | `modules/auth/auth.ts`, `app/login` |
| US-02 Guthaben | Summe der Restminuten bezahlter Pakete, wartende Pakete extra | `app/(kunde)/page.tsx` |
| US-03 Verlauf | neueste zuerst, 50 pro Seite, nur eigene Firma | `app/(kunde)/verlauf` |
| US-04 Paket anfragen | Status `requested`, Mail an den Dienstleister, Ablehnen mit Grund | `modules/packages/service.ts` |
| US-05 Kunden anlegen | Firma und Benutzer in einer Transaktion, Einladung 48 h, erneut senden | `modules/companies/service.ts` |
| US-06 Paket anlegen, bezahlt | Stundensatz in Cent, nach Bestätigung durch Trigger gesperrt | `modules/packages/service.ts`, Migration 0001 |
| US-07 Arbeit buchen | 15-Minuten-Schritte, ältestes Paket zuerst, Aufteilung auf zwei Pakete | `modules/bookings/allocate.ts` |
| US-08 Nicht überbuchen | Zeilensperre plus CHECK, ganze Buchung wird abgelehnt | `modules/bookings/service.ts` |
| US-12 Passwort vergessen | Link 1 h, gleiche Antwort für unbekannte E-Mails, alle Sessions beendet | `app/passwort-vergessen`, `modules/auth/auth.ts` |
| US-09, US-10, US-11 | Warnung unter 2 h, Stornieren mit Grund, CSV-Export | schon mit umgesetzt, weil das Datenmodell sie direkt hergibt |
| US-13 Arbeit anfragen | neue Tabelle `work_request`; die Buchung erledigt die Anfrage in derselben Transaktion, nur einmal und nur für dieselbe Firma (bedingtes Update plus Fremdschlüssel `booking_id, company_id`) | `modules/work-requests/service.ts`, Migration 0002 |

## Die wichtigste Stelle: Buchen ohne Überbuchen

`createBooking` in `src/modules/bookings/service.ts` macht alles in einer Transaktion:

1. bezahlte Pakete der Firma mit Rest lesen, sortiert nach `paid_at, id`, mit `FOR UPDATE`
2. `allocate()` verteilt die Minuten, oder lehnt ab, wenn die Summe nicht reicht
3. Buchung speichern, je Paket `remaining_minutes` verringern und eine Zeile in `booking_allocation` anlegen
4. US-09: das Warnflag der Firma mit einem bedingten Update setzen, die Mail erst nach dem Commit

`allocate()` ist eine reine Funktion ohne Datenbank, damit die Regeln aus US-07 und FA-08 einzeln getestet werden können.

Dass die Sperre wirklich gebraucht wird, haben wir geprüft: Ohne `.for("update")` schlägt der Test aus NFA-01 fehl. Statt genau 5 gingen nur 2 von 10 Buchungen durch, die anderen scheiterten am CHECK-Constraint. Die zweite Sicherung hat also gegriffen, aber der Benutzer hätte unverständliche Fehler bekommen.

## Statuswechsel

`confirmPackage`, `rejectPackage`, `markPaid` und `cancelBooking` sind bedingte Updates (`… WHERE status = 'open'` usw.). Kommt keine Zeile zurück, antwortet die API mit `409 INVALID_STATUS` oder `404 NOT_FOUND`. Ein Test schickt zweimal gleichzeitig „bezahlt“ und bucht danach. Das Guthaben bleibt richtig.

## Sicherheit

- **Passwörter:** Argon2id über `@node-rs/argon2` (`modules/auth/password.ts`), ein Test prüft das Präfix `$argon2id$`.
- **CSRF:** Jede schreibende Route prüft den `Origin`-Header und nimmt nur JSON an (`lib/api.ts`).
- **Fremde Daten:** Kundenabfragen filtern nur mit der Firma aus der Session. Fremdschlüssel mit `company_id` verhindern, dass eine Buchung von einem Paket einer anderen Firma abbucht.
- **Rate-Limit:** 5 Login-Versuche pro Minute, 3 Reset-Anfragen pro Stunde, gespeichert in der Datenbank. Gezählt wird pro Besucher-Adresse, die Cloudflare im Header `cf-connecting-ip` mitschickt.
- **Konfiguration:** nur aus Umgebungsvariablen (`lib/env.ts` prüft sie beim Start), keine Zugangsdaten im Code.

## Abweichungen von der Architektur

| Geplant (Phase 2) | Umgesetzt | Warum |
|---|---|---|
| Caddy als Reverse Proxy mit HTTPS | Cloudflare Tunnel (`cloudflared`) | ADR-005: keine offenen Ports, HTTPS und DDoS-Schutz über Cloudflare |
| Middleware leitet nicht eingeloggte Benutzer um | Umleitung in den Layouts der Seiten (`pageActor`) | Gleiche Wirkung, eine Datei weniger. Die Sicherheitsprüfung bleibt in den Services. |
| Einladung und Reset mit einem Mechanismus | so umgesetzt, die 48 h für Einladungen setzt `password-links.ts` nach dem Erzeugen | Better Auth kennt nur eine Gültigkeitsdauer für alle Reset-Links |
| Rate-Limit pro IP | pro IP und Route | So arbeitet Better Auth. Mehrere Kunden hinter einer IP teilen sich das Limit. |
| Seite `/paket-anfragen` mit Formular | Die Adresse öffnet die Übersicht mit dem Panel „Stunden nachkaufen“ | Im Test war eine eigene Seite für eine einzige Auswahl umständlich. Alle Aktionen laufen jetzt in Panels über der Seite, die Adresse bleibt für Links bestehen. |

## Bekannte Grenzen

- Jede Aktion, die etwas ändert (buchen, stornieren, ablehnen, Zahlung bestätigen, abmelden), öffnet zuerst ein Panel und wird dort bestätigt. Rückgängig machen gibt es nur für Buchungen (Storno).
- Paketanfragen schicken die Mail an eine feste Adresse (`MAIL_ADMIN_TO`), nicht an alle Admins.
- Wird genau während einer Buchung ein Paket bezahlt, kann eine spätere Warnung unter 2 h ausfallen. Das Guthaben bleibt richtig (R-09 in `docs/review.md`).
- Es gibt keine Obergrenze für offene Anfragen pro Kunde (R-15).
- Ob eine Einladung wirklich verschickt wurde, steht nur im Log. Der Admin kann sie jederzeit neu senden.

## Änderungen in Phase 4

Durch die Tests und das Code-Review sind Fehler aufgefallen und behoben worden. Was geändert wurde und warum, steht in `docs/review.md`, die Teststrategie und die Ergebnisse in `docs/testing.md`. Der Ablauf beim Buchen aus ADR-002 ist unverändert.
