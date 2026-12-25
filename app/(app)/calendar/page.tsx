import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getUserIncompleteTasks } from "@/lib/server/services/tasks";

// import { getMyMeetings } from "@/lib/server/services/meetings";

export default function Page() {
  return (
    <WorkspaceHydration
      queries={[
        ["my-tasks:", () => getUserIncompleteTasks()],
        // ["my-meetings", getMyMeetings],
      ]}
    >
      <ClientPage />
    </WorkspaceHydration>
  );
}
