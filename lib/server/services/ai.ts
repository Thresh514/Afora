import "server-only";
import { generateTask } from "@/lib/server/ai/generateTask";
import { analyzeTeamCompatibility } from "@/lib/server/ai/analyzeTeamCompatibility";
import { requireTeam } from "../authorization";
import { appResponses, groupResponses, teamPeople } from "../data/workspace";
import {
  appQuestions,
  projQuestions,
  teamCharterQuestions,
  type GeneratedTasks,
  type TeamCompatibilityAnalysis,
} from "@/types/types";
import { saveTeamAnalysis } from "./analytics";
import { perform } from "./shared";

export async function generateTeamTasks(teamId: string) {
  return perform(async () => {
    const { team } = await requireTeam(teamId);
    const charter = team.charterAnswers || [];
    if (charter.length < teamCharterQuestions.length)
      throw new Error("Please complete all team charter questions first");
    const people = (await teamPeople(team.id)).filter(
      (p) => p.user.email && (p.membership.role !== "admin" || p.user.allowTaskAssignment)
    );
    if (!people.length) throw new Error("No eligible team members");
    const responses = people.map((p) => ({
      email: p.user.email!,
      answers: groupResponses(p.membership),
    }));
    const userData = responses.map((p) => `{${p.email}:${p.answers.join(",")}}`);
    const members = responses.map((p) => ({
      email: p.email,
      skills: p.answers[0] || "",
      interests: p.answers[1] || "",
      careerGoals: p.answers[3] || "",
    }));
    const capabilities = members.map((p) => ({
      member_email: p.email,
      strengths: p.skills ? [p.skills] : [],
      skills: p.skills ? [p.skills] : [],
      role_suggestion: "Team Member",
      compatibility_score: 80,
    }));
    const output = await generateTask(
      projQuestions,
      userData,
      teamCharterQuestions,
      charter,
      members,
      capabilities
    );
    return { data: JSON.parse(output) as GeneratedTasks };
  });
}

export async function analyzeAndSaveTeam(teamId: string) {
  return perform(async () => {
    const { team } = await requireTeam(teamId);
    const people = (await teamPeople(team.id)).filter(
      (p) => p.user.email && (p.membership.role !== "admin" || p.user.allowGroupEvaluation)
    );
    if (!people.length)
      throw new Error(
        "No team member survey responses found. Complete both onboarding surveys before analysis."
      );
    const members = people.map((p) => ({
      email: p.user.email!,
      app: appResponses(p.onboarding),
      group: groupResponses(p.membership),
    }));
    const incomplete = members.filter(
      (m) =>
        m.app.length < appQuestions.length ||
        m.group.length < projQuestions.length ||
        [...m.app, ...m.group].some((answer) => !answer?.trim())
    );
    if (incomplete.length)
      throw new Error(
        `Cannot proceed with analysis. The following team members have not completed their surveys: ${incomplete.map((m) => m.email).join(", ")}`
      );
    const responses = members.map(
      (m) =>
        `User: ${m.email}\n${m.app.map((answer, i) => `Onboarding Question ${i + 1} Answer: ${answer}`).join("\n")}\n${m.group.map((answer, i) => `Project Onboarding Question ${i + 1}: ${answer}`).join("\n")}`
    );
    const output = await analyzeTeamCompatibility(
      appQuestions,
      responses,
      team.charterAnswers || [],
      projQuestions
    );
    const analysis = JSON.parse(output) as TeamCompatibilityAnalysis;
    const stored = await saveTeamAnalysis(team.id, analysis);
    if (!stored.success) throw new Error(stored.message);
    return { data: analysis, timestamp: stored.timestamp };
  });
}
