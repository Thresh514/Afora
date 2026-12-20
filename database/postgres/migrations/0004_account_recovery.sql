ALTER TABLE "afora"."auth_recovery_codes" ADD COLUMN "failed_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "afora"."auth_recovery_codes" ADD COLUMN "attempt_window_started_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "auth_recovery_codes_sha256_idx" ON "afora"."auth_recovery_codes" USING btree ("code_hash") WHERE hash_scheme = 'sha256';