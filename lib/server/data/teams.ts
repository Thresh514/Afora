import "server-only";
import { eq } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import { teams, teamAssignments } from "@/database/postgres/drizzle-schema";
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
  updates: { teamId: string; membershipIds: string[] }[]
) {
  await getNeonDb().transaction(async (tx) => {
    for (const update of [...updates].sort((left, right) =>
      left.teamId.localeCompare(right.teamId)
    ))
      await replaceTeamMembers(tx, update.teamId, groupId, update.membershipIds);
  });
}
export async function getGroupTeamRows(groupId: string) {
  return getNeonDb().query.teams.findMany({ where: eq(teams.groupId, groupId) });
}
