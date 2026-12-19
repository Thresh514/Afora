import "server-only";
import { getGroupTeamRows } from "../data/teams";
import { appResponses, groupPeople, groupResponses, teamPeople } from "@/lib/server/data/workspace";
import { appQuestions, projQuestions } from "@/types/types";
import { matching, matchingWithExistingTeam } from "@/lib/server/ai/matching";

import { requireGroup } from "@/lib/server/authorization";
import { perform } from "./shared";
import { applyGroupAssignments } from "./teams";

export async function previewSmartAssignment(orgId: string, teamSize?: number) {
  return perform(async () => {
    const a = await requireGroup(orgId, true);
    const people = await groupPeople(a.group.id);
    const teamList = await getGroupTeamRows(a.group.id);
    const assigned = new Set<string>();
    const plans = [];
    const teams = [];
    for (const team of teamList) {
      const existing = await teamPeople(team.id);
      existing.forEach((p) => assigned.add(p.user.id));
      const current = existing.flatMap((p) => (p.user.email ? [p.user.email] : []));
      const capacity = team.teamSize || teamSize || 3;
      const spotsAvailable = Math.max(0, capacity - existing.length);
      teams.push({
        projectId: team.id,
        projectTitle: team.title,
        capacity,
        currentMembers: current,
        otherMemberCount: existing.length - current.length,
      });
      if (spotsAvailable) plans.push({ team, existing, current, spotsAvailable });
    }
    let remaining = people.filter(
      (p) =>
        p.user.email &&
        !assigned.has(p.user.id) &&
        (p.membership.role !== "admin" || p.user.allowMatching)
    );
    const totalUnassigned = remaining.length;
    const preview: Array<{
      projectId: string;
      projectTitle: string;
      currentMembers: string[];
      spotsAvailable: number;
      proposedNewMembers: string[];
      aiMatchingScore: number | null;
      matchingReasoning: string;
    }> = [];
    const questions = [...appQuestions, ...projQuestions];
    const asText = (p: (typeof people)[number]) =>
      `Member: ${p.user.email}\n${questions.map((q, i) => `${q}\n${[...appResponses(p.onboarding), ...groupResponses(p.membership)][i] || "Not provided"}`).join("\n")}`;
    for (const plan of plans.sort((a, b) => a.spotsAvailable - b.spotsAvailable)) {
      if (!remaining.length) break;
      const size = Math.min(plan.spotsAvailable, remaining.length);
      let chosen: string[] = [];
      let matchingReasoning = "Filled from available members; no AI feedback for this lineup.";
      let aiMatchingScore: number | null = null;
      try {
        const candidates = remaining.map(asText);
        const response = plan.existing.length
          ? await matchingWithExistingTeam(size, questions, candidates, plan.existing.map(asText))
          : await matching(size, questions, candidates);
        const parsed = JSON.parse(response);
        const selection: Array<string> = Array.isArray(parsed.groups?.[0]) ? parsed.groups[0] : [];
        chosen = [
          ...new Set(
            selection
              .map(
                (value) =>
                  remaining.find((p) => p.user.email === value || p.user.displayName === value)
                    ?.user.email
              )
              .filter((v): v is string => Boolean(v))
          ),
        ].slice(0, size);
        if (chosen.length === size) {
          const score = parsed.compatibility_score;
          if (typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 100)
            aiMatchingScore = score;
          matchingReasoning =
            typeof parsed.matching_reasoning === "string" ? parsed.matching_reasoning.trim() : "";
        }
      } catch (error) {
        console.error("AI matching unavailable", error);
      }
      for (const p of remaining)
        if (chosen.length < size && p.user.email && !chosen.includes(p.user.email))
          chosen.push(p.user.email);
      remaining = remaining.filter((p) => !chosen.includes(p.user.email!));
      preview.push({
        projectId: plan.team.id,
        projectTitle: plan.team.title,
        currentMembers: plan.current,
        spotsAvailable: plan.spotsAvailable,
        proposedNewMembers: chosen,
        aiMatchingScore,
        matchingReasoning,
      });
    }
    return {
      teams,
      preview,
      totalUnassigned,
      totalProjectsNeedingMembers: plans.length,
      totalAssigned: totalUnassigned - remaining.length,
      remainingUnassigned: remaining.length,
      remainingUnassignedMembers: remaining.flatMap((p) => (p.user.email ? [p.user.email] : [])),
      message: `Matched ${totalUnassigned - remaining.length} members`,
    };
  });
}

export async function autoAssignMembersToProjects(orgId: string, teamSize?: number) {
  const p = await previewSmartAssignment(orgId, teamSize);
  if (!p.success || !p.preview) return p;
  return applyGroupAssignments(
    orgId,
    p.preview.map((x) => ({
      projectId: x.projectId,
      members: [...x.currentMembers, ...x.proposedNewMembers],
    }))
  );
}
