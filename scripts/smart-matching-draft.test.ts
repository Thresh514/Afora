import assert from "node:assert/strict";
import test from "node:test";
import {
  createMatchingDraft,
  matchingDestinationProblem,
  matchingUpdates,
  moveMatchingMember,
  type MatchingPreview,
} from "../lib/smart-matching-draft.ts";

const alpha = "20823bcb-06e3-48fa-90f4-4a14af439a6f";
const beta = "aaa23bcb-06e3-48fa-90f4-4a14af439a6f";
const existing = "existing@example.test";
const suggested = "ai-member@example.test";
const waiting = "waiting@example.test";
const preview: MatchingPreview = {
  teams: [
    {
      projectId: alpha,
      projectTitle: "Alpha",
      capacity: 2,
      currentMembers: [existing],
      otherMemberCount: 0,
    },
    {
      projectId: beta,
      projectTitle: "Beta",
      capacity: 2,
      currentMembers: [existing],
      otherMemberCount: 0,
    },
  ],
  preview: [
    {
      projectId: alpha,
      projectTitle: "Alpha",
      currentMembers: [existing],
      spotsAvailable: 1,
      proposedNewMembers: [suggested],
      aiMatchingScore: 87,
      matchingReasoning: "Complementary skills.",
    },
  ],
  totalUnassigned: 2,
  remainingUnassignedMembers: [waiting],
};

test("repeated moves use the selected source and submit only changed teams", () => {
  const initial = createMatchingDraft(preview);
  let draft = moveMatchingMember(preview, initial, { email: suggested, source: alpha }, beta);
  assert.deepEqual(matchingUpdates(preview, draft), [
    { projectId: beta, members: [existing, suggested], expectedMembers: [existing] },
  ]);
  draft = moveMatchingMember(preview, draft, { email: suggested, source: beta }, null);
  assert.deepEqual(matchingUpdates(preview, draft), []);
  assert.deepEqual(draft.unassigned, [waiting, suggested]);
  draft = moveMatchingMember(preview, draft, { email: waiting, source: null }, alpha);
  assert.deepEqual(draft.unassigned, [suggested]);
  assert.deepEqual(draft.teams[alpha], [existing, waiting]);
  assert.deepEqual(initial.teams[alpha], [existing, suggested]);
});

test("full teams and duplicate destinations do not modify the preview", () => {
  const draft = createMatchingDraft(preview);
  assert.equal(
    matchingDestinationProblem(preview, draft, { email: waiting, source: null }, alpha),
    "Team is full"
  );
  assert.equal(moveMatchingMember(preview, draft, { email: waiting, source: null }, alpha), draft);
  assert.equal(moveMatchingMember(preview, draft, { email: existing, source: alpha }, beta), draft);
  assert.equal(moveMatchingMember(preview, draft, { email: existing, source: alpha }, null), draft);
});

test("moving an existing member from one team preserves their other team memberships", () => {
  const third = {
    projectId: "third-team",
    projectTitle: "Third team",
    capacity: 2,
    currentMembers: [],
    otherMemberCount: 0,
  };
  const data = { ...preview, teams: [...preview.teams, third] };
  const draft = moveMatchingMember(
    data,
    createMatchingDraft(data),
    { email: existing, source: alpha },
    third.projectId
  );
  assert.deepEqual(draft.teams[alpha], [suggested]);
  assert.deepEqual(draft.teams[beta], [existing]);
  assert.deepEqual(draft.teams[third.projectId], [existing]);
});
