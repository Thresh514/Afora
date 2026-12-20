"use client";

import { getMyGroups, getMyTeams } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { Settings, Mail, Calendar, Home, ListTodo, Heart } from "lucide-react";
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

const GROUP_DOT_COLORS = [
  "#24466F",
  "#0F766E",
  "#B45309",
  "#BE123C",
  "#3F6212",
  "#1D4ED8",
  "#9A3412",
  "#0E7490",
];

function GroupDot({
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
          ? "absolute right-2 top-2 inline-block h-2 w-2 rounded-full"
          : "inline-block h-2 w-2 shrink-0 rounded-full"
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
  letter,
  color,
  colorLabel,
}: {
  href: string;
  title: string;
  active: boolean;
  tooltip: string;
  letter: string;
  color: string;
  colorLabel: string;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={tooltip}>
        <Link href={href} className="relative">
          <span className="hidden size-5 items-center justify-center text-sm font-semibold group-data-[collapsible=icon]:flex">
            {letter}
          </span>
          <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]:hidden">
            {title}
          </span>
          <span className="group-data-[collapsible=icon]:hidden">
            <GroupDot color={color} label={colorLabel} />
          </span>
          <span className="hidden group-data-[collapsible=icon]:block">
            <GroupDot color={color} label={colorLabel} collapsed />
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
}: {
  pathname: string;
  groups: Array<{ orgId: string; title: string }>;
  teams: Array<{ teamId: string; title: string; groupId: string; groupTitle: string }>;
  groupsLoading?: boolean;
  groupsError?: boolean;
  teamsLoading?: boolean;
  teamsError?: boolean;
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
      colors.set(group.orgId, GROUP_DOT_COLORS[index % GROUP_DOT_COLORS.length]);
    });
    return colors;
  }, [groupList]);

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
                      <Link href="/home" className="flex items-center gap-3">
                        <Home className="h-5 w-5" />
                        <span className="truncate">Home</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === "/my-tasks"}>
                      <Link href="/my-tasks" className="flex items-center gap-3">
                        <ListTodo className="h-5 w-5" />
                        <span className="truncate">My Tasks</span>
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
                      const color = groupColors.get(group.orgId) || GROUP_DOT_COLORS[0];
                      const active =
                        pathname === `/org/${group.orgId}` ||
                        pathname.startsWith(`/org/${group.orgId}/`);
                      return (
                        <SidebarEntry
                          key={group.orgId}
                          href={`/org/${group.orgId}`}
                          title={group.title}
                          active={active}
                          tooltip={group.title}
                          letter={group.title.charAt(0).toUpperCase()}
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
                      const color = groupColors.get(team.groupId) || GROUP_DOT_COLORS[0];
                      const href = `/org/${team.groupId}/proj/${team.teamId}`;
                      const active = pathname === href || pathname.startsWith(`${href}/`);
                      return (
                        <SidebarEntry
                          key={team.teamId}
                          href={href}
                          title={team.title}
                          active={active}
                          tooltip={`${team.title} · ${team.groupTitle}`}
                          letter={team.title.charAt(0).toUpperCase()}
                          color={color}
                          colorLabel={team.groupTitle}
                        />
                      );
                    })}

                  {!teamsLoading && !teamsError && teams.length === 0 && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-muted-foreground">No teams found</div>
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
                      <Link href="/notifications" className="flex items-center gap-3">
                        <Mail className="h-5 w-5" />
                        <span className="truncate">Notifications</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === "/calendar"}>
                      <Link href="/calendar" className="flex items-center gap-3">
                        <Calendar className="h-5 w-5" />
                        <span className="truncate">Calendar</span>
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
                  <Link href="/fund" className="flex items-center gap-3">
                    <Heart className="h-5 w-5" />
                    <span className="truncate">Fund Us!</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === "/setting"}>
                  <Link href="/setting" className="flex items-center gap-3">
                    <Settings className="h-5 w-5" />
                    <span className="truncate">Settings</span>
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
