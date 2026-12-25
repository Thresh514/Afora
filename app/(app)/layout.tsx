import { WorkspacePreferencesProvider } from "@/components/providers/WorkspacePreferencesProvider";
import { getWorkspacePreferences } from "@/lib/server/services/workspace-preferences";
import { WORKSPACE_PREFERENCES_QUERY } from "@/lib/workspace-preferences";
import MascotCompanion from "@/components/MascotCompanion";
import { InitialUserProvider } from "@/lib/auth-client";
import { WorkspaceHydration } from "@/lib/server/workspace-hydration";
import { getMyGroups, getMyProfile, getMyTeams } from "@/lib/server/services/queries";
import { getMyNotifications } from "@/lib/server/services/notifications";
import { getAnimationPreference } from "@/lib/server/services/users";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Header from "@/components/Header";
import AppOnboarding from "@/components/AppOnboarding";
import { SidebarProvider } from "@/components/ui/sidebar";
import MySidebar from "@/components/MySidebar";
import StoreProvider from "../StoreProvider";
import { AnimationProvider } from "@/components/providers/AnimationContext";
import localFont from "next/font/local";

const displayFont = localFont({
  src: "../fonts/GeistVF.woff",
  weight: "100 900",
  variable: "--workspace-display-font",
  display: "swap",
});

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user.email) redirect("/login");

  return (
    <InitialUserProvider user={session.user}>
      <WorkspaceHydration
        session={session}
        queries={[
          [`my-groups:${session.user.email}`, getMyGroups],
          [`my-teams:${session.user.email}`, getMyTeams],
          [`self:${session.user.email}`, getMyProfile],
          [`notifications:${session.user.email}`, getMyNotifications],
          ["preferences:animations", getAnimationPreference],
          [WORKSPACE_PREFERENCES_QUERY, getWorkspacePreferences],
        ]}
      >
        <WorkspacePreferencesProvider>
          <AnimationProvider>
            <SidebarProvider
              className={`afora-workspace flex flex-col h-screen ${displayFont.variable}`}
              style={
                {
                  "--sidebar-width": "14rem",
                  "--sidebar-width-icon": "5rem",
                  "--sidebar-width-mobile": "0rem",
                } as React.CSSProperties
              }
            >
              <Header />
              <div className="flex flex-1 overflow-hidden">
                <div className="flex h-full w-full">
                  <MySidebar />
                  <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                    <AppOnboarding />
                    <main className="flex-1 overflow-auto w-full bg-background">
                      <StoreProvider>
                        {children}
                        <MascotCompanion />
                      </StoreProvider>
                    </main>
                  </div>
                </div>
              </div>
            </SidebarProvider>
          </AnimationProvider>
        </WorkspacePreferencesProvider>
      </WorkspaceHydration>
    </InitialUserProvider>
  );
}
