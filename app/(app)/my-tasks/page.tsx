import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getUserIncompleteTasks } from "@/lib/server/services/tasks";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const search = (Array.isArray(q) ? q[0] : q)?.trim() || "";
  return (
    <WorkspaceHydration
      queries={[[`my-tasks:${search}`, () => getUserIncompleteTasks(search || undefined)]]}
    >
      <ClientPage />
    </WorkspaceHydration>
  );
}
