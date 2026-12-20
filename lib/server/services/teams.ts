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
import { findTeamAssignment, resolveTeam, teamPeople } from "@/lib/server/data/workspace";

import { requireGroup, requireTeam } from "@/lib/server/authorization";
import { perform, nonempty, membersForEmails, uniqueEmails } from "./shared";
import { ServiceError } from "@/lib/server/errors";
import { notifyUser, notifyUsers, orgLink, personName, teamLink } from "./notifications";

export async function createProject(
  orgId: string,
  title: string,
  members: string[] = [],
  admins: string[] = []
) {
  return perform(async () => {
    const a = await requireGroup(orgId);
    const isAdmin = a.membership.role === "admin";
    if (!isAdmin && !a.group.allowMemberTeamCreation)
      throw new ServiceError("Members cannot create teams in this group", 403);
    const creatorEmail = a.user.email || "";
    const people = await membersForEmails(
      a.group.id,
      uniqueEmails([...members, ...admins, ...(isAdmin ? [] : [creatorEmail])])
    );
    const team = await insertTeam(
      a.group.id,
      nonempty(title, "Team name"),
      Math.max(3, people.length),
      people.map((p) => p.membership.id)
    );
    await notifyUsers(
      people.map((p) => p.user.id),
      {
        type: "follow",
        title: "Added to team",
        description: `${personName(a.user)} added you to ${team.title}.`,
        link: teamLink(a.group.id, team.id),
      },
      a.user.id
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
    if (a.membership.role !== "admin")
      throw new ServiceError("Only group admins can delete a team", 403);
    const members = await teamPeople(a.team.id);
    await deleteTeam(a.team.id);
    await notifyUsers(
      members.map((p) => p.user.id),
      {
        type: "follow",
        title: "Team deleted",
        description: `${a.team.title} was deleted.`,
        link: orgLink(a.group.id),
      },
      a.user.id
    );
    return { message: "Team deleted" };
  });
}

export async function addProjectMember(projId: string, email: string) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    const [p] = await membersForEmails(a.group.id, [email]);
    const existing = await findTeamAssignment(a.team.id, p.membership.id);
    await addAssignment(a.team.id, a.group.id, p.membership.id);
    if (!existing)
      await notifyUser(
        p.user.id,
        {
          type: "follow",
          title: "Added to team",
          description: `${personName(a.user)} added you to ${a.team.title}.`,
          link: teamLink(a.group.id, a.team.id),
        },
        a.user.id
      );
    return { message: "Team member added" };
  });
}

export async function removeProjectMember(projId: string, email: string) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    const [target] = await membersForEmails(a.group.id, [email]);
    const existing = await findTeamAssignment(a.team.id, target.membership.id);
    await removeAssignment(a.team.id, a.group.id, target.membership.id);
    if (existing)
      await notifyUser(
        target.user.id,
        {
          type: "follow",
          title: "Removed from team",
          description: `You were removed from ${a.team.title}.`,
          link: orgLink(a.group.id),
        },
        a.user.id
      );
    return { message: "Team member removed" };
  });
}

export async function updateProjectMembers(projId: string, emails: string[]) {
  return perform(async () => {
    const a = await requireTeam(projId, true);
    const people = await membersForEmails(a.group.id, emails);
    const before = await teamPeople(a.team.id);
    await replaceAssignments(a.group.id, [
      { teamId: a.team.id, membershipIds: people.map((p) => p.membership.id) },
    ]);
    const after = await teamPeople(a.team.id);
    const beforeIds = new Set(before.map((p) => p.user.id));
    const afterIds = new Set(after.map((p) => p.user.id));
    await notifyUsers(
      after.filter((p) => !beforeIds.has(p.user.id)).map((p) => p.user.id),
      {
        type: "follow",
        title: "Added to team",
        description: `${personName(a.user)} added you to ${a.team.title}.`,
        link: teamLink(a.group.id, a.team.id),
      },
      a.user.id
    );
    await notifyUsers(
      before.filter((p) => !afterIds.has(p.user.id)).map((p) => p.user.id),
      {
        type: "follow",
        title: "Removed from team",
        description: `You were removed from ${a.team.title}.`,
        link: orgLink(a.group.id),
      },
      a.user.id
    );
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
    if (p.membership.role === newRole) return { message: "Group role updated" };
    await updateMembership(p.membership.id, { role: newRole });
    await notifyUser(
      p.user.id,
      {
        type: "follow",
        title: "Role updated",
        description: `Your role in ${a.group.title} is now ${newRole}.`,
        link: orgLink(a.group.id),
      },
      a.user.id
    );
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
  updates: Array<{
    projectId: string;
    members: string[];
    admins?: string[];
    expectedMembers?: string[];
  }>
) {
  return perform(async () => {
    const a = await requireGroup(orgId, true);
    const resolved: Parameters<typeof replaceAssignments>[1] = [];
    const snapshots: {
      team: NonNullable<Awaited<ReturnType<typeof resolveTeam>>>;
      before: Awaited<ReturnType<typeof teamPeople>>;
    }[] = [];
    for (const update of updates) {
      const team = await resolveTeam(update.projectId);
      if (!team || team.groupId !== a.group.id) throw new Error("Team not found in group");
      const people = await membersForEmails(a.group.id, [
        ...update.members,
        ...(update.admins || []),
      ]);
      const expected = update.expectedMembers
        ? await membersForEmails(a.group.id, update.expectedMembers)
        : undefined;
      resolved.push({
        teamId: team.id,
        membershipIds: people.map((p) => p.membership.id),
        expectedMembershipIds: expected?.map((p) => p.membership.id),
      });
      snapshots.push({ team, before: await teamPeople(team.id) });
    }
    await replaceAssignments(a.group.id, resolved);
    for (const item of snapshots) {
      const after = await teamPeople(item.team.id);
      const beforeIds = new Set(item.before.map((p) => p.user.id));
      const afterIds = new Set(after.map((p) => p.user.id));
      await notifyUsers(
        after.filter((p) => !beforeIds.has(p.user.id)).map((p) => p.user.id),
        {
          type: "follow",
          title: "Added to team",
          description: `${personName(a.user)} added you to ${item.team.title}.`,
          link: teamLink(a.group.id, item.team.id),
        },
        a.user.id
      );
      await notifyUsers(
        item.before.filter((p) => !afterIds.has(p.user.id)).map((p) => p.user.id),
        {
          type: "follow",
          title: "Removed from team",
          description: `You were removed from ${item.team.title}.`,
          link: orgLink(a.group.id),
        },
        a.user.id
      );
    }
    return { message: "Team assignments updated" };
  });
}
