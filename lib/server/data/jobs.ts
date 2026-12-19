import "server-only";
import { and, eq, inArray, isNotNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getNeonDb } from "@/lib/neon/db";
import { jobRuns, stages, tasks, teams } from "@/database/postgres/drizzle-schema";
export async function listDeadlineReminderTasks(today: string, tomorrow: string) {
  return getNeonDb()
    .select({
      id: tasks.id,
      title: tasks.title,
      assigneeId: tasks.assigneeId,
      teamId: stages.teamId,
      stageId: stages.id,
      groupId: teams.groupId,
      teamTitle: teams.title,
      softDeadline: tasks.softDeadline,
      hardDeadline: tasks.hardDeadline,
    })
    .from(tasks)
    .innerJoin(stages, eq(tasks.stageId, stages.id))
    .innerJoin(teams, eq(stages.teamId, teams.id))
    .where(
      and(
        eq(stages.sourceMissing, false),
        isNotNull(tasks.assigneeId),
        ne(tasks.status, "available"),
        ne(tasks.status, "completed"),
        or(
          inArray(tasks.softDeadline, [today, tomorrow]),
          inArray(tasks.hardDeadline, [today, tomorrow])
        )
      )
    );
}
export async function reclaimOverdueTasks(
  executedBy: string,
  current: string,
  today: string,
  grace: string,
  groupIds?: string[]
) {
  const db = getNeonDb();
  return db.transaction(async (tx) => {
    const overdueTask = alias(tasks, "overdue_task");
    const list = await tx
      .select({
        id: overdueTask.id,
        title: overdueTask.title,
        assigneeId: overdueTask.assigneeId,
        teamId: stages.teamId,
        stageId: stages.id,
        groupId: teams.groupId,
        softDeadline: overdueTask.softDeadline,
      })
      .from(overdueTask)
      .innerJoin(stages, eq(overdueTask.stageId, stages.id))
      .innerJoin(teams, eq(stages.teamId, teams.id))
      .where(
        and(
          eq(stages.sourceMissing, false),
          isNotNull(overdueTask.assigneeId),
          ne(overdueTask.status, "available"),
          ne(overdueTask.status, "completed"),
          lte(overdueTask.softDeadline, today),
          eq(overdueTask.canBeReassigned, true),
          or(sql`${overdueTask.assignedAt} IS NULL`, lt(overdueTask.assignedAt, grace)),
          groupIds ? inArray(teams.groupId, groupIds) : undefined
        )
      )
      .limit(100)
      .for("update", { of: overdueTask, skipLocked: true });
    if (list.length) {
      await tx
        .update(tasks)
        .set({
          assigneeId: null,
          status: "available",
          progress: 0,
          assignedAt: null,
          completedAt: null,
          autoDroppedAt: current,
          updatedAt: current,
        })
        .where(
          inArray(
            tasks.id,
            list.map((t) => t.id)
          )
        );
      await tx.insert(jobRuns).values({
        functionName: "autoDropOverdueTasks",
        executedAt: current,
        executedBy,
        status: "success",
        tasksProcessed: list.length,
        taskDetails: list,
      });
    }
    return { success: true, tasksProcessed: list.length, executedAt: current, tasks: list };
  });
}
