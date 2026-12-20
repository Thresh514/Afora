import "server-only";
import { getMemberGroups, getMemberTeams, getUserMemberships } from "../data/groups";
import { getUserOnboarding } from "../data/users";
import { findUserById } from "../data/workspace";

import {
  appResponses,
  avatarUrl,
  commentsForTask,
  fileUrl,
  getStageDtos,
  getTaskDtos,
  groupDto,
  listTeamDtos,
  membershipDto,
  taskDto,
  teamDto,
} from "@/lib/server/data/workspace";

import {
  assertTaskAssigneeOrAdmin,
  requireGroup,
  requireStage,
  requireTask,
  requireTeam,
  requireUser,
} from "@/lib/server/authorization";

export async function getMyGroups() {
  const actor = await requireUser();
  const list = await getMemberGroups(actor.id);
  return list.map(({ group, membership }) => ({
    ...membershipDto(group, membership, actor.email || ""),
    title: group.title,
    description: group.description,
    backgroundImage: fileUrl(group.backgroundObjectId) || group.backgroundUrl || "",
    starred: Boolean(membership.starred),
  }));
}
export async function getMyTeams() {
  const actor = await requireUser();
  return getMemberTeams(actor.id);
}
export async function getGroup(id: string) {
  return groupDto(await requireGroup(id));
}
export async function getMyGroupMembership(id: string) {
  const a = await requireGroup(id);
  return membershipDto(a.group, a.membership, a.user.email || "");
}
export async function getGroupTeams(id: string) {
  const access = await requireGroup(id);
  return listTeamDtos(access.group.id, access.membership.id, access.membership.role);
}
export async function getTeam(id: string) {
  const a = await requireTeam(id);
  return teamDto(a.team, a.membership.role);
}
export async function getStages(teamId: string) {
  const a = await requireTeam(teamId);
  return getStageDtos(a.team.id);
}
export async function getStage(teamId: string, stageId: string) {
  const a = await requireStage(teamId, stageId);
  return (await getStageDtos(a.team.id)).find((s) => s.id === a.stage.id)!;
}
export async function getTasks(teamId: string, stageId: string) {
  const a = await requireStage(teamId, stageId);
  return getTaskDtos([a.stage.id]);
}
export async function getTeamTasks(teamId: string) {
  const a = await requireTeam(teamId);
  return getTaskDtos((await getStageDtos(a.team.id)).map((s) => s.id));
}
export async function getTask(teamId: string, stageId: string, taskId: string) {
  const a = await requireTask(teamId, stageId, taskId);
  const assignee = a.task.assigneeId ? await findUserById(a.task.assigneeId) : null;
  return taskDto(a.task, assignee?.email);
}
export async function getTaskComments(
  teamId: string,
  stageId: string,
  taskId: string,
  isPublic = true
) {
  const a = await requireTask(teamId, stageId, taskId);
  if (!isPublic) assertTaskAssigneeOrAdmin(a, "Private comments are unavailable");
  return commentsForTask(a.task.id, isPublic);
}
export async function getMyProfile() {
  const actor = await requireUser();
  const response = await getUserOnboarding(actor.id);
  return {
    id: actor.id,
    email: actor.email,
    userImage: avatarUrl(actor),
    displayName: actor.displayName,
    gender: actor.gender || "",
    demographic: actor.demographic || "",
    portfolioUrl: actor.portfolioUrl || "",
    onboardingSurveyResponse: response ? appResponses(response) : undefined,
  };
}
export async function getIsGroupAdmin() {
  const actor = await requireUser();
  return (await getUserMemberships(actor.id, "admin")).length > 0;
}
