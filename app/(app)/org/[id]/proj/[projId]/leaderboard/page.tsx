import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getProjectLeaderboard } from "@/lib/server/services/analytics";
export default async function Page({ params }: { params: Promise<{ projId: string }> }) {
  const { projId } = await params;
  return (
    <WorkspaceHydration queries={[[`leaderboard:${projId}`, () => getProjectLeaderboard(projId)]]}>
      <ClientPage />
    </WorkspaceHydration>
  );
}
