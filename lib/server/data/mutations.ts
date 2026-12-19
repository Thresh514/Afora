import "server-only";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import { now } from "./workspace";
import {
  groupMemberships,
  teamAssignments,
  teams,
  stages,
  tasks,
  taskComments,
  taskSubmissions,
  taskAttachments,
  teamAnalyses,
  teamCompatibilityScores,
  legacyScores,
} from "@/database/postgres/drizzle-schema";
export type Tx = Parameters<Parameters<ReturnType<typeof getNeonDb>["transaction"]>[0]>[0];
export async function removeTasks(tx: Tx, ids: string[]) {
  if (!ids.length) return;
  await tx.delete(taskComments).where(inArray(taskComments.taskId, ids));
  await tx.delete(taskSubmissions).where(inArray(taskSubmissions.taskId, ids));
  await tx.delete(taskAttachments).where(inArray(taskAttachments.taskId, ids));
  await tx.delete(tasks).where(inArray(tasks.id, ids));
}

export async function removeStages(tx: Tx, ids: string[]) {
  if (!ids.length) return;
  const children = await tx.select({ id: tasks.id }).from(tasks).where(inArray(tasks.stageId, ids));
  await removeTasks(
    tx,
    children.map((t) => t.id)
  );
  await tx.delete(stages).where(inArray(stages.id, ids));
}

export async function removeTeam(tx: Tx, id: string) {
  const children = await tx.select({ id: stages.id }).from(stages).where(eq(stages.teamId, id));
  await removeStages(
    tx,
    children.map((s) => s.id)
  );
  await tx.delete(teamAssignments).where(eq(teamAssignments.teamId, id));
  await tx.delete(teamAnalyses).where(eq(teamAnalyses.teamId, id));
  await tx.delete(teamCompatibilityScores).where(eq(teamCompatibilityScores.teamId, id));
  await tx.update(legacyScores).set({ teamId: null }).where(eq(legacyScores.teamId, id));
  await tx.delete(teams).where(eq(teams.id, id));
}

export async function lockTeam(tx: Tx, teamId: string) {
  await tx.execute(sql`SELECT id FROM afora.teams WHERE id=${teamId} FOR UPDATE`);
}

export async function addTeamAssignment(
  tx: Tx,
  teamId: string,
  groupId: string,
  membershipId: string
) {
  await lockTeam(tx, teamId);
  const team = await tx.query.teams.findFirst({ where: eq(teams.id, teamId) });
  if (!team) throw new Error("Team not found");
  const existing = await tx.query.teamAssignments.findMany({
    where: eq(teamAssignments.teamId, teamId),
  });
  if (existing.some((assignment) => assignment.membershipId === membershipId)) return;
  const capacity = team.teamSize || 3;
  if (existing.length >= capacity)
    throw new Error(`Team is full (${existing.length}/${capacity} members)`);
  await tx.insert(teamAssignments).values({ teamId, groupId, membershipId });
}

export async function replaceTeamMembers(
  tx: Tx,
  teamId: string,
  groupId: string,
  membershipIds: string[]
) {
  await lockTeam(tx, teamId);
  const list = await tx.query.teamAssignments.findMany({
    where: eq(teamAssignments.teamId, teamId),
  });
  const remove = list
    .filter((a) => !membershipIds.includes(a.membershipId))
    .map((a) => a.membershipId);
  if (remove.length) {
    const leaving = await tx
      .select({ userId: groupMemberships.userId })
      .from(groupMemberships)
      .where(inArray(groupMemberships.id, remove));
    const activeStages = await tx
      .select({ id: stages.id })
      .from(stages)
      .where(and(eq(stages.teamId, teamId), eq(stages.sourceMissing, false)));
    if (activeStages.length && leaving.length)
      await tx
        .update(tasks)
        .set({
          assigneeId: null,
          status: "available",
          progress: 0,
          assignedAt: null,
          completedAt: null,
          updatedAt: now(),
        })
        .where(
          and(
            inArray(
              tasks.stageId,
              activeStages.map((s) => s.id)
            ),
            inArray(
              tasks.assigneeId,
              leaving.map((p) => p.userId)
            ),
            ne(tasks.status, "completed")
          )
        );
    await tx
      .delete(teamAssignments)
      .where(
        and(eq(teamAssignments.teamId, teamId), inArray(teamAssignments.membershipId, remove))
      );
  }
  if (membershipIds.length)
    await tx
      .insert(teamAssignments)
      .values(membershipIds.map((membershipId) => ({ teamId, groupId, membershipId })))
      .onConflictDoNothing();
}
