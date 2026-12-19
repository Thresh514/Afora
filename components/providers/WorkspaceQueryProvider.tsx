"use client";
import { QueryClientProvider } from "@tanstack/react-query";
import { getWorkspaceQueryClient } from "@/lib/workspace-query-client";
import { useSession } from "next-auth/react";
import { useEffect, useRef, type ReactNode } from "react";

export function WorkspaceQueryProvider({ children }: { children: ReactNode }) {
  const client = getWorkspaceQueryClient();
  const { data, status } = useSession();
  const scope = data?.user.id || data?.user.email;
  const previous = useRef<string | undefined>(scope);
  useEffect(() => {
    if (status === "loading") return;
    if (previous.current && previous.current !== scope) {
      client.removeQueries({ queryKey: ["workspace", previous.current] });
    }
    if (status === "unauthenticated") client.removeQueries({ queryKey: ["workspace"] });
    previous.current = scope;
  }, [client, scope, status]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
