CREATE TABLE "afora"."mascot_rewards" (
	"user_id" uuid NOT NULL,
	"source" text NOT NULL,
	"points" integer NOT NULL,
	CONSTRAINT "mascot_rewards_user_id_source_pk" PRIMARY KEY("user_id","source")
);
--> statement-breakpoint
ALTER TABLE "afora"."users" ADD COLUMN "mascot_config" jsonb;--> statement-breakpoint
ALTER TABLE "afora"."mascot_rewards" ADD CONSTRAINT "mascot_rewards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "afora"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE FUNCTION afora.award_mascot_task() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'completed' AND NEW.assignee_id IS NOT NULL THEN
    INSERT INTO afora.mascot_rewards(user_id, source, points)
    VALUES (NEW.assignee_id, 'task:' || NEW.id, NEW.points)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER mascot_task_reward AFTER INSERT OR UPDATE OF status ON afora.tasks
FOR EACH ROW EXECUTE FUNCTION afora.award_mascot_task();
--> statement-breakpoint
CREATE FUNCTION afora.award_mascot_quest() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.completed_at IS NOT NULL THEN
    INSERT INTO afora.mascot_rewards(user_id, source, points)
    VALUES (NEW.user_id, 'quest:' || NEW.day, 5)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER mascot_quest_reward AFTER INSERT OR UPDATE OF completed_at ON afora.daily_quests
FOR EACH ROW EXECUTE FUNCTION afora.award_mascot_quest();
--> statement-breakpoint
INSERT INTO afora.mascot_rewards(user_id, source, points)
SELECT assignee_id, 'task:' || id, points FROM afora.tasks
WHERE status = 'completed' AND assignee_id IS NOT NULL ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO afora.mascot_rewards(user_id, source, points)
SELECT user_id, 'quest:' || day, 5 FROM afora.daily_quests
WHERE completed_at IS NOT NULL ON CONFLICT DO NOTHING;
