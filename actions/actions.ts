"use server";
import * as notificationQueries from "@/lib/server/services/notifications";

import * as groups from "@/lib/server/services/groups";
import * as taskPriorities from "@/lib/server/services/task-priorities";
import * as dailyQuests from "@/lib/server/services/daily-quests";
import * as meetings from "@/lib/server/services/meetings";

import * as users from "@/lib/server/services/users";

import * as teams from "@/lib/server/services/teams";

import * as tasks from "@/lib/server/services/tasks";

import * as analytics from "@/lib/server/services/analytics";

import * as matching from "@/lib/server/services/matching";

export async function createNewOrganization(
  ...args: Parameters<typeof groups.createNewOrganization>
) {
  return groups.createNewOrganization(...args);
}

export async function deleteOrg(...args: Parameters<typeof groups.deleteOrg>) {
  return groups.deleteOrg(...args);
}

export async function leaveGroup(...args: Parameters<typeof groups.leaveGroup>) {
  return groups.leaveGroup(...args);
}

export async function setGroupStarred(...args: Parameters<typeof groups.setGroupStarred>) {
  return groups.setGroupStarred(...args);
}

export async function inviteUserToOrg(...args: Parameters<typeof groups.inviteUserToOrg>) {
  return groups.inviteUserToOrg(...args);
}

export async function setProjOnboardingSurvey(
  ...args: Parameters<typeof groups.setProjOnboardingSurvey>
) {
  return groups.setProjOnboardingSurvey(...args);
}

export async function setBgImage(...args: Parameters<typeof groups.setBgImage>) {
  return groups.setBgImage(...args);
}

export async function setAllowMemberTeamCreation(
  ...args: Parameters<typeof groups.setAllowMemberTeamCreation>
) {
  return groups.setAllowMemberTeamCreation(...args);
}

export async function setUserOnboardingSurvey(
  ...args: Parameters<typeof users.setUserOnboardingSurvey>
) {
  return users.setUserOnboardingSurvey(...args);
}

export async function generateAccountRecoveryCode() {
  try {
    return await users.generateAccountRecoveryCode();
  } catch {
    return null;
  }
}

export async function updateUserParticipationPreferences(
  ...args: Parameters<typeof users.updateUserParticipationPreferences>
) {
  return users.updateUserParticipationPreferences(...args);
}

export async function updateUserMatchingPreference(
  ...args: Parameters<typeof users.updateUserMatchingPreference>
) {
  return users.updateUserMatchingPreference(...args);
}

export async function updateAnimationPreference(
  ...args: Parameters<typeof users.updateAnimationPreference>
) {
  return users.updateAnimationPreference(...args);
}

export async function createProject(...args: Parameters<typeof teams.createProject>) {
  return teams.createProject(...args);
}

export async function updateProjects(...args: Parameters<typeof teams.updateProjects>) {
  return teams.updateProjects(...args);
}

export async function setTeamCharter(...args: Parameters<typeof teams.setTeamCharter>) {
  return teams.setTeamCharter(...args);
}

export async function updateProjectTitle(...args: Parameters<typeof teams.updateProjectTitle>) {
  return teams.updateProjectTitle(...args);
}

export async function updateProjectTeamSize(
  ...args: Parameters<typeof teams.updateProjectTeamSize>
) {
  return teams.updateProjectTeamSize(...args);
}

export async function deleteProject(...args: Parameters<typeof teams.deleteProject>) {
  return teams.deleteProject(...args);
}

export async function addProjectMember(...args: Parameters<typeof teams.addProjectMember>) {
  return teams.addProjectMember(...args);
}

export async function removeProjectMember(...args: Parameters<typeof teams.removeProjectMember>) {
  return teams.removeProjectMember(...args);
}

export async function updateProjectMembers(...args: Parameters<typeof teams.updateProjectMembers>) {
  return teams.updateProjectMembers(...args);
}

export async function changeProjectMemberRole(
  ...args: Parameters<typeof teams.changeProjectMemberRole>
) {
  return teams.changeProjectMemberRole(...args);
}

export async function fixProjectAdmin(...args: Parameters<typeof teams.fixProjectAdmin>) {
  return teams.fixProjectAdmin(...args);
}

