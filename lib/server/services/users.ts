import "server-only";
import { getSharedUserIds, findUsersByEmail, saveOnboarding, updateUser } from "../data/users";
import { getUserMemberships } from "../data/groups";
import crypto from "node:crypto";
import { avatarUrl, now } from "@/lib/server/data/workspace";
import { OnboardingPayload } from "@/types/types";

import { requireUser } from "@/lib/server/authorization";
import { perform, uniqueEmails } from "./shared";

export async function getPublicProfile(email: string) {
  return perform(async () => {
    const actor = await requireUser();
    const memberships = await getUserMemberships(actor.id);
    const accessible = new Set([actor.id]);
    const shared = await getSharedUserIds(memberships.map((m) => m.groupId));
    shared.forEach((p) => accessible.add(p.id));
    const [profile] = await findUsersByEmail(uniqueEmails([email]));
    if (!profile?.email || !accessible.has(profile.id)) throw new Error("Profile not found");
    return {
      email: profile.email,
      displayName: profile.displayName?.trim() || profile.email,
      avatarUrl: avatarUrl(profile),
      gender: profile.gender || "",
      demographic: profile.demographic || "",
      portfolioUrl: profile.portfolioUrl || "",
      verified: profile.profileState === "profile",
    };
  });
}

export async function getProfileAvatarUrlsByEmails(emails: string[]) {
  return perform(async () => {
    const user = await requireUser();
    const memberships = await getUserMemberships(user.id);
    const accessible = new Set([user.id]);
    const shared = await getSharedUserIds(memberships.map((m) => m.groupId));
    shared.forEach((p) => accessible.add(p.id));
    const rows = await findUsersByEmail(uniqueEmails(emails).slice(0, 100));
    const visible = rows.filter((p) => p.email && accessible.has(p.id));
    return {
      urls: Object.fromEntries(visible.map((p) => [p.email!, avatarUrl(p)])),
      names: Object.fromEntries(visible.map((p) => [p.email!, p.displayName?.trim() || p.email!])),
    };
  });
}

export async function setUserOnboardingSurvey(payload: OnboardingPayload) {
  return perform(async () => {
    const actor = await requireUser();
    if (!payload.phone?.trim() || !payload.softSkills?.length || !payload.targetIndustry?.length)
      throw new Error("Complete all required onboarding fields");
    const securityCode = crypto.randomBytes(16).toString("hex").toUpperCase();
    const codeHash = crypto.createHash("sha256").update(securityCode).digest("hex");
    const responses = [
      payload.softSkills.join(","),
      payload.targetIndustry.join(","),
      payload.aspirations?.trim() || "",
    ];
    await saveOnboarding(
      actor.id,
      {
        phone: payload.phone.trim(),
        phoneVerified: false,
        backupPhones: payload.backupPhones || [],
        notificationPreference: payload.notificationPreference,
        notificationPermissionGranted: payload.notificationPermissionGranted,
      },
      {
        softSkills: payload.softSkills,
        targetIndustries: payload.targetIndustry,
        aspirations: payload.aspirations?.trim() || null,
        legacyResponses: responses,
      },
      { codeHash, hashScheme: "sha256", issuedAt: now(), usedAt: null, revokedAt: null }
    );
    return { securityCode };
  });
}

export async function getUserMatchingPreference() {
  return perform(async () => {
    const user = await requireUser();
    return {
      allowMatching: user.allowMatching,
      allowTaskAssignment: user.allowTaskAssignment,
      allowGroupEvaluation: user.allowGroupEvaluation,
    };
  });
}

export async function updateUserParticipationPreferences(input: {
  allowMatching?: boolean;
  allowTaskAssignment?: boolean;
  allowGroupEvaluation?: boolean;
}) {
  return perform(async () => {
    const user = await requireUser();
    const changes: {
      allowMatching?: boolean;
      allowTaskAssignment?: boolean;
      allowGroupEvaluation?: boolean;
      matchingPreferenceUpdatedAt?: string;
      taskAssignmentPreferenceUpdatedAt?: string;
      groupEvaluationPreferenceUpdatedAt?: string;
      updatedAt: string;
    } = { updatedAt: now() };
    if (typeof input.allowMatching === "boolean") {
      changes.allowMatching = input.allowMatching;
      changes.matchingPreferenceUpdatedAt = now();
    }
    if (typeof input.allowTaskAssignment === "boolean") {
      changes.allowTaskAssignment = input.allowTaskAssignment;
      changes.taskAssignmentPreferenceUpdatedAt = now();
    }
    if (typeof input.allowGroupEvaluation === "boolean") {
      changes.allowGroupEvaluation = input.allowGroupEvaluation;
      changes.groupEvaluationPreferenceUpdatedAt = now();
    }
    await updateUser(user.id, changes);
    return {};
  });
}

export async function updateUserMatchingPreference(allowMatching: boolean) {
  return updateUserParticipationPreferences({ allowMatching });
}

export async function getAnimationPreference() {
  return perform(async () => ({ animationsEnabled: (await requireUser()).animationsEnabled }));
}

export async function updateAnimationPreference(animationsEnabled: boolean) {
  return perform(async () => {
    const a = await requireUser();
    await updateUser(a.id, { animationsEnabled, animationPreferenceUpdatedAt: now() });
    return {};
  });
}
