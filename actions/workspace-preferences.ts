"use server";
import { updateWorkspacePreferences as update } from "@/lib/server/services/workspace-preferences";
import type { WorkspacePreferencePatch } from "@/lib/workspace-preferences";

export async function updateWorkspacePreferences(patch: WorkspacePreferencePatch) {
  return update(patch);
}
