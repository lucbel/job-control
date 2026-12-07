CREATE TYPE "public"."attachment_kind" AS ENUM('cv', 'cover_letter', 'job_description', 'other');--> statement-breakpoint
CREATE TYPE "public"."contract_time_type" AS ENUM('full_time', 'partial');--> statement-breakpoint
CREATE TYPE "public"."contract_type" AS ENUM('freelance', 'contract');--> statement-breakpoint
CREATE TYPE "public"."feedback_source" AS ENUM('company', 'recruiter', 'own');--> statement-breakpoint
CREATE TYPE "public"."interview_format" AS ENUM('video', 'phone', 'on_site');--> statement-breakpoint
CREATE TYPE "public"."interview_result" AS ENUM('pending', 'passed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."interview_type" AS ENUM('screening', 'technical', 'take_home', 'manager', 'culture', 'final');--> statement-breakpoint
CREATE TYPE "public"."process_status" AS ENUM('saved', 'applied', 'in_review', 'interviewing', 'technical_test', 'offer_received', 'negotiating', 'hired', 'rejected', 'withdrawn', 'offer_closed');--> statement-breakpoint
CREATE TYPE "public"."wfh_policy" AS ENUM('remote', 'hybrid', 'on_site');--> statement-breakpoint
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
CREATE TABLE "attachment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"process_id" uuid NOT NULL,
	"kind" "attachment_kind" NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage_path" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"website" text,
	"industry" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"company_id" uuid NOT NULL,
	"name" text NOT NULL,
	"role" text,
	"email" text,
	"phone" text,
	"linkedin_url" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"process_id" uuid NOT NULL,
	"interview_id" uuid,
	"received_at" date NOT NULL,
	"source" "feedback_source" NOT NULL,
	"body" text NOT NULL,
	"rating" smallint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_rating_range" CHECK ("feedback"."rating" IS NULL OR ("feedback"."rating" BETWEEN 1 AND 5))
);
--> statement-breakpoint
CREATE TABLE "interview" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"process_id" uuid NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"duration_minutes" smallint,
	"type" "interview_type" NOT NULL,
	"round" smallint,
	"format" "interview_format" DEFAULT 'video' NOT NULL,
	"location" text,
	"interviewers" text,
	"preparation" text,
	"result" "interview_result" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_process" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"company_id" uuid NOT NULL,
	"title" text NOT NULL,
	"offer_url" text,
	"source" text,
	"status" "process_status" DEFAULT 'saved' NOT NULL,
	"contract_type" "contract_type" NOT NULL,
	"contract_time_type" "contract_time_type" DEFAULT 'full_time' NOT NULL,
	"wfh_policy" "wfh_policy" NOT NULL,
	"on_site_days_per_week" smallint,
	"location" text,
	"daily_rate" numeric(12, 2),
	"annual_gross_salary" numeric(12, 2),
	"currency" text DEFAULT 'EUR' NOT NULL,
	"contract_start_date" date,
	"contract_end_date" date,
	"applied_at" date,
	"deadline" date,
	"priority" smallint,
	"interest" smallint,
	"description" text,
	"notes" text,
	"archived" boolean DEFAULT false NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_process_compensation_matches_contract" CHECK (("job_process"."contract_type" = 'freelance' AND "job_process"."annual_gross_salary" IS NULL) OR ("job_process"."contract_type" = 'contract' AND "job_process"."daily_rate" IS NULL)),
	CONSTRAINT "job_process_on_site_days_range" CHECK ("job_process"."on_site_days_per_week" IS NULL OR ("job_process"."on_site_days_per_week" BETWEEN 0 AND 7)),
	CONSTRAINT "job_process_priority_range" CHECK ("job_process"."priority" IS NULL OR ("job_process"."priority" BETWEEN 1 AND 5)),
	CONSTRAINT "job_process_interest_range" CHECK ("job_process"."interest" IS NULL OR ("job_process"."interest" BETWEEN 1 AND 5)),
	CONSTRAINT "job_process_contract_dates" CHECK ("job_process"."contract_start_date" IS NULL OR "job_process"."contract_end_date" IS NULL OR "job_process"."contract_end_date" >= "job_process"."contract_start_date")
);
--> statement-breakpoint
CREATE TABLE "process_contact" (
	"process_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" text,
	CONSTRAINT "process_contact_process_id_contact_id_pk" PRIMARY KEY("process_id","contact_id")
);
--> statement-breakpoint
CREATE TABLE "process_status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"process_id" uuid NOT NULL,
	"from_status" "process_status",
	"to_status" "process_status" NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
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
	"impersonated_by" text,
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
	"role" text DEFAULT 'user',
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp with time zone,
	"default_currency" text DEFAULT 'EUR' NOT NULL,
	"billable_days_per_year" integer DEFAULT 220 NOT NULL,
	"terms_accepted_at" timestamp with time zone,
	CONSTRAINT "user_email_unique" UNIQUE("email")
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
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_process_id_job_process_id_fk" FOREIGN KEY ("process_id") REFERENCES "public"."job_process"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company" ADD CONSTRAINT "company_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact" ADD CONSTRAINT "contact_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact" ADD CONSTRAINT "contact_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_process_id_job_process_id_fk" FOREIGN KEY ("process_id") REFERENCES "public"."job_process"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_interview_id_interview_id_fk" FOREIGN KEY ("interview_id") REFERENCES "public"."interview"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview" ADD CONSTRAINT "interview_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview" ADD CONSTRAINT "interview_process_id_job_process_id_fk" FOREIGN KEY ("process_id") REFERENCES "public"."job_process"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_process" ADD CONSTRAINT "job_process_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_process" ADD CONSTRAINT "job_process_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_contact" ADD CONSTRAINT "process_contact_process_id_job_process_id_fk" FOREIGN KEY ("process_id") REFERENCES "public"."job_process"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_contact" ADD CONSTRAINT "process_contact_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_contact" ADD CONSTRAINT "process_contact_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_status_history" ADD CONSTRAINT "process_status_history_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_status_history" ADD CONSTRAINT "process_status_history_process_id_job_process_id_fk" FOREIGN KEY ("process_id") REFERENCES "public"."job_process"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "attachment_process_idx" ON "attachment" USING btree ("process_id");--> statement-breakpoint
CREATE INDEX "attachment_user_idx" ON "attachment" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "company_user_id_idx" ON "company" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "contact_company_idx" ON "contact" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "feedback_process_idx" ON "feedback" USING btree ("process_id");--> statement-breakpoint
CREATE INDEX "interview_process_idx" ON "interview" USING btree ("process_id");--> statement-breakpoint
CREATE INDEX "interview_user_scheduled_idx" ON "interview" USING btree ("user_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "job_process_user_status_idx" ON "job_process" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "job_process_company_idx" ON "job_process" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "process_status_history_process_idx" ON "process_status_history" USING btree ("process_id");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");