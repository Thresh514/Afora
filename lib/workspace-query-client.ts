import { QueryClient } from "@tanstack/react-query";

export const workspaceQueryKey = (scope: string, key: string) => ["workspace", scope, key] as const;
export function createWorkspaceQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        gcTime: 5 * 60_000,
        retry: false,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
    },
  });
}
let browserClient: QueryClient | undefined;
export function getWorkspaceQueryClient() {
  if (typeof window === "undefined") return createWorkspaceQueryClient();
  return (browserClient ??= createWorkspaceQueryClient());
}
