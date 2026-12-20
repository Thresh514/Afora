import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import {
  groups,
  groupMemberships,
  teams,
  teamAssignments,
  teamCompatibilityScores,
  tasks,
  stages,
} from "@/database/postgres/drizzle-schema";
import { removeTeam } from "./mutations";
import { now } from "./workspace";

export async function insertGroup(title: string, description: string, creatorId: string) {
  return getNeonDb().transaction(async (tx) => {
    const [group] = await tx.insert(groups).values({ title, description }).returning();
    await tx
      .insert(groupMemberships)
      .values({ groupId: group.id, userId: creatorId, role: "admin", joinedAt: now() });
    return group;
  });
}
export async function deleteGroup(groupId: string) {
  await getNeonDb().transaction(async (tx) => {
    const list = await tx.query.teams.findMany({ where: eq(teams.groupId, groupId) });
    for (const team of list) await removeTeam(tx, team.id);
    await tx.delete(teamCompatibilityScores).where(eq(teamCompatibilityScores.groupId, groupId));
    await tx.delete(groupMemberships).where(eq(groupMemberships.groupId, groupId));
    await tx.delete(groups).where(eq(groups.id, groupId));
  });
}
export async function deleteMembership(membershipId: string, groupId: string, userId: string) {
  await getNeonDb().transaction(async (tx) => {
    const groupTeams = await tx.query.teams.findMany({ where: eq(teams.groupId, groupId) });
    const teamIds = groupTeams.map((team) => team.id);
    if (teamIds.length) {
      const groupStages = await tx.query.stages.findMany({
        where: inArray(stages.teamId, teamIds),
      });
      const stageIds = groupStages.map((stage) => stage.id);
      if (stageIds.length) {
        await tx
          .update(tasks)
          .set({
            assigneeId: null,
            assignedAt: null,
            status: "available",
            progress: 0,
            completedAt: null,
          })
          .where(and(inArray(tasks.stageId, stageIds), eq(tasks.assigneeId, userId)));
      }
      await tx
        .delete(teamAssignments)
        .where(
          and(eq(teamAssignments.membershipId, membershipId), eq(teamAssignments.groupId, groupId))
        );
    }
    await tx.delete(groupMemberships).where(eq(groupMemberships.id, membershipId));
  });
}
export async function insertMembership(groupId: string, userId: string, role: "admin" | "member") {
  await getNeonDb()
    .insert(groupMemberships)
    .values({ groupId, userId, role, joinedAt: now() })
    .onConflictDoNothing();
}
export async function updateMembership(
  id: string,
  changes: Partial<typeof groupMemberships.$inferInsert>
) {
  await getNeonDb().update(groupMemberships).set(changes).where(eq(groupMemberships.id, id));
}
export async function updateGroup(id: string, changes: Partial<typeof groups.$inferInsert>) {
  await getNeonDb().update(groups).set(changes).where(eq(groups.id, id));
}
export async function getUserMemberships(userId: string, role?: "admin" | "member") {
  return getNeonDb().query.groupMemberships.findMany({
    where: and(
      eq(groupMemberships.userId, userId),
      role ? eq(groupMemberships.role, role) : undefined
    ),
  });
}
export async function getMemberGroups(userId: string) {
  return getNeonDb()
    .select({ group: groups, membership: groupMemberships })
    .from(groupMemberships)
    .innerJoin(groups, eq(groupMemberships.groupId, groups.id))
    .where(eq(groupMemberships.userId, userId));
}
export async function getMemberTeams(userId: string) {
  return getNeonDb()
    .select({
      teamId: teams.id,
      title: teams.title,
      groupId: groups.id,
      groupTitle: groups.title,
    })
    .from(teamAssignments)
    .innerJoin(groupMemberships, eq(teamAssignments.membershipId, groupMemberships.id))
    .innerJoin(teams, eq(teamAssignments.teamId, teams.id))
    .innerJoin(groups, eq(teams.groupId, groups.id))
    .where(eq(groupMemberships.userId, userId))
    .orderBy(asc(groups.title), asc(teams.title));
}
