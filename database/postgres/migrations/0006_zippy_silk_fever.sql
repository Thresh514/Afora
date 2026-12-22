ALTER TABLE "afora"."group_meetings" ADD COLUMN "team_id" uuid;--> statement-breakpoint
ALTER TABLE "afora"."group_meetings" ADD COLUMN "scope_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "afora"."meeting_check_ins" ADD COLUMN "scope_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "afora"."meeting_check_ins" DROP CONSTRAINT "meeting_check_ins_meeting_id_user_id_occurrence_pk";--> statement-breakpoint
ALTER TABLE "afora"."meeting_check_ins" ADD CONSTRAINT "meeting_check_ins_scope_pk" PRIMARY KEY("meeting_id","user_id","occurrence","scope_version");--> statement-breakpoint
ALTER TABLE "afora"."group_meetings" ADD CONSTRAINT "group_meetings_team_group_fk" FOREIGN KEY ("team_id","group_id") REFERENCES "afora"."teams"("id","group_id") ON DELETE cascade ON UPDATE no action;
