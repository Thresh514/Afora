import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getUserIncompleteTasks } from "@/lib/server/services/tasks";

export default function Page() {
  return (
    <WorkspaceHydration queries={[["my-tasks:", () => getUserIncompleteTasks()]]}>
      <ClientPage />
    </WorkspaceHydration>
  );
}
