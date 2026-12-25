CREATE TABLE "afora"."task_priorities" (
	"user_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"priority" integer,
	"rank" integer NOT NULL,
	CONSTRAINT "task_priorities_pk" PRIMARY KEY("user_id","task_id"),
	CONSTRAINT "task_priorities_priority_check" CHECK ("afora"."task_priorities"."priority" BETWEEN 0 AND 3),
	CONSTRAINT "task_priorities_rank_check" CHECK ("afora"."task_priorities"."rank" >= 0)
);
--> statement-breakpoint
ALTER TABLE "afora"."task_priorities" ADD CONSTRAINT "task_priorities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "afora"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "afora"."task_priorities" ADD CONSTRAINT "task_priorities_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "afora"."tasks"("id") ON DELETE cascade ON UPDATE no action;