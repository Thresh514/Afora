"use client";

import { getGroup, getTeam, getStage, getTask } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
} from "@/components/ui/breadcrumb";

import { usePathname } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";

// 文本截断函数
const truncateText = (text: string, maxLength: number = 15) => {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + "...";
};

function Breadcrumbs() {
  // Adds a path that a user can refer to know where they are and click to "parent" directories
  const path = usePathname();

  // console.log(`Path: "${path}"`);

  const segments = useMemo(() => {
    const pathSegments = path ? path.split("/").filter((segment) => segment !== "") : [];

    // Filter out non-org routes
    if (pathSegments.length >= 1 && pathSegments[0] !== "org") {
      return [];
    }

    return pathSegments;
  }, [path]);

  // The nested page owns its server-prefetched data. Avoid creating pending
  // entries in the parent layout before that hydration boundary renders.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Determine route structure
  const isOrgRoute = segments.length >= 2 && segments[0] === "org";
  const isProjRoute = segments.length >= 4 && segments[2] === "proj";
  const isStageRoute = segments.length >= 6 && segments[4] === "stage";
  const isTaskRoute = segments.length >= 8 && segments[6] === "task";
  const isLeaderboardRoute = segments.length >= 5 && segments[4] === "leaderboard";

  const [group] = useWorkspaceQuery(mounted && isOrgRoute ? `group:${segments[1]}` : null, () =>
    getGroup(segments[1])
  );
  const [team] = useWorkspaceQuery(mounted && isProjRoute ? `team:${segments[3]}` : null, () =>
    getTeam(segments[3])
  );
  const [stage] = useWorkspaceQuery(
    mounted && isStageRoute ? `stage:${segments[3]}:${segments[5]}` : null,
    () => getStage(segments[3], segments[5])
  );
  const [task] = useWorkspaceQuery(
    mounted && isTaskRoute ? `task:${segments[3]}:${segments[5]}:${segments[7]}` : null,
    () => getTask(segments[3], segments[5], segments[7])
  );
  const orgTitle = group?.title || null;
  const projTitle = team?.title || null;
  const stageTitle = stage?.title || null;
  const taskTitle = task?.title || null;
  const leaderboardTitle = isLeaderboardRoute ? "Leaderboard" : null;

  type BreadcrumbItemType = {
    title: string;
    href: string;
    isActive?: boolean;
    isEllipsis?: boolean;
  };

  const breadcrumbItems: BreadcrumbItemType[] = [];

  breadcrumbItems.push({
    title: "Home",
    href: "/home",
    isActive: path === "/home",
  });

  // My Tasks
  if (path === "/my-tasks") {
    breadcrumbItems.push({
      title: "My Tasks",
      href: "",
      isActive: true,
    });
  }

  // Calendar
  if (path === "/calendar") {
    breadcrumbItems.push({
      title: "Calendar",
      href: "",
      isActive: true,
    });
  }

  // Organization
  if (isOrgRoute && orgTitle) {
    breadcrumbItems.push({
      title: truncateText(orgTitle, 12),
      href: `/${segments.slice(0, 2).join("/")}`,
      isActive: !isProjRoute,
    });
  }

  // Project
  if (isProjRoute && projTitle) {
    breadcrumbItems.push({
      title: truncateText(projTitle, 12),
      href: `/${segments.slice(0, 4).join("/")}`,
      isActive: isLeaderboardRoute || (!isStageRoute && !isTaskRoute),
    });
  }

  // Stage
  if (isStageRoute && stageTitle) {
    breadcrumbItems.push({
      title: truncateText(stageTitle, 12),
      href: `/${segments.slice(0, 6).join("/")}`,
      isActive: !isTaskRoute,
    });
  }

  // Task
  if (isTaskRoute && taskTitle) {
    breadcrumbItems.push({
      title: truncateText(taskTitle, 12),
      href: "",
      isActive: true,
    });
  }

  // Leaderboard
  if (isLeaderboardRoute && leaderboardTitle) {
    breadcrumbItems.push({
      title: leaderboardTitle,
      href: "",
      isActive: true,
    });
  }

  // 如果有超过3个项目，显示省略号
  let displayItems: BreadcrumbItemType[] = breadcrumbItems;
  if (breadcrumbItems.length > 4) {
    displayItems = [
      breadcrumbItems[0], // Home
      { title: "...", href: "", isEllipsis: true },
      ...breadcrumbItems.slice(-2), // 最后两个项目
    ];
  }

  return (
    <Breadcrumb className="hidden md:block">
      <BreadcrumbList className="text-muted-foreground text-sm">
        {displayItems.map((item, index) => (
          <Fragment key={index}>
            {index > 0 && <BreadcrumbSeparator className="text-muted-foreground" />}
            <BreadcrumbItem>
              {item.isEllipsis ? (
                <BreadcrumbEllipsis className="text-muted-foreground" />
              ) : item.isActive ? (
                <BreadcrumbPage
                  className="text-foreground font-medium max-w-[120px] truncate"
                  title={item.title}
                >
                  {item.title}
                </BreadcrumbPage>
              ) : (
                <BreadcrumbLink
                  href={item.href}
                  className="text-muted-foreground hover:text-brand max-w-[120px] truncate"
                  title={item.title}
                >
                  {item.title}
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

export default Breadcrumbs;
