"use client";

import { useMemo } from "react";
import { useWorkspaceQuery } from "./useWorkspaceQuery";
import { getProfileAvatarUrlsByEmails } from "@/lib/client-queries";

export function normalizeMemberEmail(email: string) {
  return email.trim().toLowerCase();
}

/** Loads profile image URLs for the given emails (batched server-side). */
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

  const getUrl = (email: string) => map[normalizeMemberEmail(email)] || "";

  return { map, getUrl };
}
