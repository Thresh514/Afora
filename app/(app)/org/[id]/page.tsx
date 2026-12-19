import ClientPage from "./client-page";
import { auth } from "@/lib/auth";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getGroup, getGroupTeams, getMyGroupMembership } from "@/lib/server/services/queries";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  return (
    <WorkspaceHydration
      session={session}
      queries={[
        [`group:${id}`, () => getGroup(id)],
        [`teams:${id}`, () => getGroupTeams(id)],
        [`membership:${id}:${session?.user.email}`, () => getMyGroupMembership(id)],
      ]}
    >
      <ClientPage />
    </WorkspaceHydration>
  );
}
