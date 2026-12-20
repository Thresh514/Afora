"use client";

import { getMyGroups, getUserIncompleteTasks } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useUser } from "@/lib/auth-client";
import Link from "next/link";
import HomePageCard from "./HomePageCard";
import LoadingSpinner from "./LoadingSpinner";
import NewOrgButton from "./NewOrgButton";
import JoinOrgButton from "./JoinOrgButton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "./ui/button";
import type { UserTaskWithContext } from "@/types/types";

function taskDeadline(task: UserTaskWithContext) {
  return task.hard_deadline || task.soft_deadline || "";
}

function formatDeadline(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function SignedInLanding() {
  const { user } = useUser();
  const email = user?.email || "";
  const [groupRows, orgsLoading, orgsError] = useWorkspaceQuery(
    email ? `my-groups:${email}` : null,
    getMyGroups
  );
  const [taskResult, tasksLoading] = useWorkspaceQuery(email ? "my-tasks:" : null, () =>
    getUserIncompleteTasks()
  );
  const upcomingTasks = useMemo(() => {
    const tasks = taskResult?.success ? taskResult.tasks || [] : [];
    return tasks
      .filter((task) => Boolean(taskDeadline(task)))
      .sort((left, right) => taskDeadline(left).localeCompare(taskDeadline(right)))
      .slice(0, 4);
  }, [taskResult]);
  const orgs = useMemo(() => {
    return [...(groupRows || [])].sort((left, right) => {
      const starDiff = Number(Boolean(right.starred)) - Number(Boolean(left.starred));
      if (starDiff !== 0) return starDiff;
      return (left.title || "").localeCompare(right.title || "");
    });
  }, [groupRows]);

  const [isNewOrgOpen, setIsNewOrgOpen] = useState(false);
  const [isJoinOrgOpen, setIsJoinOrgOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const hour = new Date().getHours();
  const greeting =
    hour < 6
      ? "Good night"
      : hour < 12
        ? "Good morning"
        : hour < 18
          ? "Good afternoon"
          : "Good evening";

  if (!user || orgsLoading || tasksLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (orgsError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-6 py-4 text-destructive">
          Failed to load groups. Please try again later.
        </div>
      </div>
    );
  }

  const firstName = user.name?.trim().split(/\s+/)[0];

  return (
    <div className="mx-auto min-h-screen w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
      <header className="mb-8 sm:mb-12">
        <h1 className="font-app-display text-3xl leading-tight text-foreground sm:text-5xl">
          {greeting}
          {firstName ? `, ${firstName}` : ""}
        </h1>
      </header>

      <div
        className={`grid items-start gap-x-8 gap-y-10 ${
          upcomingTasks.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_minmax(15rem,27%)]" : ""
        }`}
      >
        <section className="min-w-0" aria-labelledby="home-groups-title">
          <div className="mb-4 flex min-h-10 items-center">
            <h2 id="home-groups-title" className="font-app-display text-2xl text-foreground">
              My Groups
            </h2>
          </div>

          <NewOrgButton isOpen={isNewOrgOpen} setIsOpen={setIsNewOrgOpen} />
          <JoinOrgButton isOpen={isJoinOrgOpen} setIsOpen={setIsJoinOrgOpen} />

          <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5">
            {orgs
              .filter((org) => org && org.orgId && typeof org.orgId === "string")
              .map((org) => (
                <HomePageCard key={org.orgId} org={org} />
              ))}
            <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Add a group"
                  className="flex min-h-[17.5rem] w-full items-center justify-center rounded-2xl border border-dashed border-border bg-transparent text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/50 hover:text-foreground"
                >
                  <Plus className="h-8 w-8" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-48">
                <DropdownMenuItem>
                  <Button
                    className="w-full"
                    onClick={() => {
                      setIsNewOrgOpen(true);
                      setDropdownOpen(false);
                    }}
                  >
                    Create Group
                  </Button>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Button
                    className="w-full"
                    onClick={() => {
                      setIsJoinOrgOpen(true);
                      setDropdownOpen(false);
                    }}
                  >
                    Join Group
                  </Button>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </section>

        {upcomingTasks.length > 0 && (
          <aside className="min-w-0" aria-labelledby="home-upcoming-title">
            <div className="mb-4 flex min-h-10 items-center">
              <h2 id="home-upcoming-title" className="font-app-display text-2xl text-foreground">
                Coming up
              </h2>
            </div>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {upcomingTasks.map((task) => {
                const deadline = taskDeadline(task);
                const overdue = Date.parse(deadline) < Date.now();
                return (
                  <li key={`${task.orgId}-${task.projId}-${task.stageId}-${task.id}`}>
                    <Link
                      href={`/org/${task.orgId}/proj/${task.projId}/stage/${task.stageId}/task/${task.id}`}
                      className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted focus-visible:bg-muted"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{task.title}</p>
                        {task.projectTitle ? (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {task.projectTitle}
                          </p>
                        ) : null}
                      </div>
                      <span
                        className={`shrink-0 text-xs leading-5 tabular-nums ${
                          overdue ? "text-red-700 dark:text-red-400" : "text-muted-foreground"
                        }`}
                      >
                        {formatDeadline(deadline)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}

export default SignedInLanding;
