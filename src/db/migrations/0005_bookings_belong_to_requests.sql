-- Bisher zeigte die Anfrage auf ihre eine Buchung, jetzt zeigt jede Buchung auf ihre Anfrage
UPDATE "booking" b SET "work_request_id" = r."id" FROM "work_request" r WHERE r."booking_id" = b."id";--> statement-breakpoint
-- Zeit über der Schätzung wurde nach der alten Regel mit Grund gebucht. Sie bleibt als zusätzliche Zeit erhalten.
INSERT INTO "work_request_extra" ("work_request_id", "company_id", "minutes", "reason", "status", "created_at", "decided_at")
SELECT r."id", r."company_id", b."duration_minutes" - r."estimated_minutes", b."overrun_reason", 'approved', b."created_at", b."created_at"
FROM "booking" b JOIN "work_request" r ON r."booking_id" = b."id"
WHERE b."overrun_reason" IS NOT NULL AND b."duration_minutes" > r."estimated_minutes";--> statement-breakpoint
ALTER TABLE "work_request" DROP CONSTRAINT "work_request_done_ck";--> statement-breakpoint
ALTER TABLE "work_request" DROP CONSTRAINT "work_request_booking_fk";
--> statement-breakpoint
DROP INDEX "work_request_booking_uq";--> statement-breakpoint
ALTER TABLE "booking" DROP COLUMN "overrun_reason";--> statement-breakpoint
ALTER TABLE "work_request" DROP COLUMN "booking_id";