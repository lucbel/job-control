-- Pay becomes a range (min–max). Existing single values are kept as min = max.
ALTER TABLE "job_process" DROP CONSTRAINT "job_process_compensation_matches_contract";--> statement-breakpoint
ALTER TABLE "job_process" ADD COLUMN "daily_rate_min" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "job_process" ADD COLUMN "daily_rate_max" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "job_process" ADD COLUMN "annual_gross_salary_min" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "job_process" ADD COLUMN "annual_gross_salary_max" numeric(12, 2);--> statement-breakpoint
UPDATE "job_process" SET "daily_rate_min" = "daily_rate", "daily_rate_max" = "daily_rate", "annual_gross_salary_min" = "annual_gross_salary", "annual_gross_salary_max" = "annual_gross_salary";--> statement-breakpoint
ALTER TABLE "job_process" DROP COLUMN "daily_rate";--> statement-breakpoint
ALTER TABLE "job_process" DROP COLUMN "annual_gross_salary";--> statement-breakpoint
ALTER TABLE "job_process" ADD CONSTRAINT "job_process_daily_rate_range" CHECK ("job_process"."daily_rate_min" IS NULL OR "job_process"."daily_rate_max" IS NULL OR "job_process"."daily_rate_max" >= "job_process"."daily_rate_min");--> statement-breakpoint
ALTER TABLE "job_process" ADD CONSTRAINT "job_process_annual_gross_salary_range" CHECK ("job_process"."annual_gross_salary_min" IS NULL OR "job_process"."annual_gross_salary_max" IS NULL OR "job_process"."annual_gross_salary_max" >= "job_process"."annual_gross_salary_min");--> statement-breakpoint
ALTER TABLE "job_process" ADD CONSTRAINT "job_process_compensation_matches_contract" CHECK (("job_process"."contract_type" = 'freelance' AND "job_process"."annual_gross_salary_min" IS NULL AND "job_process"."annual_gross_salary_max" IS NULL) OR ("job_process"."contract_type" = 'contract' AND "job_process"."daily_rate_min" IS NULL AND "job_process"."daily_rate_max" IS NULL));
