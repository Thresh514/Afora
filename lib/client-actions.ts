"use client";
import * as server from "@/actions/actions";
import { invalidateWorkspace } from "@/hooks/useWorkspaceQuery";
export * from "@/actions/actions";
function mutation<A extends unknown[], R>(action: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    const result = await action(...args);
    if (!(result && typeof result === "object" && "success" in result && result.success === false))
      invalidateWorkspace();
    return result;
  };
}
export const createNewOrganization = mutation(server.createNewOrganization);
export const deleteOrg = mutation(server.deleteOrg);
export const leaveGroup = mutation(server.leaveGroup);
export const setGroupStarred = mutation(server.setGroupStarred);
export const inviteUserToOrg = mutation(server.inviteUserToOrg);
export const setUserOnboardingSurvey = mutation(server.setUserOnboardingSurvey);
export const setProjOnboardingSurvey = mutation(server.setProjOnboardingSurvey);
export const createProject = mutation(server.createProject);
export const updateProjects = mutation(server.updateProjects);
export const setTeamCharter = mutation(server.setTeamCharter);
export const updateStagesTasks = mutation(server.updateStagesTasks);
export const updateStages = mutation(server.updateStages);
export const createTask = mutation(server.createTask);
export const deleteTask = mutation(server.deleteTask);
export const updateTask = mutation(server.updateTask);
export const updateProjectTitle = mutation(server.updateProjectTitle);
export const setBgImage = mutation(server.setBgImage);
export const setAllowMemberTeamCreation = mutation(server.setAllowMemberTeamCreation);
export const assignTask = mutation(server.assignTask);
export const reassignTask = mutation(server.reassignTask);
export const unassignTask = mutation(server.unassignTask);
export const submitTask = mutation(server.submitTask);
export const completeTaskWithProgress = mutation(server.completeTaskWithProgress);
export const restartTaskProgress = mutation(server.restartTaskProgress);
export const postComment = mutation(server.postComment);
export const addProjectMember = mutation(server.addProjectMember);
export const removeProjectMember = mutation(server.removeProjectMember);
export const updateProjectMembers = mutation(server.updateProjectMembers);
export const changeProjectMemberRole = mutation(server.changeProjectMemberRole);
export const updateProjectTeamSize = mutation(server.updateProjectTeamSize);
export const deleteProject = mutation(server.deleteProject);
export const toggleAdminUserParticipation = mutation(server.toggleAdminUserParticipation);
export const applyGroupAssignments = mutation(server.applyGroupAssignments);
export const updateUserMatchingPreference = mutation(server.updateUserMatchingPreference);
export const updateUserParticipationPreferences = mutation(
  server.updateUserParticipationPreferences
);
export const updateAnimationPreference = mutation(server.updateAnimationPreference);

export const markNotificationRead = mutation(server.markNotificationRead);
export const saveMeeting = mutation(server.saveMeeting);
export const deleteMeeting = mutation(server.deleteMeeting);
export const saveMeetingCheckIn = mutation(server.saveMeetingCheckIn);

export const setTaskPriority = mutation(server.setTaskPriority);
