CREATE TABLE "afora"."daily_quests" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"dismissed_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"good_things" text[],
	"bad_things" text[],
	CONSTRAINT "daily_quests_pk" PRIMARY KEY("user_id","day"),
	CONSTRAINT "daily_quests_answers_check" CHECK (("afora"."daily_quests"."completed_at" IS NULL AND "afora"."daily_quests"."good_things" IS NULL AND "afora"."daily_quests"."bad_things" IS NULL) OR ("afora"."daily_quests"."completed_at" IS NOT NULL AND "afora"."daily_quests"."good_things" IS NOT NULL AND "afora"."daily_quests"."bad_things" IS NOT NULL AND cardinality("afora"."daily_quests"."good_things") = 3 AND cardinality("afora"."daily_quests"."bad_things") = 3))
);
--> statement-breakpoint
ALTER TABLE "afora"."daily_quests" ADD CONSTRAINT "daily_quests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "afora"."users"("id") ON DELETE cascade ON UPDATE no action;