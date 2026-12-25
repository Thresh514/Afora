"use client";

import { getMyGroups, getUserIncompleteTasks } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useUser } from "@/lib/auth-client";
import { useWorkspacePreferences } from "@/components/providers/WorkspacePreferencesProvider";
import { cn } from "@/lib/utils";
import DailyQuestCard from "./DailyQuestCard";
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
import TaskPriorityBoard from "./TaskPriorityBoard";

function SignedInLanding() {
  const { user } = useUser();
  const { preferences } = useWorkspacePreferences();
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
    return tasks;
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
  const showAside = preferences.showDailyQuest || upcomingTasks.length > 0;

  return (
    <div className="mx-auto min-h-screen w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
      <div
        className={cn(
          "grid items-start gap-x-8 gap-y-8",
          showAside && "lg:grid-cols-[minmax(0,1fr)_minmax(15rem,27%)]"
        )}
      >
        <div className="min-w-0 space-y-8">
          <header>
            <h1 className="font-app-display text-3xl leading-tight text-foreground sm:text-5xl">
              {greeting}
              {firstName ? `, ${firstName}` : ""}
            </h1>
          </header>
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
        </div>

        {showAside && (
          <aside className="min-w-0 space-y-8">
            <DailyQuestCard autoPrompt />
            {upcomingTasks.length > 0 && (
              <section aria-labelledby="home-upcoming-title">
                <div className="mb-4 flex min-h-10 items-center">
                  <h2
                    id="home-upcoming-title"
                    className="font-app-display text-2xl text-foreground"
                  >
                    Coming up
                  </h2>
                </div>
                <TaskPriorityBoard tasks={upcomingTasks} compact />
              </section>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

export default SignedInLanding;
