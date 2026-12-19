import "server-only";
import { eq } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import {
  teams,
  teamAssignments,
  groupMemberships,
  users,
} from "@/database/postgres/drizzle-schema";
import { addTeamAssignment, lockTeam, removeTeam, replaceTeamMembers } from "./mutations";

export async function insertTeam(
  groupId: string,
  title: string,
  size: number,
  membershipIds: string[]
) {
  return getNeonDb().transaction(async (tx) => {
    const [team] = await tx.insert(teams).values({ groupId, title, teamSize: size }).returning();
    if (membershipIds.length)
      await tx
        .insert(teamAssignments)
        .values(membershipIds.map((membershipId) => ({ teamId: team.id, groupId, membershipId })));
    return team;
  });
}
export async function updateTeam(id: string, changes: Partial<typeof teams.$inferInsert>) {
  await getNeonDb().update(teams).set(changes).where(eq(teams.id, id));
}
export async function deleteTeam(teamId: string) {
  await getNeonDb().transaction((tx) => removeTeam(tx, teamId));
}
export async function addAssignment(teamId: string, groupId: string, membershipId: string) {
  await getNeonDb().transaction((tx) => addTeamAssignment(tx, teamId, groupId, membershipId));
}
export async function removeAssignment(teamId: string, groupId: string, membershipId: string) {
  await getNeonDb().transaction(async (tx) => {
    await lockTeam(tx, teamId);
    const members = await tx.query.teamAssignments.findMany({
      where: eq(teamAssignments.teamId, teamId),
    });
    await replaceTeamMembers(
      tx,
      teamId,
      groupId,
      members.map((m) => m.membershipId).filter((id) => id !== membershipId)
    );
  });
}
export async function replaceAssignments(
  groupId: string,
  updates: { teamId: string; membershipIds: string[]; expectedMembershipIds?: string[] }[]
) {
  await getNeonDb().transaction(async (tx) => {
    for (const update of [...updates].sort((left, right) =>
      left.teamId.localeCompare(right.teamId)
    )) {
      let next = update.membershipIds;
      if (update.expectedMembershipIds) {
        await lockTeam(tx, update.teamId);
        const team = await tx.query.teams.findFirst({ where: eq(teams.id, update.teamId) });
        if (!team) throw new Error("Team not found. Run Smart Matching again.");
        const existing = await tx
          .select({ id: teamAssignments.membershipId, email: users.email })
          .from(teamAssignments)
          .innerJoin(groupMemberships, eq(groupMemberships.id, teamAssignments.membershipId))
          .innerJoin(users, eq(users.id, groupMemberships.userId))
          .where(eq(teamAssignments.teamId, update.teamId));
        const visible = existing.filter((member) => member.email);
        const expected = new Set(update.expectedMembershipIds);
        if (visible.length !== expected.size || visible.some((member) => !expected.has(member.id)))
          throw new Error(
            `${team.title} changed. Run Smart Matching again to refresh the preview.`
          );
        next = [...next, ...existing.filter((member) => !member.email).map((member) => member.id)];
        if (next.length > Math.max(team.teamSize || 3, existing.length))
          throw new Error(`${team.title} is full.`);
      }
      await replaceTeamMembers(tx, update.teamId, groupId, next);
    }
  });
}
export async function getGroupTeamRows(groupId: string) {
  return getNeonDb().query.teams.findMany({ where: eq(teams.groupId, groupId) });
}
