CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"created_by" text NOT NULL,
	"work_date" date NOT NULL,
	"description" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text,
	CONSTRAINT "booking_id_company_uq" UNIQUE("id","company_id"),
	CONSTRAINT "booking_duration_ck" CHECK ("booking"."duration_minutes" > 0 and "booking"."duration_minutes" % 15 = 0),
	CONSTRAINT "booking_description_ck" CHECK (length(trim("booking"."description")) > 0),
	CONSTRAINT "booking_cancel_reason_ck" CHECK (("booking"."cancelled_at" is null) = ("booking"."cancel_reason" is null))
);
--> statement-breakpoint
CREATE TABLE "booking_allocation" (
	"booking_id" uuid NOT NULL,
	"package_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"minutes" integer NOT NULL,
	CONSTRAINT "booking_allocation_booking_id_package_id_pk" PRIMARY KEY("booking_id","package_id"),
	CONSTRAINT "allocation_minutes_ck" CHECK ("booking_allocation"."minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "company" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"low_balance_warned_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "package" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"status" text NOT NULL,
	"total_minutes" integer NOT NULL,
	"remaining_minutes" integer DEFAULT 0 NOT NULL,
	"hourly_rate_cents" integer,
	"reject_reason" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	CONSTRAINT "package_id_company_uq" UNIQUE("id","company_id"),
	CONSTRAINT "package_status_ck" CHECK ("package"."status" in ('requested', 'open', 'paid', 'rejected')),
	CONSTRAINT "package_total_positive_ck" CHECK ("package"."total_minutes" > 0 and "package"."total_minutes" % 15 = 0),
	CONSTRAINT "package_remaining_range_ck" CHECK ("package"."remaining_minutes" between 0 and "package"."total_minutes"),
	CONSTRAINT "package_remaining_only_paid_ck" CHECK ("package"."status" = 'paid' or "package"."remaining_minutes" = 0),
	CONSTRAINT "package_rate_ck" CHECK ("package"."status" in ('requested', 'rejected') or "package"."hourly_rate_cents" > 0),
	CONSTRAINT "package_paid_at_ck" CHECK (("package"."status" = 'paid') = ("package"."paid_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"role" text DEFAULT 'customer' NOT NULL,
	"company_id" uuid,
	CONSTRAINT "user_role_ck" CHECK ("user"."role" in ('admin', 'customer')),
	CONSTRAINT "user_role_company_ck" CHECK (("user"."role" = 'admin') = ("user"."company_id" is null))
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_allocation" ADD CONSTRAINT "allocation_booking_fk" FOREIGN KEY ("booking_id","company_id") REFERENCES "public"."booking"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_allocation" ADD CONSTRAINT "allocation_package_fk" FOREIGN KEY ("package_id","company_id") REFERENCES "public"."package"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "package" ADD CONSTRAINT "package_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "booking_company_date_idx" ON "booking" USING btree ("company_id","work_date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "package_company_status_paid_idx" ON "package" USING btree ("company_id","status","paid_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_email_lower_uq" ON "user" USING btree (lower("email"));