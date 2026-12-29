"use client";

import { UserTaskWithContext } from "@/types/types";
import { Search } from "lucide-react";
import TaskPriorityBoard from "./TaskPriorityBoard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspacePreferences } from "@/components/providers/WorkspacePreferencesProvider";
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
    <div className="flex min-h-full w-full min-w-0 flex-col gap-8 px-3 py-6 sm:px-4 lg:py-8">
      <header className="flex min-w-0 flex-col gap-6 lg:flex-row lg:items-center lg:gap-8">
        <div className="min-w-0 flex-1 space-y-4">
          <h1 className="font-app-display text-2xl text-foreground">My Tasks</h1>
          {searchControls}
        </div>
        {preferences.showDailyQuest && (
          <aside className="w-full min-w-0 lg:w-80 lg:shrink-0 xl:w-96">
            <DailyQuestCard />
          </aside>
        )}
      </header>
      <div className="min-w-0">
        {loading ? (
          <div className="flex justify-center py-16">
            <LoadingSpinner />
          </div>
        ) : error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-destructive">
            {error}
          </div>
        ) : (
          <TaskPriorityBoard tasks={tasks} activeSearch={activeSearch} />
        )}
      </div>
    </div>
  );
}
