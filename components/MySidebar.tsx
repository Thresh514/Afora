"use client";

import { getMyGroups, getMyTeams } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import PlayfulIcon, { type PlayfulIconName } from "./PlayfulIcon";
import { useWorkspacePreferences } from "@/components/providers/WorkspacePreferencesProvider";
import { useDailyQuest } from "@/hooks/useDailyQuest";
import { useUser } from "@/lib/auth-client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooterGroup,
} from "@/components/ui/sidebar";

const GROUP_MARKER_COLORS = [
  "#2563EB",
  "#EA580C",
  "#16A34A",
  "#4F46E5",
  "#9333EA",
  "#0891B2",
  "#DB2777",
  "#CA8A04",
];

function GroupDiamond({
  color,
  label,
  collapsed = false,
}: {
  color: string;
  label: string;
  collapsed?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      title={label}
      className={
        collapsed
          ? "absolute right-2 top-2 inline-block size-2 rotate-45 rounded-[1px]"
          : "inline-block size-2 shrink-0 rotate-45 rounded-[1px]"
      }
      style={{ backgroundColor: color }}
    />
  );
}

function SidebarEntry({
  href,
  title,
  active,
  tooltip,
  icon,
  color,
  colorLabel,
}: {
  href: string;
  title: string;
  active: boolean;
  tooltip: string;
  icon: PlayfulIconName;
  color: string;
  colorLabel: string;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={tooltip}>
        <Link href={href} aria-label={tooltip} className="relative">
          <span className="flex size-7 shrink-0 items-center justify-center">
            <PlayfulIcon name={icon} className="size-7" />
          </span>
          <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]:hidden">
            {title}
          </span>
          <span className="group-data-[collapsible=icon]:hidden">
            <GroupDiamond color={color} label={colorLabel} />
          </span>
          <span className="hidden group-data-[collapsible=icon]:block">
            <GroupDiamond color={color} label={colorLabel} collapsed />
          </span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function SidebarNav({
  pathname,
  groups,
  teams,
  groupsLoading = false,
  groupsError = false,
  teamsLoading = false,
  teamsError = false,
  questPending = false,
}: {
  pathname: string;
  groups: Array<{ orgId: string; title: string }>;
  teams: Array<{ teamId: string; title: string; groupId: string; groupTitle: string }>;
  groupsLoading?: boolean;
  groupsError?: boolean;
  teamsLoading?: boolean;
  teamsError?: boolean;
  questPending?: boolean;
}) {
  const groupList = useMemo(
    () =>
      [...groups].sort(
        (left, right) =>
          left.title.localeCompare(right.title) || left.orgId.localeCompare(right.orgId)
      ),
    [groups]
  );
  const groupColors = useMemo(() => {
    const colors = new Map<string, string>();
    groupList.forEach((group, index) => {
      colors.set(group.orgId, GROUP_MARKER_COLORS[index % GROUP_MARKER_COLORS.length]);
    });
    return colors;
  }, [groupList]);

  // Prefer the team for its nested pages, falling back to the group when the
  // team is not available in the sidebar.
  const activeTeam =
    !teamsLoading && !teamsError
      ? teams.find((team) => {
          const href = `/org/${team.groupId}/proj/${team.teamId}`;
          return pathname === href || pathname.startsWith(`${href}/`);
        })
      : undefined;

  return (
    <div className="h-full">
      <Sidebar collapsible="icon">
        <SidebarContent>
          <div className="flex-1">
            <SidebarGroup>
              <SidebarGroupLabel>Home</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === "/home"}>
                      <Link href="/home" aria-label="Home" className="flex items-center gap-3">
                        <span className="size-7 shrink-0">
                          <PlayfulIcon name="home" className="size-7" />
                        </span>
                        <span className="truncate group-data-[collapsible=icon]:hidden">Home</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === "/my-tasks"}>
                      <Link
                        href="/my-tasks"
                        aria-label="My Tasks"
                        className="relative flex items-center gap-3"
                      >
                        <span className="size-7 shrink-0">
                          <PlayfulIcon name="tasks" className="size-7" />
                        </span>
                        <span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]:hidden">
                          My Tasks
                        </span>
                        {questPending && (
                          <span
                            title="Daily quest available"
                            aria-label="Daily quest available"
                            className="shrink-0 group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:right-1 group-data-[collapsible=icon]:top-1"
                          >
                            <PlayfulIcon
                              name="chest"
                              className="size-5 group-data-[collapsible=icon]:size-4"
                            />
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>Your Group</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {groupsLoading && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-muted-foreground">
                        Loading groups...
                      </div>
                    </SidebarMenuItem>
                  )}

                  {groupsError && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-red-500">Error loading groups</div>
                    </SidebarMenuItem>
                  )}

                  {!groupsLoading &&
                    !groupsError &&
                    groupList.map((group) => {
                      const color = groupColors.get(group.orgId) || GROUP_MARKER_COLORS[0];
                      const active =
                        !activeTeam &&
                        (pathname === `/org/${group.orgId}` ||
                          pathname.startsWith(`/org/${group.orgId}/`));
                      return (
                        <SidebarEntry
                          key={group.orgId}
                          href={`/org/${group.orgId}`}
                          title={group.title}
                          active={active}
                          tooltip={group.title}
                          icon="group"
                          color={color}
                          colorLabel={group.title}
                        />
                      );
                    })}

                  {!groupsLoading && !groupsError && groupList.length === 0 && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-muted-foreground">
                        No groups found
                      </div>
                    </SidebarMenuItem>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Your Team</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1.5">
                  {teamsLoading && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-muted-foreground">
                        Loading teams...
                      </div>
                    </SidebarMenuItem>
                  )}

                  {teamsError && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-red-500">Error loading teams</div>
                    </SidebarMenuItem>
                  )}

                  {!teamsLoading &&
                    !teamsError &&
                    teams.map((team) => {
                      const color = groupColors.get(team.groupId) || GROUP_MARKER_COLORS[0];
                      const href = `/org/${team.groupId}/proj/${team.teamId}`;
                      const active = team === activeTeam;
                      return (
                        <SidebarEntry
                          key={team.teamId}
                          href={href}
                          title={team.title}
                          active={active}
                          tooltip={`${team.title} · ${team.groupTitle}`}
                          icon="team"
                          color={color}
                          colorLabel={team.groupTitle}
                        />
                      );
                    })}

                  {!teamsLoading && !teamsError && teams.length === 0 && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-muted-foreground">
                        No teams found
                      </div>
                    </SidebarMenuItem>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Tools</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === "/notifications"}>
                      <Link
                        href="/notifications"
                        aria-label="Notifications"
                        className="flex items-center gap-3"
                      >
                        <span className="size-7 shrink-0">
                          <PlayfulIcon name="mail" className="size-7" />
                        </span>
                        <span className="truncate group-data-[collapsible=icon]:hidden">
                          Notifications
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === "/calendar"}>
                      <Link
                        href="/calendar"
                        aria-label="Calendar"
                        className="flex items-center gap-3"
                      >
                        <span className="size-7 shrink-0">
                          <PlayfulIcon name="calendar" className="size-7" />
                        </span>
                        <span className="truncate group-data-[collapsible=icon]:hidden">
                          Calendar
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </div>

          <SidebarFooterGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === "/fund"} tooltip="Fund Us!">
                  <Link href="/fund" aria-label="Fund Us!" className="flex items-center gap-3">
                    <span className="size-7 shrink-0">
                      <PlayfulIcon name="heart" className="size-7" />
                    </span>
                    <span className="truncate group-data-[collapsible=icon]:hidden">Fund Us!</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === "/setting"}>
                  <Link href="/setting" aria-label="Settings" className="flex items-center gap-3">
                    <span className="size-7 shrink-0">
                      <PlayfulIcon name="settings" className="size-7" />
                    </span>
                    <span className="truncate group-data-[collapsible=icon]:hidden">Settings</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooterGroup>
        </SidebarContent>
      </Sidebar>
    </div>
  );
}

function MySidebar() {
  const { user } = useUser();
  const pathname = usePathname();
  const { preferences } = useWorkspacePreferences();
  const { quest } = useDailyQuest(preferences.showDailyQuest);
  const [groups, groupsLoading, groupsError] = useWorkspaceQuery(
    user?.email ? `my-groups:${user.email}` : null,
    getMyGroups
  );
  const [teams, teamsLoading, teamsError] = useWorkspaceQuery(
    user?.email ? `my-teams:${user.email}` : null,
    getMyTeams
  );

  return (
    <SidebarNav
      pathname={pathname}
      questPending={preferences.showDailyQuest && Boolean(quest && !quest.completed)}
      groups={(groups || []).map((group) => ({ orgId: group.orgId, title: group.title }))}
      teams={teams || []}
      groupsLoading={groupsLoading}
      groupsError={Boolean(groupsError)}
      teamsLoading={teamsLoading}
      teamsError={Boolean(teamsError)}
    />
  );
}

export default MySidebar;
