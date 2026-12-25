import { NextResponse } from "next/server";
import { getWorkspacePreferences } from "@/lib/server/services/workspace-preferences";
import * as notifications from "@/lib/server/services/notifications";
import * as queries from "@/lib/server/services/queries";
import * as teams from "@/lib/server/services/teams";
import * as tasks from "@/lib/server/services/tasks";
import * as analytics from "@/lib/server/services/analytics";
import * as users from "@/lib/server/services/users";
import * as dailyQuests from "@/lib/server/services/daily-quests";
import * as meetings from "@/lib/server/services/meetings";
import * as groups from "@/lib/server/services/groups";
import * as files from "@/lib/server/services/files";
import { withAuthenticatedUser } from "@/lib/server/authorization";
import { publicError } from "@/lib/server/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Route = [pattern: string, load: (ids: string[], search: URLSearchParams) => Promise<unknown>];
const routes: Route[] = [
  ["me/daily-quest", (_, search) => dailyQuests.getDailyQuest(search.get("tz") || "UTC")],
  ["me/meetings", () => meetings.getMyMeetings()],
  [
    "meetings/:meeting/check-ins",
    ([id], search) =>
      meetings.getMeetingCheckIns(
        id,
        search.get("occurrence") || "",
        Number(search.get("scopeVersion"))
      ),
  ],
  ["me/groups", () => queries.getMyGroups()],
  ["me/teams", () => queries.getMyTeams()],
  ["me/profile", () => queries.getMyProfile()],
  ["me/group-admin", () => queries.getIsGroupAdmin()],
  ["me/notifications", () => notifications.getMyNotifications()],
  ["me/preferences/participation", () => users.getUserMatchingPreference()],
  ["me/preferences/workspace", () => getWorkspacePreferences()],
  ["me/preferences/animations", () => users.getAnimationPreference()],
  ["me/tasks", (_, search) => tasks.getUserIncompleteTasks(search.get("q") || undefined)],
  [
    "users/avatars",
    (_, search) => users.getProfileAvatarUrlsByEmails(search.getAll("email").slice(0, 100)),
  ],
  ["users/profile", (_, search) => users.getPublicProfile(search.get("email") || "")],
  ["groups/:group/meetings", ([group]) => meetings.getGroupMeetings(group)],
  ["groups/:group", ([group]) => queries.getGroup(group)],
  ["groups/:group/membership", ([group]) => queries.getMyGroupMembership(group)],
  ["groups/:group/teams", ([group]) => queries.getGroupTeams(group)],
  [
    "groups/:group/compatibility",
    ([group], search) =>
      analytics.getTeamCompatibilityScores(group, search.get("team") || undefined),
  ],
  ["teams/:team", ([team]) => queries.getTeam(team)],
  ["teams/:team/charter", ([team]) => teams.getProjectTeamCharter(team)],
  ["teams/:team/participation", ([team]) => teams.checkAdminUserParticipation(team)],
  ["teams/:team/stages", ([team]) => queries.getStages(team)],
  ["teams/:team/stage-locks", ([team]) => tasks.getStageLockStatus(team)],
  ["teams/:team/tasks", ([team]) => queries.getTeamTasks(team)],
  ["teams/:team/tasks/overdue", ([team]) => tasks.getOverdueTasks(team)],
  ["teams/:team/tasks/available", ([team]) => tasks.getAvailableTasks(team)],
  ["teams/:team/stats", ([team]) => analytics.getProjectStats(team)],
  ["teams/:team/leaderboard", ([team]) => analytics.getProjectLeaderboard(team)],
  [
    "teams/:team/score",
    ([team], search) => analytics.getUserScore(search.get("email") || "", team),
  ],
  ["teams/:team/analytics", ([team]) => analytics.getProjectAnalytics(team)],
  ["teams/:team/analysis", ([team]) => analytics.getTeamAnalysis(team)],
  ["teams/:team/stages/:stage", ([team, stage]) => queries.getStage(team, stage)],
  ["teams/:team/stages/:stage/tasks", ([team, stage]) => queries.getTasks(team, stage)],
  [
    "teams/:team/stages/:stage/tasks/:task",
    ([team, stage, task]) => queries.getTask(team, stage, task),
  ],
  [
    "teams/:team/stages/:stage/tasks/:task/comments",
    ([team, stage, task], search) =>
      queries.getTaskComments(team, stage, task, search.get("visibility") !== "private"),
  ],
  [
    "teams/:team/stages/:stage/tasks/:task/files",
    ([team, stage, task]) => files.getTaskFiles(team, stage, task),
  ],
  [
    "teams/:team/stages/:stage/tasks/:task/submissions",
    ([team, stage, task]) => tasks.getTaskSubmissions(team, stage, task),
  ],
  ["images/search", (_, search) => groups.searchPexelsImages(search.get("q") || "")],
];
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const search = new URL(request.url).searchParams;
  try {
    // Every read also enforces resource-specific authorization inside the service.
    return await withAuthenticatedUser(async () => {
      for (const [pattern, load] of routes) {
        const parts = pattern.split("/");
        if (parts.length !== path.length) continue;
        const ids: string[] = [];
        if (
          !parts.every((part, index) => {
            if (!part.startsWith(":")) return part === path[index];
            if (!path[index] || path[index].length > 256) return false;
            ids.push(path[index]);
            return true;
          })
        )
          continue;
        const result = await load(ids, search);
        const status =
          result && typeof result === "object" && "success" in result && result.success === false
            ? "status" in result && typeof result.status === "number"
              ? result.status
              : 400
            : 200;
        return NextResponse.json(result, { status, headers });
      }
      return NextResponse.json({ error: "Not found" }, { status: 404, headers });
    });
  } catch (error) {
    const failure = publicError(error);
    // Unknown errors from raw reads are kept private; services format expected business failures.
    return NextResponse.json(
      {
        error:
          failure.status === 500 || failure.status === 400
            ? "Unable to load workspace data"
            : failure.message,
      },
      { status: failure.status === 400 ? 500 : failure.status, headers }
    );
  }
}
