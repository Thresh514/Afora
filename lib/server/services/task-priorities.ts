import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { taskPriorities, users } from "@/database/postgres/drizzle-schema";
import { getNeonDb } from "@/lib/neon/db";
import { compareTasks, taskPriority } from "@/lib/task-priority";
import { requireUser } from "../authorization";
import { listUserIncompleteTaskRows } from "../data/tasks";
import { perform } from "./shared";

export async function setTaskPriority(taskId: string, priority: number, beforeId?: string) {
  return perform(async () => {
    const actor = await requireUser();
    const value = z.number().int().min(0).max(3).parse(priority);
    const selected = value < 2 ? 0 : 2;
    await getNeonDb().transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, actor.id)).for("update");
      const rows = await listUserIncompleteTaskRows(actor.id, tx);
      const all = rows.map(({ task, preference }) => ({
        id: task.id,
        title: task.title,
        hard_deadline: task.hardDeadline || "",
        soft_deadline: task.softDeadline || "",
        priority: preference?.priority,
        priorityRank: preference?.rank,
      }));
      const task = all.find((row) => row.id === taskId);
      if (!task) throw new Error("Task is unavailable");
      if (beforeId === taskId) return;
      const destination = all
        .filter((row) => row.id !== taskId && taskPriority(row) === selected)
        .sort(compareTasks);
      const index = beforeId ? destination.findIndex((row) => row.id === beforeId) : -1;
      destination.splice(index === -1 ? destination.length : index, 0, task);
      await tx
        .insert(taskPriorities)
        .values(
          destination.map((row, rank) => ({
            userId: actor.id,
            taskId: row.id,
            priority: row.id === taskId ? selected : (row.priority ?? null),
            rank,
          }))
        )
        .onConflictDoUpdate({
          target: [taskPriorities.userId, taskPriorities.taskId],
          set: { priority: sql`excluded.priority`, rank: sql`excluded.rank` },
        });
    });
    return {};
  });
}
