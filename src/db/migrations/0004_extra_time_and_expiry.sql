CREATE TABLE "work_request_extra" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_request_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"minutes" integer NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'proposed' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "work_request_extra_status_ck" CHECK ("work_request_extra"."status" in ('proposed', 'approved', 'declined')),
	CONSTRAINT "work_request_extra_minutes_ck" CHECK ("work_request_extra"."minutes" > 0 and "work_request_extra"."minutes" % 15 = 0),
	CONSTRAINT "work_request_extra_reason_ck" CHECK (length(trim("work_request_extra"."reason")) > 0),
	CONSTRAINT "work_request_extra_decided_ck" CHECK (("work_request_extra"."status" = 'proposed') = ("work_request_extra"."decided_at" is null))
);
--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "work_request_id" uuid;--> statement-breakpoint
ALTER TABLE "package" ADD COLUMN "expires_on" date;--> statement-breakpoint
ALTER TABLE "package" ADD COLUMN "extension_reason" text;--> statement-breakpoint
ALTER TABLE "package" ADD COLUMN "expiry_notice" integer;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "invite_failed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "work_request" ADD CONSTRAINT "work_request_id_company_uq" UNIQUE("id","company_id");--> statement-breakpoint
ALTER TABLE "work_request_extra" ADD CONSTRAINT "work_request_extra_request_fk" FOREIGN KEY ("work_request_id","company_id") REFERENCES "public"."work_request"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "work_request_extra_request_idx" ON "work_request_extra" USING btree ("work_request_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "work_request_extra_open_uq" ON "work_request_extra" USING btree ("work_request_id") WHERE "work_request_extra"."status" = 'proposed';--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_work_request_fk" FOREIGN KEY ("work_request_id","company_id") REFERENCES "public"."work_request"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "booking_work_request_idx" ON "booking" USING btree ("work_request_id");--> statement-breakpoint
-- Schon bezahlte Stunden gelten ebenfalls 24 Monate ab dem Tag der Zahlung
UPDATE "package" SET "expires_on" = ((("paid_at" AT TIME ZONE 'Europe/Vienna')::date) + interval '24 months')::date WHERE "status" = 'paid';--> statement-breakpoint
ALTER TABLE "package" ADD CONSTRAINT "package_expires_ck" CHECK (("package"."status" = 'paid') = ("package"."expires_on" is not null));--> statement-breakpoint
ALTER TABLE "package" ADD CONSTRAINT "package_expiry_notice_ck" CHECK ("package"."expiry_notice" in (90, 30, 0));