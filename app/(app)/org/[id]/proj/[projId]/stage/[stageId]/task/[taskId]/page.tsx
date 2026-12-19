import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getStage, getTask, getTaskComments } from "@/lib/server/services/queries";
import { getStageLockStatus } from "@/lib/server/services/tasks";
import { getTaskFiles } from "@/lib/server/services/files";
export default async function Page({
  params,
}: {
  params: Promise<{ projId: string; stageId: string; taskId: string }>;
}) {
  const { projId, stageId, taskId } = await params;
  return (
    <WorkspaceHydration
      queries={[
        [`stage:${projId}:${stageId}`, () => getStage(projId, stageId)],
        [`task:${projId}:${stageId}:${taskId}`, () => getTask(projId, stageId, taskId)],
        [`comments:${projId}:${stageId}:${taskId}`, () => getTaskComments(projId, stageId, taskId)],
        [`files:${projId}:${stageId}:${taskId}`, () => getTaskFiles(projId, stageId, taskId)],
        [`stage-locks:${projId}`, () => getStageLockStatus(projId)],
      ]}
    >
      <ClientPage />
    </WorkspaceHydration>
  );
}
