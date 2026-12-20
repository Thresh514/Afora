import SignedInLanding from "@/components/SignedInLanding";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getUserIncompleteTasks } from "@/lib/server/services/tasks";

export default function Home() {
  return (
    <WorkspaceHydration queries={[["my-tasks:", () => getUserIncompleteTasks()]]}>
      <main className="flex h-full w-full min-w-0">
        <SignedInLanding />
      </main>
    </WorkspaceHydration>
  );
}
