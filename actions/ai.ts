"use server";
import * as ai from "@/lib/server/services/ai";
export async function generateTeamTasks(teamId: string) {
  return ai.generateTeamTasks(teamId);
}
export async function analyzeAndSaveTeam(teamId: string) {
  return ai.analyzeAndSaveTeam(teamId);
}
