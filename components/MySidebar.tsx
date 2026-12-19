"use client";

import { getMyGroups } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { Settings, Mail, Calendar, Home, ListTodo } from "lucide-react";
import { useUser } from "@/lib/auth-client";
import Link from "next/link";
import { usePathname } from "next/navigation";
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

function MySidebar() {
  const { user } = useUser();
  const pathname = usePathname();
  const [groups, loading, error] = useWorkspaceQuery(
    user?.email ? `my-groups:${user.email}` : null,
    getMyGroups
  );
  const orgMap = new Map((groups || []).map((group) => [group.orgId, group.title]));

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
              <SidebarGroupLabel>Groups</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {/* Loading state */}
                  {loading && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-muted-foreground">
                        Loading groups...
                      </div>
                    </SidebarMenuItem>
                  )}

                  {/* Error state */}
                  {error && (
                    <SidebarMenuItem>
                      <div className="px-3 py-2 text-base text-red-500">Error loading groups</div>
                    </SidebarMenuItem>
                  )}

                  {/* Groups list */}
                  {!loading &&
                    !error &&
                    orgMap &&
                    Array.from(orgMap.entries()).map(([id, title]) => (
                      <SidebarMenuItem key={id}>
                        <SidebarMenuButton
                          asChild
                          isActive={pathname === `/org/${id}` || pathname.startsWith(`/org/${id}/`)}
                        >
                          <Link
                            className="group-data-[collapsible=icon]:hidden"
                            href={`/org/${id}`}
                          >
                            <span className="truncate font-medium">{title}</span>
                          </Link>
                        </SidebarMenuButton>
                        <SidebarMenuButton
                          asChild
                          isActive={pathname === `/org/${id}` || pathname.startsWith(`/org/${id}/`)}
                          className="hidden group-data-[collapsible=icon]:flex"
                        >
                          <Link href={`/org/${id}`}>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/10 text-brand font-semibold text-sm">
                              {title.charAt(0).toUpperCase()}
                            </div>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}

                  {/* Empty state */}
                  {!loading && !error && orgMap.size === 0 && (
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
                    <SidebarMenuButton asChild>
                      <Link href="#calendar" className="flex items-center gap-3">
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

export default MySidebar;
