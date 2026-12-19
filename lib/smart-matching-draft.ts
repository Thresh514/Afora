import type { previewSmartAssignment } from "./client-actions";

export type MatchingPreview = Pick<
  Extract<Awaited<ReturnType<typeof previewSmartAssignment>>, { success: true }>,
  "teams" | "preview" | "totalUnassigned" | "remainingUnassignedMembers"
>;

export type MatchingDraft = {
  teams: Record<string, string[]>;
  unassigned: string[];
};

export type MatchingSelection = { email: string; source: string | null };

export function createMatchingDraft(preview: MatchingPreview): MatchingDraft {
  const suggestions = new Map(preview.preview.map((team) => [team.projectId, team]));
  return {
    teams: Object.fromEntries(
      preview.teams.map((team) => [
        team.projectId,
        [
          ...new Set([
            ...team.currentMembers,
            ...(suggestions.get(team.projectId)?.proposedNewMembers ?? []),
          ]),
        ],
      ])
    ),
    unassigned: [...preview.remainingUnassignedMembers],
  };
}

export function matchingDestinationProblem(
  preview: MatchingPreview,
  draft: MatchingDraft,
  { email, source }: MatchingSelection,
  destination: string | null
) {
  if (source === destination) return "Current location";
  if (destination === null) {
    return Object.entries(draft.teams).some(
      ([id, members]) => id !== source && members.includes(email)
    )
      ? "Still assigned to another team"
      : null;
  }
  const team = preview.teams.find((team) => team.projectId === destination);
  if (!team) return "Team not found";
  const members = draft.teams[destination];
  if (members.includes(email)) return "Already on this team";
  if (members.length + team.otherMemberCount >= team.capacity) return "Team is full";
  return null;
}

export function moveMatchingMember(
  preview: MatchingPreview,
  draft: MatchingDraft,
  selection: MatchingSelection,
  destination: string | null
): MatchingDraft {
  const { email, source } = selection;
  const members = source === null ? draft.unassigned : draft.teams[source];
  if (
    !members?.includes(email) ||
    matchingDestinationProblem(preview, draft, selection, destination)
  )
    return draft;

  const teams = { ...draft.teams };
  if (source !== null) teams[source] = members.filter((member) => member !== email);
  if (destination !== null) teams[destination] = [...teams[destination], email];
  return {
    teams,
    unassigned:
      source === null
        ? draft.unassigned.filter((member) => member !== email)
        : destination === null
          ? [...draft.unassigned, email]
          : draft.unassigned,
  };
}

export function sameMatchingMembers(left: string[], right: string[]) {
  const members = new Set(left);
  return members.size === right.length && right.every((member) => members.has(member));
}

export function matchingUpdates(preview: MatchingPreview, draft: MatchingDraft) {
  return preview.teams.flatMap(({ projectId, currentMembers }) => {
    const members = draft.teams[projectId];
    return sameMatchingMembers(members, currentMembers)
      ? []
      : [{ projectId, members, expectedMembers: currentMembers }];
  });
}
