import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getTeam, getStages } from "@/lib/server/services/queries";
import { getProjectStats } from "@/lib/server/services/analytics";
export default async function Page({ params }: { params: Promise<{ projId: string }> }) {
  const { projId } = await params;
  return (
    <WorkspaceHydration
      queries={[
        [`team:${projId}`, () => getTeam(projId)],
        [`stages:${projId}`, () => getStages(projId)],
        [
          `stats:${projId}`,
          async () => {
            const result = await getProjectStats(projId);
            if (!result.success) throw new Error(result.message);
            return result.data || null;
          },
        ],
      ]}
    >
      <ClientPage />
    </WorkspaceHydration>
  );
}
