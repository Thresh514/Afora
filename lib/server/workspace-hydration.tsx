import "server-only";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { withAuthenticatedUser } from "./authorization";
import { auth } from "@/lib/auth";
import { createWorkspaceQueryClient, workspaceQueryKey } from "@/lib/workspace-query-client";
import type { ReactNode } from "react";
import type { Session } from "next-auth";

type Prefetch = [key: string, load: () => Promise<unknown>];
export async function WorkspaceHydration({
  children,
  queries,
  session,
}: {
  children: ReactNode;
  queries: Prefetch[];
  session?: Session | null;
}) {
  const current = session ?? (await auth());
  const scope = current?.user.id || current?.user.email;
  if (!scope) return <>{children}</>;
  const client = createWorkspaceQueryClient();
  await withAuthenticatedUser(async () => {
    await Promise.all(
      queries.map(([key, queryFn]) =>
        client.prefetchQuery({ queryKey: workspaceQueryKey(scope, key), queryFn })
      )
    );
  });
  return <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>;
}
