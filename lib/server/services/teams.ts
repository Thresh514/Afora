import "server-only";
import {
  insertTeam,
  updateTeam,
  deleteTeam,
  addAssignment,
  removeAssignment,
  replaceAssignments,
} from "../data/teams";
import { updateMembership } from "../data/groups";
import { resolveTeam } from "@/lib/server/data/workspace";
import { teams } from "@/database/postgres/drizzle-schema";

import { requireGroup, requireTeam } from "@/lib/server/authorization";
import { perform, nonempty, membersForEmails } from "./shared";

export async function createProject(
  orgId: string,
  title: string,
  members: string[] = [],
  admins: string[] = []
) {
  return perform(async () => {
    const a = await requireGroup(orgId, true);
    const people = await membersForEmails(a.group.id, [...members, ...admins]);
    const team = await insertTeam(
      a.group.id,
      nonempty(title, "Team name"),
      Math.max(3, people.length),
      people.map((p) => p.membership.id)
    );
    return { projectId: team.id, teamId: team.id, projId: team.id, message: "Team created" };
  });
}

export async function updateProjects(orgId: string, groups: string[][]) {
  const results = await Promise.all(
    groups.map((members, index) => createProject(orgId, `Team ${index + 1}`, members))
  );
  return {
    success: results.every((r) => r.success),
    message: results.find((r) => !r.success)?.message,
  };
}

export async function setTeamCharter(projId: string, teamCharterResponse: string[]) {
  return perform(async () => {
    const a = await requireTeam(projId);
    await updateTeam(a.team.id, { charterAnswers: teamCharterResponse });
    return {};
  });
}

export async function getProjectTeamCharter(projId: string) {
  return perform(async () => ({ data: (await requireTeam(projId)).team.charterAnswers || [] }));
}

export async function updateProjectTitle(projId: string, newTitle: string) {
  return perform(async () => {
    const a = await requireTeam(projId);
    await updateTeam(a.team.id, { title: nonempty(newTitle, "Team title") });
    return {};
  });
}

export async function updateProjectTeamSize(projId: string, teamSize: number) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > 20)
      throw new Error("Team size must be between 1 and 20");
    await updateTeam(a.team.id, { teamSize });
    return {};
  });
}

export async function deleteProject(projId: string) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    await deleteTeam(a.team.id);
    return { message: "Team deleted" };
  });
}

export async function addProjectMember(projId: string, email: string) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    const [p] = await membersForEmails(a.group.id, [email]);
    await addAssignment(a.team.id, a.group.id, p.membership.id);
    return { message: "Team member added" };
  });
}

export async function removeProjectMember(projId: string, email: string) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    const [target] = await membersForEmails(a.group.id, [email]);
    await removeAssignment(a.team.id, a.group.id, target.membership.id);
    return { message: "Team member removed" };
  });
}

export async function updateProjectMembers(projId: string, emails: string[]) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    const people = await membersForEmails(a.group.id, emails);
    await replaceAssignments(a.group.id, [
      { teamId: a.team.id, membershipIds: people.map((p) => p.membership.id) },
    ]);
    return {};
  });
}

export async function changeProjectMemberRole(
  projId: string,
  email: string,
  newRole: "admin" | "member"
) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    const [p] = await membersForEmails(a.group.id, [email]);
    if (p.membership.id === a.membership.id && newRole !== "admin")
      throw new Error("You cannot remove your own group admin role");
    if (newRole !== "admin" && newRole !== "member") throw new Error("Invalid group role");
    await updateMembership(p.membership.id, { role: newRole });
    return { message: "Group role updated" };
  });
}

export async function fixProjectAdmin(projId: string, email: string) {
  return changeProjectMemberRole(projId, email, "admin");
}

export async function toggleAdminUserParticipation(projId: string, participate = true) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    if (participate) await addAssignment(a.team.id, a.group.id, a.membership.id);
    else await removeAssignment(a.team.id, a.group.id, a.membership.id);
    return { message: participate ? "Joined team participation" : "Left team participation" };
  });
}

export async function checkAdminUserParticipation(projId: string) {
  return perform(async () => {
    const a = await requireTeam(projId);
    return { participating: Boolean(a.assignment), isAdmin: a.membership.role === "admin" };
  });
}

export async function applyGroupAssignments(
  orgId: string,
  updates: Array<{ projectId: string; members: string[]; admins?: string[] }>
) {
  return perform(async () => {
    const a = await requireGroup(orgId, true);
    const resolved: { team: typeof teams.$inferSelect; members: string[] }[] = [];
    for (const update of updates) {
      const team = await resolveTeam(update.projectId);
      if (!team || team.groupId !== a.group.id) throw new Error("Team not found in group");
      const people = await membersForEmails(a.group.id, [
        ...update.members,
        ...(update.admins || []),
      ]);
      resolved.push({ team, members: people.map((p) => p.membership.id) });
    }
    await replaceAssignments(
      a.group.id,
      resolved.map((r) => ({ teamId: r.team.id, membershipIds: r.members }))
    );
    return { message: "Team assignments updated" };
  });
}
