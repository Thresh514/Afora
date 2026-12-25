import "server-only";
import { requireUser } from "@/lib/server/authorization";
import {
  workspacePreferencePatch,
  type WorkspacePreferencePatch,
} from "@/lib/workspace-preferences";
import { readWorkspacePreferences, saveWorkspacePreferences } from "../data/workspace-preferences";
import { perform } from "./shared";

export async function getWorkspacePreferences() {
  return perform(async () => ({
    preferences: await readWorkspacePreferences((await requireUser()).id),
  }));
}

export async function updateWorkspacePreferences(input: WorkspacePreferencePatch) {
  return perform(async () => {
    const user = await requireUser();
    const patch = workspacePreferencePatch.parse(input);
    return { preferences: await saveWorkspacePreferences(user.id, patch) };
  });
}
