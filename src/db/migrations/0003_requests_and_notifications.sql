CREATE TABLE "notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"href" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "work_request" DROP CONSTRAINT "work_request_status_ck";--> statement-breakpoint
ALTER TABLE "work_request" DROP CONSTRAINT "work_request_closed_ck";--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "overrun_reason" text;--> statement-breakpoint
ALTER TABLE "work_request" ADD COLUMN "planned_date" date;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notification_user_created_idx" ON "notification" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "work_request" ADD CONSTRAINT "work_request_planned_ck" CHECK ("work_request"."status" <> 'accepted' or "work_request"."planned_date" is not null);--> statement-breakpoint
ALTER TABLE "work_request" ADD CONSTRAINT "work_request_status_ck" CHECK ("work_request"."status" in ('open', 'accepted', 'done', 'declined'));--> statement-breakpoint
ALTER TABLE "work_request" ADD CONSTRAINT "work_request_closed_ck" CHECK (("work_request"."status" in ('open', 'accepted')) = ("work_request"."closed_at" is null));