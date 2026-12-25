CREATE OR REPLACE FUNCTION afora.award_mascot_quest() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.completed_at IS NOT NULL THEN
    INSERT INTO afora.mascot_rewards(user_id, source, points)
    VALUES (NEW.user_id, 'quest:' || NEW.day, 10)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
UPDATE afora.mascot_rewards
SET points = 10
WHERE source LIKE 'quest:%' AND points = 5;
