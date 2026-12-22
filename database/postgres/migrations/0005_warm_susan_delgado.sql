CREATE TABLE "afora"."group_meetings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"duration_minutes" integer NOT NULL,
	"recurrence" text NOT NULL,
	"prompts" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "afora"."meeting_check_ins" (
	"meeting_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"occurrence" timestamp with time zone NOT NULL,
	"answers" jsonb NOT NULL,
	CONSTRAINT "meeting_check_ins_meeting_id_user_id_occurrence_pk" PRIMARY KEY("meeting_id","user_id","occurrence")
);
--> statement-breakpoint
ALTER TABLE "afora"."group_meetings" ADD CONSTRAINT "group_meetings_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "afora"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "afora"."meeting_check_ins" ADD CONSTRAINT "meeting_check_ins_meeting_id_group_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "afora"."group_meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "afora"."meeting_check_ins" ADD CONSTRAINT "meeting_check_ins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "afora"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "group_meetings_group_idx" ON "afora"."group_meetings" USING btree ("group_id");