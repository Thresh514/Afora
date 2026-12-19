import "server-only";
import type { TeamCompatibilityAnalysis } from "@/types/types";
import {
  listLeaderboardRows,
  insertCompatibilityScore,
  listCompatibilityScores,
  insertTeamAnalysis,
  findLatestTeamAnalysis,
} from "../data/analytics";
import crypto from "node:crypto";
import {
  getStageDtos,
  normalizeEmail,
  isoTimestamp,
  now,
  resolveGroup,
  teamPeople,
} from "@/lib/server/data/workspace";
import { storeFile } from "@/lib/neon/files";

import { requireGroup, requireTeam, requireUser } from "@/lib/server/authorization";
import { perform } from "./shared";
import { allTeamTasks } from "./tasks";

export async function getProjectStats(projId: string) {
  return perform(async () => {
    const { a, list } = await allTeamTasks(projId);
    const completedTasks = list.filter((t) => t.isCompleted).length;
    return {
      data: {
        totalTasks: list.length,
        completedTasks,
        assignedTasks: list.filter((t) => !t.isCompleted && t.assignee).length,
        availableTasks: list.filter((t) => t.status === "available").length,
        overdueTasks: list.filter(
          (t) =>
            !t.isCompleted &&
            t.assignee &&
            t.soft_deadline &&
            Date.parse(t.soft_deadline) < Date.now()
        ).length,
        completionRate: list.length ? (completedTasks / list.length) * 100 : 0,
        stageCount: (await getStageDtos(a.team.id)).length,
      },
    };
  });
}

async function leaderboardRows(teamId: string) {
  const list = await listLeaderboardRows(teamId);
  return list.map(({ score, email }) => ({
    id: score.userId!,
    user_id: score.userId!,
    user_email: email || "",
    project_id: teamId,
    team_id: teamId,
    total_points: score.totalPoints || 0,
    tasks_completed: score.tasksCompleted || 0,
    tasks_assigned: score.tasksAssigned || 0,
    average_completion_time: Number(score.averageCompletionHours || 0),
    streak: score.streak || 0,
    last_updated: null,
  }));
}

export async function getProjectLeaderboard(projId: string) {
  return perform(async () => ({
    leaderboard: await leaderboardRows((await requireTeam(projId)).team.id),
  }));
}

export async function getUserScore(userEmail: string, projectId: string) {
  return perform(async () => {
    const a = await requireTeam(projectId);
    const data = (await leaderboardRows(a.team.id)).find(
      (s) => s.user_email === normalizeEmail(userEmail)
    );
    return {
      data: data || {
        user_email: userEmail,
        project_id: a.team.id,
        total_points: 0,
        tasks_completed: 0,
        tasks_assigned: 0,
        average_completion_time: 0,
        streak: 0,
        last_updated: null,
      },
    };
  });
}

export async function getProjectAnalytics(projId: string) {
  return perform(async () => {
    const a = await requireTeam(projId);
    const list = await getStageDtos(a.team.id);
    const scores = await leaderboardRows(a.team.id);
    const total = list.reduce((sum, s) => sum + s.totalTasks, 0),
      completed = list.reduce((sum, s) => sum + s.tasksCompleted, 0);
    return {
      data: {
        stage_stats: list.map((s) => ({
          stage_id: s.id,
          stage_title: s.title,
          total_tasks: s.totalTasks,
          completed_tasks: s.tasksCompleted,
          completion_rate: s.totalTasks ? (s.tasksCompleted / s.totalTasks) * 100 : 0,
        })),
        user_stats: scores,
        summary: {
          total_tasks: total,
          completed_tasks: completed,
          project_health: total ? (completed / total) * 100 : 0,
          most_active_user: scores[0]?.user_email || "N/A",
        },
      },
    };
  });
}

export async function initializeUserScores(projId?: string) {
  if (projId) await requireTeam(projId, true);
  else await requireUser();
  return { success: true, message: "Scores are calculated from tasks", initializedUsers: 0 };
}

export async function migrateTasksToTaskPool() {
  await requireUser();
  return { success: true, message: "Tasks are already migrated to the PostgreSQL task pool" };
}

export async function saveTeamCompatibilityScore(
  orgId: string,
  projectId: string,
  userEmail: string,
  scores: {
    communication_score: number;
    collaboration_score: number;
    technical_score: number;
    leadership_score: number;
    overall_score: number;
  }
) {
  return perform(async () => {
    const a = await requireTeam(projectId);
    const group = await resolveGroup(orgId);
    if (group?.id !== a.group.id) throw new Error("Team does not belong to group");
    const member = (await teamPeople(a.team.id)).find(
      (p) => p.user.email === normalizeEmail(userEmail)
    );
    if (!member) throw new Error("User not in team");
    if (Object.values(scores).some((n) => !Number.isFinite(n) || n < 0 || n > 100))
      throw new Error("Scores must be between 0 and 100");
    const row = await insertCompatibilityScore({
      groupId: a.group.id,
      teamId: a.team.id,
      userId: member.user.id,
      communicationScore: String(scores.communication_score),
      collaborationScore: String(scores.collaboration_score),
      technicalScore: String(scores.technical_score),
      leadershipScore: String(scores.leadership_score),
      overallScore: String(scores.overall_score),
    });
    return { score_id: row.id };
  });
}

export async function getTeamCompatibilityScores(orgId: string, projectId?: string) {
  return perform(async () => {
    const group = await requireGroup(orgId);
    const team = projectId ? await requireTeam(projectId) : null;
    if (team && team.group.id !== group.group.id) throw new Error("Team does not belong to group");
    if (!team && group.membership.role !== "admin")
      throw new Error("Group admin permission required");
    const rows = await listCompatibilityScores(group.group.id, team?.team.id);
    return {
      data: rows.map(({ score, email }) => ({
        id: score.id,
        org_id: score.groupId,
        project_id: score.teamId,
        user_email: email,
        communication_score: Number(score.communicationScore),
        collaboration_score: Number(score.collaborationScore),
        technical_score: Number(score.technicalScore),
        leadership_score: Number(score.leadershipScore),
        overall_score: Number(score.overallScore),
        last_updated: score.measuredAt,
      })),
    };
  });
}

export async function saveTeamAnalysis(projId: string, analysis: unknown) {
  return perform(async () => {
    const a = await requireTeam(projId);
    if (!analysis || typeof analysis !== "object") throw new Error("Invalid team analysis");
    const bytes = Buffer.from(JSON.stringify(analysis));
    const file = await storeFile(
      `team_analysis/${a.team.id}/${crypto.randomUUID()}/analysis.json`,
      bytes,
      "application/json"
    );
    const timestamp = now();
    await insertTeamAnalysis({
      teamId: a.team.id,
      storageObjectId: file.id,
      payload: analysis,
      analyzedAt: timestamp,
    });
    return { message: "Team analysis saved successfully", timestamp };
  });
}

export async function getTeamAnalysis(projId: string) {
  return perform(async () => {
    const a = await requireTeam(projId);
    const result = await findLatestTeamAnalysis(a.team.id);
    if (!result) throw new Error("No analysis found");
    return {
      data: {
        analysis: result.payload as TeamCompatibilityAnalysis,
        timestamp: isoTimestamp(result.analyzedAt || result.createdAt),
      },
    };
  });
}
