import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import {
  teamLeaderboard,
  teamAnalyses,
  teamCompatibilityScores,
  users,
} from "@/database/postgres/drizzle-schema";

export async function listLeaderboardRows(teamId: string) {
  return getNeonDb()
    .select({
      score: {
        userId: teamLeaderboard.userId,
        totalPoints: teamLeaderboard.totalPoints,
        tasksCompleted: teamLeaderboard.tasksCompleted,
        tasksAssigned: teamLeaderboard.tasksAssigned,
        averageCompletionHours: teamLeaderboard.averageCompletionHours,
        streak: teamLeaderboard.streak,
      },
      email: users.email,
    })
    .from(teamLeaderboard)
    .innerJoin(users, eq(teamLeaderboard.userId, users.id))
    .where(eq(teamLeaderboard.teamId, teamId))
    .orderBy(desc(teamLeaderboard.totalPoints), asc(users.email));
}
export async function insertCompatibilityScore(score: typeof teamCompatibilityScores.$inferInsert) {
  const [row] = await getNeonDb().insert(teamCompatibilityScores).values(score).returning();
  return row;
}
export async function listCompatibilityScores(groupId: string, teamId?: string) {
  return getNeonDb()
    .select({ score: teamCompatibilityScores, email: users.email })
    .from(teamCompatibilityScores)
    .innerJoin(users, eq(teamCompatibilityScores.userId, users.id))
    .where(
      and(
        eq(teamCompatibilityScores.groupId, groupId),
        teamId ? eq(teamCompatibilityScores.teamId, teamId) : undefined
      )
    )
    .orderBy(desc(teamCompatibilityScores.overallScore));
}
export async function insertTeamAnalysis(analysis: typeof teamAnalyses.$inferInsert) {
  await getNeonDb().insert(teamAnalyses).values(analysis);
}
export async function findLatestTeamAnalysis(teamId: string) {
  return getNeonDb().query.teamAnalyses.findFirst({
    where: eq(teamAnalyses.teamId, teamId),
    orderBy: desc(teamAnalyses.analyzedAt),
  });
}
