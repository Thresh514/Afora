CREATE TABLE "afora"."career_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_slug" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"affiliation" text,
	"portfolio_url" text,
	"linkedin_url" text,
	"other_links" text,
	"note" text,
	"resume_object_id" uuid,
	"resume_filename" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "career_applications_job_slug_email_key" UNIQUE("job_slug","email")
);
--> statement-breakpoint
ALTER TABLE "afora"."career_applications" ADD CONSTRAINT "career_applications_resume_object_id_fkey" FOREIGN KEY ("resume_object_id") REFERENCES "afora"."storage_objects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "career_applications_job_slug_idx" ON "afora"."career_applications" USING btree ("job_slug");