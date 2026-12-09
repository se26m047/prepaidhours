# ADR-005: Cloudflare vor dem Hetzner-Server

- **Status:** Angenommen (ergänzt ADR-003)
- **Datum:** 2026-12-09

## Kontext

In ADR-003 haben wir entschieden, die App mit Docker Compose auf einem Hetzner-Server zu betreiben. Caddy holt dort die HTTPS-Zertifikate. Damit ist der Server direkt aus dem Internet erreichbar. Die Ports 80 und 443 müssen offen sein, und die IP-Adresse des Servers ist öffentlich bekannt.

Wir haben zwei Wege angeschaut, Cloudflare zu nutzen:

1. **Cloudflare vor dem Server:** DNS und HTTPS-Proxy über Cloudflare, die Verbindung zum Server über einen Cloudflare Tunnel. App und PostgreSQL bleiben auf Hetzner.
2. **Cloudflare als ganzes Hosting:** Next.js auf Cloudflare Workers, die Datenbank in D1.

## Entscheidung

Wir nehmen **Möglichkeit 1**. Der Container `cloudflared` baut von innen eine Verbindung zu Cloudflare auf. Die Anfragen kommen über diesen Tunnel zur App. Caddy fällt weg, weil Cloudflare das HTTPS-Zertifikat liefert. Die Hetzner-Firewall lässt von außen nur noch SSH zu.

## Begründung

- **Die Architektur bleibt gleich.** App, Datenbank und der Überbuchungsschutz aus ADR-002 laufen unverändert auf dem Server.
- **Weniger Angriffsfläche:** keine offenen Ports für HTTP und HTTPS, die IP des Servers bleibt verborgen, DDoS-Schutz ist im kostenlosen Plan enthalten.
- **Weniger Betrieb:** Zertifikate erneuert Cloudflare. Caddy und seine Konfiguration fallen weg.
- **Kosten:** Der kostenlose Plan reicht für unseren Umfang.
- **Gegen Möglichkeit 2:** D1 ist SQLite und kennt kein `SELECT … FOR UPDATE`. Die doppelte Absicherung aus ADR-002 würde so nicht mehr funktionieren. Wir müssten PostgreSQL trotzdem woanders betreiben, und Next.js braucht auf Workers einen eigenen Adapter. Das wäre ein Umbau der Architektur ohne Nutzen für eine Anforderung.

## Konsequenzen

- **Negativ:** Cloudflare ist eine US-Firma. Der Datenverkehr läuft über Cloudflare, gespeichert werden die Daten aber weiterhin nur auf dem Server in Deutschland. Für eine echte Nutzung braucht es einen Auftragsverarbeitungsvertrag mit Cloudflare.
- **Negativ:** Eine weitere Abhängigkeit. Fällt Cloudflare aus, ist die App nicht erreichbar, obwohl der Server läuft.
- **Positiv:** Der Uptime-Check aus `hosting.md` läuft unverändert über die öffentliche Adresse.
- **Folge für die Sicherheit:** Die App prüft den `Origin`-Header weiter selbst (CSRF-Schutz in `docs/architecture.md`). Cloudflare ersetzt diese Prüfung nicht.
