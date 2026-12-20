import "server-only";
import {
  insertGroup,
  deleteGroup,
  insertMembership,
  updateMembership,
  updateGroup,
  deleteMembership,
} from "../data/groups";
import { findGroupMembership } from "../data/workspace";
import axios from "axios";
import { findUser, groupPeople, resolveGroup } from "@/lib/server/data/workspace";

import { requireGroup, requireUser } from "@/lib/server/authorization";
import { perform, nonempty } from "./shared";
import { notifyUser, notifyUsers, orgLink, personName } from "./notifications";

export async function createNewOrganization(title: string, description: string) {
  return perform(async () => {
    const user = await requireUser();
    const group = await insertGroup(nonempty(title, "Group name"), description.trim(), user.id);
    return { orgId: group.id, groupId: group.id };
  });
}

export async function deleteOrg(orgId: string) {
  return perform(async () => {
    const a = await requireGroup(orgId, true);
    const members = await groupPeople(a.group.id);
    await deleteGroup(a.group.id);
    await notifyUsers(
      members.map((p) => p.user.id),
      {
        type: "follow",
        title: "Group deleted",
        description: `${a.group.title} was deleted.`,
        link: "/home",
      },
      a.user.id
    );
    return {};
  });
}

export async function setGroupStarred(orgId: string, starred: boolean) {
  return perform(async () => {
    const a = await requireGroup(orgId);
    await updateMembership(a.membership.id, { starred: Boolean(starred) });
    return { starred: Boolean(starred) };
  });
}

export async function leaveGroup(orgId: string) {
  return perform(async () => {
    const a = await requireGroup(orgId);
    if (a.membership.role === "admin")
      throw new Error(
        "Group admins cannot exit the group. Delete the group or transfer admin first."
      );
    await deleteMembership(a.membership.id, a.group.id, a.user.id);
    const remaining = await groupPeople(a.group.id);
    await notifyUsers(
      remaining.map((p) => p.user.id),
      {
        type: "follow",
        title: "Member left",
        description: `${personName(a.user)} left ${a.group.title}.`,
        link: orgLink(a.group.id),
      },
      a.user.id
    );
    return {};
  });
}

export async function inviteUserToOrg(orgId: string, email: string, access: string) {
  return perform(async () => {
    const actor = await requireUser();
    const group = await resolveGroup(orgId.trim());
    if (!group) throw new Error("Group not found");
    if (access !== "admin" && access !== "member") throw new Error("Invalid group role");
    const target = await findUser(email);
    if (!target) throw new Error("User not found");
    if (target.id !== actor.id || access !== "member") await requireGroup(group.id, true);
    const existing = await findGroupMembership(group.id, target.id);
    if (existing) return { groupId: group.id, message: "User is already in the group" };
    await insertMembership(group.id, target.id, access);
    await notifyUser(
      target.id,
      {
        type: "follow",
        title: "Added to organization",
        description: `${personName(actor)} added you to ${group.title} as ${access}.`,
        link: orgLink(group.id),
      },
      actor.id
    );
    return { groupId: group.id, message: "User joined the group" };
  });
}

export async function setProjOnboardingSurvey(orgId: string, responses: string[]) {
  return perform(async () => {
    const a = await requireGroup(orgId);
    const [hardSkills, communicationStyle, teamPreferences, extremePreferences, availabilityText] =
      responses;
    let availability: unknown = null;
    try {
      const parsed = JSON.parse(availabilityText || "null");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) availability = parsed;
    } catch {}
    await updateMembership(a.membership.id, {
      hardSkills,
      communicationStyle,
      teamPreferences,
      extremePreferences,
      availability,
      availabilityText: availability ? null : availabilityText,
    });
    return {};
  });
}

export async function searchPexelsImages(query: string) {
  return perform(async () => {
    await requireUser();
    const response = await axios.get("https://api.pexels.com/v1/search", {
      headers: { Authorization: process.env.PEXELS_API_KEY },
      params: { query: nonempty(query, "Search"), per_page: 9 },
    });
    return {
      urls: (response.data.photos || []).map((p: { src: { original: string } }) => p.src.original),
    };
  });
}

export async function setAllowMemberTeamCreation(orgId: string, allowed: boolean) {
  return perform(async () => {
    const a = await requireGroup(orgId, true);
    await updateGroup(a.group.id, { allowMemberTeamCreation: Boolean(allowed) });
    return { allowMemberTeamCreation: Boolean(allowed) };
  });
}

export async function setBgImage(orgId: string, imageUrl: string) {
  return perform(async () => {
    const a = await requireGroup(orgId, true);
    const url = new URL(imageUrl);
    if (
      url.protocol !== "https:" ||
      !["images.pexels.com", "pexels.com", "www.pexels.com"].includes(url.hostname)
    )
      throw new Error("Invalid background image URL");
    await updateGroup(a.group.id, { backgroundUrl: imageUrl, backgroundObjectId: null });
    return {};
  });
}
