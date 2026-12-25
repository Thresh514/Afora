"use client";

import { UserTaskWithContext } from "@/types/types";
import { Search } from "lucide-react";
import TaskPriorityBoard from "./TaskPriorityBoard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspacePreferences } from "@/components/providers/WorkspacePreferencesProvider";
import { cn } from "@/lib/utils";
import DailyQuestCard from "./DailyQuestCard";
import LoadingSpinner from "@/components/LoadingSpinner";

export default function MyTasksBoard({
  searchKeyword,
  activeSearch = "",
  onSearchKeywordChange,
  onSearch,
  loading,
  error,
  tasks,
}: {
  searchKeyword: string;
  activeSearch?: string;
  onSearchKeywordChange: (value: string) => void;
  onSearch: () => void;
  loading: boolean;
  error: string | null;
  tasks: UserTaskWithContext[];
}) {
  const { preferences } = useWorkspacePreferences();
  const searchControls = (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch();
      }}
    >
      <div className="relative min-w-0 flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search tasks"
          placeholder="Search tasks..."
          value={searchKeyword}
          onChange={(e) => onSearchKeywordChange(e.target.value)}
          className="border-border bg-background pl-10"
        />
      </div>
      <Button type="submit" variant="outline" className="shrink-0">
        Search
      </Button>
    </form>
  );

  return (
    <div
      className={cn(
        "mx-auto grid min-h-screen w-full max-w-6xl content-start gap-x-8 gap-y-6 px-4 py-8 sm:px-6 lg:items-start",
        preferences.showDailyQuest && "lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]"
      )}
    >
      <header className="lg:col-start-1">
        <h1 className="font-app-display text-2xl text-foreground">My Tasks</h1>
      </header>
      {preferences.showDailyQuest && (
        <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <DailyQuestCard />
        </aside>
      )}
      <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-2">
        {loading ? (
          <div className="flex justify-center py-16">
            <LoadingSpinner />
          </div>
        ) : error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-destructive">
            {error}
          </div>
        ) : (
          <TaskPriorityBoard
            tasks={tasks}
            searchControls={searchControls}
            activeSearch={activeSearch}
          />
        )}
        {(loading || error) && searchControls}
      </div>
    </div>
  );
}
