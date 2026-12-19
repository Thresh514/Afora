import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getStage, getTasks, getTeam } from "@/lib/server/services/queries";
import { getOverdueTasks } from "@/lib/server/services/tasks";
export default async function Page({
  params,
}: {
  params: Promise<{ projId: string; stageId: string }>;
}) {
  const { projId, stageId } = await params;
  return (
    <WorkspaceHydration
      queries={[
        [`team:${projId}`, () => getTeam(projId)],
        [`stage:${projId}:${stageId}`, () => getStage(projId, stageId)],
        [`tasks:${projId}:${stageId}`, () => getTasks(projId, stageId)],
        [`overdue:${projId}`, () => getOverdueTasks(projId)],
      ]}
    >
      <ClientPage />
    </WorkspaceHydration>
  );
}
