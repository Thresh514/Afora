"use client";

import Link from "next/link";
import { useState, type DragEvent } from "react";
import { GripVertical } from "lucide-react";
import toast from "react-hot-toast";
import { setTaskPriority } from "@/lib/client-actions";
import {
  compareTasks,
  PRIORITIES,
  taskDeadline,
  taskPriority,
  type TaskPriority,
} from "@/lib/task-priority";
import type { UserTaskWithContext } from "@/types/types";
import { cn } from "@/lib/utils";
import PlayfulIcon from "./PlayfulIcon";

function deadlineLabel(value: string) {
  if (!value) return "No deadline";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(+date)
    ? value
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function TaskPriorityBoard({
  tasks,
  compact = false,
  activeSearch = "",
}: {
  tasks: UserTaskWithContext[];
  compact?: boolean;
  activeSearch?: string;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ordered = [...tasks].sort(compareTasks);
  const visible = compact
    ? ordered.slice(0, 3)
    : PRIORITIES.flatMap((priority) =>
        ordered.filter((task) => taskPriority(task) === priority.id).slice(0, 3)
      );
  const visibleIds = new Set(visible.map((task) => task.id));
  const search = activeSearch.trim().toLowerCase();
  const moreTasks = search
    ? ordered.filter((task) =>
        [task.title, task.description, task.projectTitle, task.stageTitle].some((value) =>
          value?.toLowerCase().includes(search)
        )
      )
    : ordered.filter((task) => !visibleIds.has(task.id));

  async function move(id: string, priority: TaskPriority, beforeId?: string) {
    if (saving || id === beforeId) return;
    setDragging(null);
    setSaving(true);
    try {
      const result = await setTaskPriority(id, priority, beforeId);
      if (!result.success) throw new Error(result.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update priority");
    } finally {
      setSaving(false);
    }
  }

  function drop(event: DragEvent, priority: TaskPriority, beforeId?: string) {
    event.preventDefault();
    event.stopPropagation();
    const id = dragging || event.dataTransfer.getData("text/plain");
    if (tasks.some((task) => task.id === id)) void move(id, priority, beforeId);
    setDragging(null);
  }

  function card(task: UserTaskWithContext) {
    const priority = taskPriority(task);
    return (
      <article
        key={task.id}
        draggable={!saving}
        onDragStart={(event) => {
          setDragging(task.id);
          event.dataTransfer.setData("text/plain", task.id);
          event.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => setDragging(null)}
        onDragOver={(event) => {
          if (dragging && dragging !== task.id) event.preventDefault();
        }}
        onDrop={(event) => drop(event, priority, task.id)}
        className={cn(
          "rounded-lg border border-border bg-card px-3 py-3 transition-colors",
          !compact && "flex min-h-20 items-center gap-3 sm:px-4",
          dragging === task.id && "opacity-50",
          dragging && dragging !== task.id && "hover:border-orange-400"
        )}
      >
        <div className={cn("flex items-start gap-2", !compact && "min-w-0 flex-1 items-center")}>
          <GripVertical
            className="mt-0.5 size-4 shrink-0 cursor-grab text-muted-foreground/60"
            aria-hidden
          />
          <Link
            draggable={false}
            href={`/org/${task.orgId}/proj/${task.projId}/stage/${task.stageId}/task/${task.id}`}
            className="min-w-0 flex-1 rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <p className="text-sm font-medium break-words">{task.title}</p>
            {(task.projectTitle || task.stageTitle) && (
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {[task.projectTitle, task.stageTitle].filter(Boolean).join(" · ")}
              </p>
            )}
            {!compact && task.description && (
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{task.description}</p>
            )}
          </Link>
          {priority === 0 && <PlayfulIcon name="urgent" className="size-5" />}
        </div>
        <div className={cn(compact ? "mt-2 pl-6" : "shrink-0 whitespace-nowrap text-right")}>
          <span className="text-xs text-muted-foreground">{deadlineLabel(taskDeadline(task))}</span>
        </div>
      </article>
    );
  }

  return (
    <section aria-label="Task prioritization" className={compact ? "space-y-3" : "space-y-8"}>
      <div className={cn("grid grid-cols-1", compact ? "gap-4" : "gap-6 lg:grid-cols-2 xl:gap-8")}>
        {PRIORITIES.map((priority) => {
          const entries = visible.filter((task) => taskPriority(task) === priority.id);
          const nextEntry = ordered
            .filter((task) => taskPriority(task) === priority.id)
            .find((task) => !visibleIds.has(task.id));
          return (
            <section
              key={priority.id}
              className={cn(
                "min-w-0 space-y-3 rounded-xl border border-border bg-card/60 p-4",
                compact ? "space-y-2 bg-muted/30 p-3" : "space-y-4 xl:p-5",
                dragging && "border-dashed"
              )}
              onDragOver={(event) => {
                if (dragging) event.preventDefault();
              }}
              onDrop={(event) => {
                const id = dragging || event.dataTransfer.getData("text/plain");
                const isVisible = entries.some((task) => task.id === id);
                const beforeId =
                  !isVisible && entries.length === 3
                    ? entries[2].id
                    : nextEntry?.id === id
                      ? undefined
                      : nextEntry?.id;
                drop(event, priority.id, beforeId);
              }}
            >
              <h3 className="flex items-center gap-2 font-medium">
                {priority.id === 0 && <PlayfulIcon name="urgent" className="size-5" />}
                {priority.title}
              </h3>
              {entries.map(card)}
              {!entries.length && (
                <div
                  className={cn(
                    "rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground",
                    compact && "py-3"
                  )}
                >
                  {dragging ? "Drop a task here" : "No tasks here"}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {compact && (
        <Link href="/my-tasks" className="block text-sm text-brand hover:underline">
          View all tasks
        </Link>
      )}
      {!compact && (
        <>
          {moreTasks.length > 0 && (
            <div className="space-y-3" aria-label={search ? "Task search results" : "More tasks"}>
              {moreTasks.map(card)}
            </div>
          )}
          {search && moreTasks.length === 0 && (
            <p className="text-sm text-muted-foreground">No matching tasks.</p>
          )}
        </>
      )}
    </section>
  );
}
