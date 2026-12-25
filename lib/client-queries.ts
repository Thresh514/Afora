"use client";
import type * as workspacePreferences from "@/lib/server/services/workspace-preferences";
import type * as notifications from "@/lib/server/services/notifications";
import type * as queries from "@/lib/server/services/queries";
import type * as teams from "@/lib/server/services/teams";
import type * as tasks from "@/lib/server/services/tasks";
import type * as analytics from "@/lib/server/services/analytics";
import type * as users from "@/lib/server/services/users";
import type * as groups from "@/lib/server/services/groups";
import type * as dailyQuests from "@/lib/server/services/daily-quests";
import type * as meetings from "@/lib/server/services/meetings";
import type * as files from "@/lib/server/services/files";

const path = (...parts: string[]) => parts.map(encodeURIComponent).join("/");
const teamPath = (team: string, ...rest: string[]) => path("teams", team, ...rest);
const groupPath = (group: string, ...rest: string[]) => path("groups", group, ...rest);
const stagePath = (team: string, stage: string, ...rest: string[]) =>
  teamPath(team, "stages", stage, ...rest);
const taskPath = (team: string, stage: string, task: string, ...rest: string[]) =>
  stagePath(team, stage, "tasks", task, ...rest);
function withSearch(url: string, key: string, value?: string) {
  return value ? `${url}?${new URLSearchParams({ [key]: value })}` : url;
}
async function read<T>(url: string): Promise<T> {
  const response = await fetch(`/api/workspace/${url}`, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok && !(result && typeof result === "object" && "success" in result))
    throw new Error(result?.error || `Request failed (${response.status})`);
  return result as T;
}
function query<F extends (...args: never[]) => Promise<unknown>>(
  build: (...args: Parameters<F>) => string
) {
  return (...args: Parameters<F>) => read<Awaited<ReturnType<F>>>(build(...args));
}
export const getMyGroups = query<typeof queries.getMyGroups>(() => "me/groups");
export const getMyTeams = query<typeof queries.getMyTeams>(() => "me/teams");
export const getMyProfile = query<typeof queries.getMyProfile>(() => "me/profile");
export const getPublicProfile = query<typeof users.getPublicProfile>((email) =>
  withSearch("users/profile", "email", email)
);
export const getIsGroupAdmin = query<typeof queries.getIsGroupAdmin>(() => "me/group-admin");
export const getMyNotifications = query<typeof notifications.getMyNotifications>(
  () => "me/notifications"
);
export const getUserMatchingPreference = query<typeof users.getUserMatchingPreference>(
  () => "me/preferences/participation"
);
export const getWorkspacePreferences = query<typeof workspacePreferences.getWorkspacePreferences>(
  () => "me/preferences/workspace"
);
export const getAnimationPreference = query<typeof users.getAnimationPreference>(
  () => "me/preferences/animations"
);
export const getUserIncompleteTasks = query<typeof tasks.getUserIncompleteTasks>((search) =>
  withSearch("me/tasks", "q", search)
);
export async function getProfileAvatarUrlsByEmails(emails: string[]) {
  // Bound query-string size while allowing the full existing member list.
  const unique = [...new Set(emails)].slice(0, 100);
  const chunks = Array.from({ length: Math.ceil(unique.length / 20) }, (_, i) =>
    unique.slice(i * 20, (i + 1) * 20)
  );
  const results = await Promise.all(
    chunks.map((chunk) =>
      read<Awaited<ReturnType<typeof users.getProfileAvatarUrlsByEmails>>>(
        `users/avatars?${new URLSearchParams(chunk.map((email) => ["email", email]))}`
      )
    )
  );
  const failure = results.find((r) => !r.success);
  if (failure) return failure;
  return {
    success: true as const,
    urls: Object.assign({} as Record<string, string>, ...results.map((r) => r.urls)),
    names: Object.assign(
      {} as Record<string, string>,
      ...results.map((r) => ("names" in r && r.names ? r.names : {}))
    ),
  };
}
export const getGroup = query<typeof queries.getGroup>((group) => groupPath(group));
export const getMyGroupMembership = query<typeof queries.getMyGroupMembership>((group) =>
  groupPath(group, "membership")
);
export const getGroupTeams = query<typeof queries.getGroupTeams>((group) =>
  groupPath(group, "teams")
);
export const getTeamCompatibilityScores = query<typeof analytics.getTeamCompatibilityScores>(
  (group, team) => withSearch(groupPath(group, "compatibility"), "team", team)
);
export const getTeam = query<typeof queries.getTeam>((team) => teamPath(team));
export const getProjectTeamCharter = query<typeof teams.getProjectTeamCharter>((team) =>
  teamPath(team, "charter")
);
export const checkAdminUserParticipation = query<typeof teams.checkAdminUserParticipation>((team) =>
  teamPath(team, "participation")
);
export const getStages = query<typeof queries.getStages>((team) => teamPath(team, "stages"));
export const getStageLockStatus = query<typeof tasks.getStageLockStatus>((team) =>
  teamPath(team, "stage-locks")
);
export const getTeamTasks = query<typeof queries.getTeamTasks>((team) => teamPath(team, "tasks"));
export const getOverdueTasks = query<typeof tasks.getOverdueTasks>((team) =>
  teamPath(team, "tasks", "overdue")
);
export const getAvailableTasks = query<typeof tasks.getAvailableTasks>((team) =>
  teamPath(team, "tasks", "available")
);
export const getProjectStats = query<typeof analytics.getProjectStats>((team) =>
  teamPath(team, "stats")
);
export const getProjectLeaderboard = query<typeof analytics.getProjectLeaderboard>((team) =>
  teamPath(team, "leaderboard")
);
export const getUserScore = query<typeof analytics.getUserScore>((email, team) =>
  withSearch(teamPath(team, "score"), "email", email)
);
export const getProjectAnalytics = query<typeof analytics.getProjectAnalytics>((team) =>
  teamPath(team, "analytics")
);
export const getTeamAnalysis = query<typeof analytics.getTeamAnalysis>((team) =>
  teamPath(team, "analysis")
);
export const getStage = query<typeof queries.getStage>((team, stage) => stagePath(team, stage));
export const getTasks = query<typeof queries.getTasks>((team, stage) =>
  stagePath(team, stage, "tasks")
);
export const getTask = query<typeof queries.getTask>((team, stage, task) =>
  taskPath(team, stage, task)
);
export const getTaskComments = query<typeof queries.getTaskComments>(
  (team, stage, task, isPublic) =>
    withSearch(
      taskPath(team, stage, task, "comments"),
      "visibility",
      isPublic === false ? "private" : undefined
    )
);
export const getTaskFiles = query<typeof files.getTaskFiles>((team, stage, task) =>
  taskPath(team, stage, task, "files")
);
export const getTaskSubmissions = query<typeof tasks.getTaskSubmissions>((team, stage, task) =>
  taskPath(team, stage, task, "submissions")
);
export const searchPexelsImages = query<typeof groups.searchPexelsImages>((search) =>
  withSearch("images/search", "q", search)
);

export const getMyMeetings = query<typeof meetings.getMyMeetings>(() => "me/meetings");
export const getGroupMeetings = query<typeof meetings.getGroupMeetings>((group) =>
  groupPath(group, "meetings")
);
export const getMeetingCheckIns = query<typeof meetings.getMeetingCheckIns>(
  (id, occurrence, scopeVersion) =>
    `${path("meetings", id, "check-ins")}?${new URLSearchParams({ occurrence, scopeVersion: String(scopeVersion) })}`
);

export const getDailyQuest = query<typeof dailyQuests.getDailyQuest>((timeZone) =>
  withSearch("me/daily-quest", "tz", timeZone)
);
