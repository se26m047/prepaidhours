CREATE TABLE "work_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"requested_by" text NOT NULL,
	"description" text NOT NULL,
	"wanted_date" date NOT NULL,
	"estimated_minutes" integer NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"booking_id" uuid,
	"decline_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "work_request_status_ck" CHECK ("work_request"."status" in ('open', 'done', 'declined')),
	CONSTRAINT "work_request_estimate_ck" CHECK ("work_request"."estimated_minutes" > 0 and "work_request"."estimated_minutes" % 15 = 0),
	CONSTRAINT "work_request_description_ck" CHECK (length(trim("work_request"."description")) > 0),
	CONSTRAINT "work_request_done_ck" CHECK (("work_request"."status" = 'done') = ("work_request"."booking_id" is not null)),
	CONSTRAINT "work_request_declined_ck" CHECK (("work_request"."status" = 'declined') = ("work_request"."decline_reason" is not null)),
	CONSTRAINT "work_request_closed_ck" CHECK (("work_request"."status" = 'open') = ("work_request"."closed_at" is null))
);
--> statement-breakpoint
ALTER TABLE "work_request" ADD CONSTRAINT "work_request_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_request" ADD CONSTRAINT "work_request_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_request" ADD CONSTRAINT "work_request_booking_fk" FOREIGN KEY ("booking_id","company_id") REFERENCES "public"."booking"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "work_request_status_created_idx" ON "work_request" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "work_request_company_status_idx" ON "work_request" USING btree ("company_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "work_request_booking_uq" ON "work_request" USING btree ("booking_id");