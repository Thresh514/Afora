"use client";

import { useMemo } from "react";
import { useWorkspaceQuery } from "./useWorkspaceQuery";
import { getProfileAvatarUrlsByEmails } from "@/lib/client-queries";

export function normalizeMemberEmail(email: string) {
  return email.trim().toLowerCase();
}

export function displayPersonName(name: string | undefined, email: string) {
  const trimmed = name?.trim();
  return trimmed || email;
}

/** Loads profile image URLs and display names for the given emails (batched server-side). */
export function useProfileAvatarMap(emails: string[]) {
  const stableKey = useMemo(() => {
    const unique = [
      ...new Set(emails.map(normalizeMemberEmail).filter((e) => e.length > 0)),
    ].sort();
    return unique.join("|");
  }, [emails]);

  const [result] = useWorkspaceQuery(stableKey ? `avatars:${stableKey}` : null, () =>
    getProfileAvatarUrlsByEmails(stableKey.split("|"))
  );
  const map: Record<string, string> = result?.success ? result.urls : {};
  const names: Record<string, string> =
    result?.success && "names" in result && result.names ? result.names : {};

  const getUrl = (email: string) => map[normalizeMemberEmail(email)] || "";
  const getName = (email: string) => displayPersonName(names[normalizeMemberEmail(email)], email);
  const getInitial = (email: string) => getName(email).charAt(0).toUpperCase() || "?";

  return { map, names, getUrl, getName, getInitial };
}