export async function toggleAdminUserParticipation(
  ...args: Parameters<typeof teams.toggleAdminUserParticipation>
) {
  return teams.toggleAdminUserParticipation(...args);
}

export async function applyGroupAssignments(
  ...args: Parameters<typeof teams.applyGroupAssignments>
) {
  return teams.applyGroupAssignments(...args);
}

export async function updateStagesTasks(...args: Parameters<typeof tasks.updateStagesTasks>) {
  return tasks.updateStagesTasks(...args);
}

export async function updateStages(...args: Parameters<typeof tasks.updateStages>) {
  return tasks.updateStages(...args);
}

export async function createTask(...args: Parameters<typeof tasks.createTask>) {
  return tasks.createTask(...args);
}

export async function deleteTask(...args: Parameters<typeof tasks.deleteTask>) {
  return tasks.deleteTask(...args);
}

export async function updateTask(...args: Parameters<typeof tasks.updateTask>) {
  return tasks.updateTask(...args);
}

export async function assignTask(...args: Parameters<typeof tasks.assignTask>) {
  return tasks.assignTask(...args);
}

export async function completeTaskWithProgress(
  ...args: Parameters<typeof tasks.completeTaskWithProgress>
) {
  return tasks.completeTaskWithProgress(...args);
}

export async function restartTaskProgress(...args: Parameters<typeof tasks.restartTaskProgress>) {
  return tasks.restartTaskProgress(...args);
}

export async function setTaskComplete(...args: Parameters<typeof tasks.setTaskComplete>) {
  return tasks.setTaskComplete(...args);
}

export async function unassignTask(...args: Parameters<typeof tasks.unassignTask>) {
  return tasks.unassignTask(...args);
}

export async function reassignTask(...args: Parameters<typeof tasks.reassignTask>) {
  return tasks.reassignTask(...args);
}

export async function postComment(...args: Parameters<typeof tasks.postComment>) {
  return tasks.postComment(...args);
}

export async function submitTask(...args: Parameters<typeof tasks.submitTask>) {
  return tasks.submitTask(...args);
}

export async function autoDropOverdueTasks(...args: Parameters<typeof tasks.autoDropOverdueTasks>) {
  return tasks.autoDropOverdueTasks(...args);
}

export async function initializeUserScores(
  ...args: Parameters<typeof analytics.initializeUserScores>
) {
  return analytics.initializeUserScores(...args);
}

export async function migrateTasksToTaskPool(
  ...args: Parameters<typeof analytics.migrateTasksToTaskPool>
) {
  return analytics.migrateTasksToTaskPool(...args);
}

export async function saveTeamCompatibilityScore(
  ...args: Parameters<typeof analytics.saveTeamCompatibilityScore>
) {
  return analytics.saveTeamCompatibilityScore(...args);
}

export async function previewSmartAssignment(
  ...args: Parameters<typeof matching.previewSmartAssignment>
) {
  return matching.previewSmartAssignment(...args);
}

export async function autoAssignMembersToProjects(
  ...args: Parameters<typeof matching.autoAssignMembersToProjects>
) {
  return matching.autoAssignMembersToProjects(...args);
}

export async function markNotificationRead(id: string) {
  return notificationQueries.markNotificationRead(id);
}

export async function markAllNotificationsRead() {
  return notificationQueries.markAllNotificationsRead();
}

export async function saveMeeting(...args: Parameters<typeof meetings.saveMeeting>) {
  return meetings.saveMeeting(...args);
}
export async function deleteMeeting(...args: Parameters<typeof meetings.deleteMeeting>) {
  return meetings.deleteMeeting(...args);
}
export async function saveMeetingCheckIn(...args: Parameters<typeof meetings.saveMeetingCheckIn>) {
  return meetings.saveMeetingCheckIn(...args);
}

export async function dismissDailyQuest(...args: Parameters<typeof dailyQuests.dismissDailyQuest>) {
  return dailyQuests.dismissDailyQuest(...args);
}
export async function completeDailyQuest(
  ...args: Parameters<typeof dailyQuests.completeDailyQuest>
) {
  return dailyQuests.completeDailyQuest(...args);
}

export async function setTaskPriority(...args: Parameters<typeof taskPriorities.setTaskPriority>) {
  return taskPriorities.setTaskPriority(...args);
}
