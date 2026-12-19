import ClientPage from "./client-page";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getIsGroupAdmin } from "@/lib/server/services/queries";
import { getUserMatchingPreference } from "@/lib/server/services/users";
export default function Page() {
  return (
    <WorkspaceHydration
      queries={[
        ["me:group-admin", getIsGroupAdmin],
        ["preferences:participation", getUserMatchingPreference],
      ]}
    >
      <ClientPage />
    </WorkspaceHydration>
  );
}
