"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { useUser } from "@/lib/auth-client";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getWorkspacePreferences } from "@/lib/client-queries";
import { updateWorkspacePreferences } from "@/actions/workspace-preferences";
import { workspaceQueryKey } from "@/lib/workspace-query-client";
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  WORKSPACE_PREFERENCES_QUERY,
  type WorkspacePreferences,
  type WorkspacePreferencePatch,
} from "@/lib/workspace-preferences";

type PreferencesContext = {
  preferences: WorkspacePreferences;
  loading: boolean;
  unavailable: boolean;
  saving: boolean;
  update: (patch: WorkspacePreferencePatch) => Promise<boolean>;
};

const WorkspacePreferencesContext = createContext<PreferencesContext>({
  preferences: DEFAULT_WORKSPACE_PREFERENCES,
  loading: false,
  unavailable: true,
  saving: false,
  update: async () => false,
});

export function WorkspacePreferencesProvider({ children }: { children: ReactNode }) {
  const { user } = useUser();
  const scope = user?.id || user?.email;
  const client = useQueryClient();
  const [result, loading, error] = useWorkspaceQuery(
    WORKSPACE_PREFERENCES_QUERY,
    getWorkspacePreferences
  );
  const preferences = result?.success ? result.preferences : DEFAULT_WORKSPACE_PREFERENCES;
  const unavailable = Boolean(error || result?.success === false);
  const { theme, setTheme } = useTheme();
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    if (preferences.theme) setTheme(preferences.theme);
  }, [preferences.theme, setTheme]);

  async function update(patch: WorkspacePreferencePatch) {
    if (!scope || pending.current || loading || unavailable || !result?.success) return false;
    const key = workspaceQueryKey(scope, WORKSPACE_PREFERENCES_QUERY);
    const previous = result;
    pending.current = true;
    setSaving(true);
    try {
      await client.cancelQueries({ queryKey: key, exact: true });
      client.setQueryData(key, { success: true, preferences: { ...preferences, ...patch } });
      const next = await updateWorkspacePreferences(patch);
      if (!next.success) throw new Error(next.message);
      client.setQueryData(key, next);
      return true;
    } catch {
      client.setQueryData(key, previous);
      if (patch.theme) setTheme(previous.preferences.theme ?? theme ?? "light");
      toast.error("Unable to save preference. Please try again.");
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
      void client.invalidateQueries({ queryKey: key, exact: true });
    }
  }

  return (
    <WorkspacePreferencesContext.Provider
      value={{ preferences, loading, unavailable, saving, update }}
    >
      {children}
    </WorkspacePreferencesContext.Provider>
  );
}

export function useWorkspacePreferences() {
  return useContext(WorkspacePreferencesContext);
}
