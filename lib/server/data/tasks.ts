import "server-only";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import {
  groups,
  groupMemberships,
  teams,
  teamAssignments,
  stages,
  tasks,
  taskPriorities,
  taskComments,
  taskSubmissions,
  users,
} from "@/database/postgres/drizzle-schema";
import { lockTeam, removeStages, removeTasks, type Tx } from "./mutations";

type TaskFields = Omit<typeof tasks.$inferInsert, "stageId" | "position">;
type TaskStatus = (typeof tasks.$inferSelect)["status"];

export async function appendGeneratedStages(
  teamId: string,
  generated: { title: string; tasks: TaskFields[] }[]
) {
  return getNeonDb().transaction(async (tx) => {
    await lockTeam(tx, teamId);
    const existing = await tx.query.stages.findMany({
      where: and(eq(stages.teamId, teamId), eq(stages.sourceMissing, false)),
    });
    let position = Math.max(-1, ...existing.map((s) => s.position ?? -1)) + 1;
    const created: {
      id: string;
      title: string;
      assigneeId: string | null;
      stageId: string;
    }[] = [];
    for (const stage of generated) {
      const [row] = await tx
        .insert(stages)
        .values({ teamId, title: stage.title, position: position++ })
        .returning();
      if (stage.tasks.length) {
        const inserted = await tx
          .insert(tasks)
          .values(stage.tasks.map((task, index) => ({ ...task, stageId: row.id, position: index })))
          .returning({
            id: tasks.id,
            title: tasks.title,
            assigneeId: tasks.assigneeId,
            stageId: tasks.stageId,
          });
        created.push(...inserted);
      }
    }
    return created;
  });
}
export async function replaceStages(
  teamId: string,
  updates: { id: string; title: string; order: number }[],
  deleteIds: string[]
) {
  await getNeonDb().transaction(async (tx) => {
    await lockTeam(tx, teamId);
    const current = await tx.query.stages.findMany({
      where: and(eq(stages.teamId, teamId), eq(stages.sourceMissing, false)),
    });
    const ids = deleteIds
      .map((id) => current.find((s) => s.id === id)?.id)
      .filter((id): id is string => !!id);
    if (ids.length !== deleteIds.length) throw new Error("Stage to delete was not found");
    await removeStages(tx, ids);
    const remaining = current.filter((s) => !ids.includes(s.id));
    const entries = remaining.map((s) => {
      const update = updates.find((v) => v.id === s.id);
      return {
        id: s.id,
        title: update ? update.title : s.title || "",
        position: update ? update.order : s.position || 0,
      };
    });
    const fresh = updates.filter((u) => u.id === "-1");
    if (updates.some((u) => u.id !== "-1" && !remaining.some((s) => s.id === u.id)))
      throw new Error("Invalid stage update");
    const all = [...entries.map((e) => e.position), ...fresh.map((e) => e.order)];
    if (new Set(all).size !== all.length || all.some((p) => p < 0 || !Number.isInteger(p)))
      throw new Error("Invalid stage ordering");
    const offset = Math.max(0, ...all, ...remaining.map((s) => s.position || 0)) + 1;
    if (remaining.length)
      await tx
        .update(stages)
        .set({ position: sql`${stages.position} + ${offset}` })
        .where(
          inArray(
            stages.id,
            remaining.map((s) => s.id)
          )
        );
    for (const entry of entries)
      await tx
        .update(stages)
        .set({ position: entry.position, title: entry.title })
        .where(eq(stages.id, entry.id));
    if (fresh.length)
      await tx
        .insert(stages)
        .values(fresh.map((u) => ({ teamId, title: u.title, position: u.order })));
  });
}
export async function insertTask(stageId: string, fields: TaskFields) {
  return getNeonDb().transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM afora.stages WHERE id=${stageId} FOR UPDATE`);
    const [existing] = await tx
      .select({ max: sql<number>`coalesce(max(${tasks.position}),-1)` })
      .from(tasks)
      .where(eq(tasks.stageId, stageId));
    const [task] = await tx
      .insert(tasks)
      .values({ ...fields, stageId, position: Number(existing.max) + 1 })
      .returning();
    return task;
  });
}
export async function deleteTaskRows(taskId: string, expectedAssigneeId?: string) {
  return getNeonDb().transaction(async (tx) => {
    const [row] = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(
          eq(tasks.id, taskId),
          expectedAssigneeId ? eq(tasks.assigneeId, expectedAssigneeId) : undefined
        )
      )
      .for("update");
    if (!row) return false;
    await removeTasks(tx, [taskId]);
    return true;
  });
}

type TaskExpectation = {
  assigneeId?: string;
  status?: TaskStatus;
  notStatus?: TaskStatus;
  participant?: { teamId: string; userId: string };
};
export async function patchTask(
  taskId: string,
  fields: Partial<TaskFields>,
  expected: TaskExpectation = {}
) {
  const update = async (db: Tx | ReturnType<typeof getNeonDb>) => {
    const [row] = await db
      .update(tasks)
      .set(fields)
      .where(
        and(
          eq(tasks.id, taskId),
          expected.assigneeId ? eq(tasks.assigneeId, expected.assigneeId) : undefined,
          expected.status ? eq(tasks.status, expected.status) : undefined,
          expected.notStatus ? ne(tasks.status, expected.notStatus) : undefined
        )
      )
      .returning({ id: tasks.id, points: tasks.points });
    return row;
  };
  const participant = expected.participant;
  if (!participant) return update(getNeonDb());
  return getNeonDb().transaction(async (tx) => {
    // Membership removal uses the same Team lock and releases its open tasks.
    await lockTeam(tx, participant.teamId);
    const [assignment] = await tx
      .select({ id: teamAssignments.membershipId })
      .from(teamAssignments)
      .innerJoin(groupMemberships, eq(teamAssignments.membershipId, groupMemberships.id))
      .where(
        and(
          eq(teamAssignments.teamId, participant.teamId),
          eq(groupMemberships.userId, participant.userId)
        )
      )
      .limit(1);
    if (!assignment) throw new Error("Assignee must be a team participant");
    return update(tx);
  });
}
export async function insertComment(fields: typeof taskComments.$inferInsert) {
  await getNeonDb().insert(taskComments).values(fields);
}
export async function insertSubmission(fields: typeof taskSubmissions.$inferInsert) {
  const [row] = await getNeonDb().insert(taskSubmissions).values(fields).returning();
  return row;
}
export async function listSubmissions(taskId: string) {
  return getNeonDb()
    .select({ submission: taskSubmissions, email: users.email })
    .from(taskSubmissions)
    .leftJoin(users, eq(taskSubmissions.authorId, users.id))
    .where(eq(taskSubmissions.taskId, taskId))
    .orderBy(desc(taskSubmissions.submittedAt));
}
export async function listUserIncompleteTaskRows(
  userId: string,
  db: Tx | ReturnType<typeof getNeonDb> = getNeonDb()
) {
  return db
    .select({ task: tasks, stage: stages, team: teams, group: groups, preference: taskPriorities })
    .from(tasks)
    .leftJoin(
      taskPriorities,
      and(eq(taskPriorities.taskId, tasks.id), eq(taskPriorities.userId, userId))
    )
    .innerJoin(stages, eq(tasks.stageId, stages.id))
    .innerJoin(teams, eq(stages.teamId, teams.id))
    .innerJoin(groups, eq(teams.groupId, groups.id))
    .innerJoin(
      groupMemberships,
      and(eq(groupMemberships.groupId, groups.id), eq(groupMemberships.userId, userId))
    )
    .innerJoin(
      teamAssignments,
      and(
        eq(teamAssignments.teamId, teams.id),
        eq(teamAssignments.membershipId, groupMemberships.id)
      )
    )
    .where(
      and(
        eq(tasks.assigneeId, userId),
        eq(stages.sourceMissing, false),
        ne(tasks.status, "completed")
      )
    )
    .orderBy(asc(tasks.hardDeadline));
}
