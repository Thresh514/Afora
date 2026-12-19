"use client";
import { useQuery } from "@tanstack/react-query";
import { useAuth, useUser } from "@/lib/auth-client";
import { getWorkspaceQueryClient, workspaceQueryKey } from "@/lib/workspace-query-client";

export function invalidateWorkspace() {
  if (typeof window !== "undefined")
    void getWorkspaceQueryClient().invalidateQueries({ queryKey: ["workspace"] });
}
export function useWorkspaceQuery<T>(key: string | null, load: () => Promise<T>) {
  const { user } = useUser();
  const { isLoaded } = useAuth();
  const scope = user?.id || user?.email;
  const enabled = Boolean(scope && key);
  const query = useQuery({
    queryKey: workspaceQueryKey(scope || "anonymous", key || "disabled"),
    queryFn: load,
    enabled,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  // Permission failures can occur while revalidating; never keep showing the previous response.
  return [
    enabled && !query.isError ? query.data : undefined,
    Boolean(key) && ((!scope && !isLoaded) || (enabled && query.isPending)),
    enabled ? query.error : null,
  ] as const;
}
