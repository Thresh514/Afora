import "server-only";
import { inArray, eq, sql } from "drizzle-orm";
import { userWorkspacePreferences } from "@/database/postgres/drizzle-schema";
import { getNeonDb } from "@/lib/neon/db";
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  type WorkspacePreferencePatch,
} from "@/lib/workspace-preferences";

export async function readWorkspacePreferences(userId: string) {
  const [row] = await getNeonDb()
    .select()
    .from(userWorkspacePreferences)
    .where(eq(userWorkspacePreferences.userId, userId));
  return { ...DEFAULT_WORKSPACE_PREFERENCES, ...row?.preferences };
}

export async function readWorkspacePreferencePatches(userIds: string[]) {
  if (!userIds.length) return new Map<string, WorkspacePreferencePatch>();
  const rows = await getNeonDb()
    .select()
    .from(userWorkspacePreferences)
    .where(inArray(userWorkspacePreferences.userId, userIds));
  return new Map(rows.map((row) => [row.userId, row.preferences]));
}

export async function saveWorkspacePreferences(userId: string, patch: WorkspacePreferencePatch) {
  const [row] = await getNeonDb()
    .insert(userWorkspacePreferences)
    .values({ userId, preferences: patch })
    .onConflictDoUpdate({
      target: userWorkspacePreferences.userId,
      set: { preferences: sql`${userWorkspacePreferences.preferences} || excluded.preferences` },
    })
    .returning({ preferences: userWorkspacePreferences.preferences });
  return { ...DEFAULT_WORKSPACE_PREFERENCES, ...row.preferences };
}
