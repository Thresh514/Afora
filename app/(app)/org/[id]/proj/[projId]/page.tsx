import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getTeam, getStages, getTeamTasks } from "@/lib/server/services/queries";
export default async function Page({ params }: { params: Promise<{ projId: string }> }) {
  const { projId } = await params;
  return (
    <WorkspaceHydration
      queries={[
        [`team:${projId}`, () => getTeam(projId)],
        [`stages:${projId}`, () => getStages(projId)],
        [`tasks:${projId}`, () => getTeamTasks(projId)],
      ]}
    >
      <ClientPage />
    </WorkspaceHydration>
  );
}
