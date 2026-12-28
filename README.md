# PrepaidHours

## Projektidee

PrepaidHours ist ein Webportal für kleine Unternehmen, die einen IT-Dienstleister beauftragen. Kunden kaufen damit Stundenpakete im Voraus und sehen jederzeit ihr Restguthaben und alle erbrachten Leistungen, sodass keine Kleinstrechnungen mehr anfallen und die Abrechnung für beide Seiten transparent ist.

## Problemstellung

Ein IT-Dienstleister macht für seine Kunden oft viele kleine Sachen. Mal ein Update, mal eine halbe Stunde Support, mal eine E-Mail-Adresse einrichten. Dafür jedes Mal eine eigene Rechnung zu schreiben dauert oft länger als die Arbeit selbst.

Dazu kommt, dass kleine Rechnungen gern liegen bleiben. Man muss dann nachfragen und mahnen, was für beide Seiten unangenehm ist.

Und die Kunden selbst haben meistens keinen Überblick, wie viele Stunden schon angefallen sind. Am Ende kommt eine Sammelrechnung und sie sind überrascht.

## Zielgruppe

Es gibt zwei Arten von Nutzern:

- **Kunden:** meistens die Geschäftsführung oder das Büro eines kleinen Unternehmens. Die sind technisch nicht besonders fit und wollen nur schnell sehen, wie viele Stunden sie noch haben und was gemacht wurde.
- **Admins:** die Mitarbeiter des IT-Dienstleisters. Sie tragen die geleistete Arbeit ein und kümmern sich um die Pakete. Für sie ist wichtig, dass sie schnell buchen können und nicht aus Versehen Arbeit leisten, die nicht bezahlt ist.

## Projektziel

Am Ende des Semesters soll ein MVP laufen, mit dem man den ganzen Ablauf einmal durchspielen kann: Admin legt einen Kunden an, der Kunde fragt ein Paket an, der Admin markiert es als bezahlt und bucht Arbeitszeit, und der Kunde sieht sein Guthaben sinken. Wenn das Guthaben leer ist, kann nichts mehr gebucht werden.

## So sieht es aus

| Kunde: Guthaben und Anfragen | Kunde: zusätzliche Zeit freigeben | Admin: was heute zu tun ist | Admin: Arbeit buchen |
|---|---|---|---|
| ![Übersicht des Kunden mit Restguthaben](docs/screenshots/kunde-uebersicht.png) | ![Der Kunde entscheidet über zusätzliche Zeit](docs/screenshots/kunde-zusatzzeit.png) | ![Startseite des Admins mit offenen Anfragen](docs/screenshots/admin-heute.png) | ![Der Admin bucht eine Stunde](docs/screenshots/admin-buchen.png) |

Die Bilder zeigen Beispieldaten.

## Starten (lokal)

Voraussetzungen: Node.js 22 und Docker (für PostgreSQL). Ohne Docker geht auch eine lokale PostgreSQL 16, siehe unten.

```bash
npm install
cp .env.example .env            # dann BETTER_AUTH_SECRET setzen: openssl rand -base64 32
docker compose up -d db         # PostgreSQL auf localhost:5432
npm run db:migrate              # Tabellen, CHECK-Constraints und Trigger anlegen
SEED_ADMIN_PASSWORD=<mind. 10 Zeichen> SEED_DEMO_PASSWORD=<mind. 10 Zeichen> npm run db:seed -- --demo
npm run dev                     # http://localhost:3000
```

Danach als `admin@example.com` mit dem `SEED_ADMIN_PASSWORD` anmelden. Mit `--demo` gibt es zusätzlich die Muster GmbH mit dem Kunden `kunde@muster.example` (Passwort: `SEED_DEMO_PASSWORD`). E-Mails werden lokal nur in der Konsole ausgegeben, auch die Links zum Passwort setzen.

**Ohne Docker** (lokale PostgreSQL 16):

```bash
LC_ALL=en_US.UTF-8 initdb -D .pgdata -U postgres --auth=trust
LC_ALL=en_US.UTF-8 pg_ctl -D .pgdata -o "-p 5433" -l .pgdata/server.log start
createdb -h localhost -p 5433 -U postgres prepaidhours
# in .env: DATABASE_URL=postgres://postgres@localhost:5433/prepaidhours
```

Ohne `LC_ALL` startet PostgreSQL auf macOS nicht („postmaster became multithreaded during startup“).

### Tests

```bash
npm test                        # Unit- und Integrationstests
npm run test:coverage           # dasselbe mit Testabdeckung
npm run test:mutation           # baut Fehler ein und prüft, ob die Tests sie finden
npx playwright install chromium # einmalig, Browser für die E2E-Tests
npm run test:e2e                # Build und End-to-End-Tests
```

Die Integrationstests laufen gegen eine echte PostgreSQL (`TEST_DATABASE_URL`, Standard `postgres://postgres@localhost:5433/prepaidhours_test`). Die Testdatenbanken werden vor jedem Lauf automatisch neu angelegt. Mit der Datenbank aus Docker (Port 5432) vorher setzen:

```bash
export TEST_DATABASE_URL=postgres://prepaidhours:prepaidhours@localhost:5432/prepaidhours_test
export E2E_DATABASE_URL=postgres://prepaidhours:prepaidhours@localhost:5432/prepaidhours_e2e
```

Strategie und Ergebnisse stehen in `docs/testing.md`.

### Weitere Befehle

| Befehl | Zweck |
|---|---|
| `npm run build` | Produktions-Build |
| `npm run typecheck` | TypeScript prüfen |
| `npm run job:expiry` | Hinweise zu bald verfallenden Stunden verschicken, im Betrieb einmal am Tag |
| `npm run db:generate` | neue Migration aus `src/db/schema.ts` erzeugen |

## Weitere Dokumente

- `docs/requirements.md`: User Stories und Anforderungen
- `docs/mvp.md`: was ins MVP kommt und was nicht
- `docs/architecture.md`: Architektur, Technologien, Diagramme, Datenmodell, API
- `docs/hosting.md`: Hosting-Optionen, Kosten, Betrieb
- `docs/adr/`: Architecture Decision Records (ADR-001 bis ADR-005)
- `docs/implementation.md`: wie die Implementierung aufgebaut ist und wo sie von der Architektur abweicht
- `docs/testing.md`: Teststrategie, Ergebnisse, Qualitätsmetriken, gefundene Fehler
- `docs/review.md`: AI-Code-Review mit Bewertung jedes Befunds
- `docs/PrepaidHours-Architektur.pdf`: Architektur und Diagramme als PDF, Stand Phase 2
- `docs/ai-usage.md`: wie wir AI verwendet haben, Phase für Phase
- `docs/evaluation.md`: Bewertung von Ergebnis und AI-Einsatz, Lessons Learned (Phase 5)
