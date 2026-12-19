"use client";

import { UserTaskWithContext } from "@/types/types";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, ListTodo } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/LoadingSpinner";
import { cn } from "@/lib/utils";

type DeadlineKind = "hard" | "soft";

type CalendarEvent = {
  id: string;
  date: Date;
  kind: DeadlineKind;
  task: UserTaskWithContext;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseDeadline(value: string | undefined | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function taskHref(task: UserTaskWithContext) {
  return `/org/${task.orgId}/proj/${task.projId}/stage/${task.stageId}/task/${task.id}`;
}

function eventsFromTasks(tasks: UserTaskWithContext[]): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const task of tasks) {
    const hard = parseDeadline(task.hard_deadline);
    const soft = parseDeadline(task.soft_deadline);
    if (hard) {
      events.push({
        id: `${task.id}-hard`,
        date: hard,
        kind: "hard",
        task,
      });
    }
    if (soft && (!hard || !isSameDay(soft, hard))) {
      events.push({
        id: `${task.id}-soft`,
        date: soft,
        kind: "soft",
        task,
      });
    }
  }
  return events.sort(
    (a, b) => a.date.getTime() - b.date.getTime() || a.task.title.localeCompare(b.task.title)
  );
}

function eventTone(event: CalendarEvent, today: Date) {
  const overdue = event.kind === "hard" && startOfLocalDay(event.date) < today;
  if (overdue) return "bg-destructive/10 text-destructive";
  if (event.kind === "hard") return "bg-brand/10 text-brand";
  return "bg-muted text-muted-foreground";
}

function EventChip({ event, today }: { event: CalendarEvent; today: Date }) {
  return (
    <Link
      href={taskHref(event.task)}
      title={`${event.kind === "hard" ? "Due" : "Soft"}: ${event.task.title}`}
      className={cn(
        "block truncate rounded px-1.5 py-0.5 text-[11px] leading-4 transition-colors hover:opacity-80",
        eventTone(event, today)
      )}
      onClick={(evt) => evt.stopPropagation()}
    >
      {event.task.title}
    </Link>
  );
}

export default function CalendarBoard({
  loading,
  error,
  tasks,
}: {
  loading: boolean;
  error: string | null;
  tasks: UserTaskWithContext[];
}) {
  const today = useMemo(() => startOfLocalDay(new Date()), []);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(today));
  const [selectedDate, setSelectedDate] = useState(today);

  const events = useMemo(() => eventsFromTasks(tasks), [tasks]);
  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const key = format(event.date, "yyyy-MM-dd");
      const list = map.get(key);
      if (list) list.push(event);
      else map.set(key, [event]);
    }
    return map;
  }, [events]);

  const days = useMemo(() => {
    const monthStart = startOfMonth(visibleMonth);
    return eachDayOfInterval({
      start: startOfWeek(monthStart, { weekStartsOn: 0 }),
      end: endOfWeek(endOfMonth(monthStart), { weekStartsOn: 0 }),
    });
  }, [visibleMonth]);

  const selectedEvents = eventsByDay.get(format(selectedDate, "yyyy-MM-dd")) || [];
  const upcoming = events.filter((event) => startOfLocalDay(event.date) >= today).slice(0, 8);

  const goToMonth = (next: Date) => {
    setVisibleMonth(startOfMonth(next));
  };

  return (
    <div className="mx-auto min-h-screen w-full max-w-[90rem] px-3 py-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-app-display mb-2 text-2xl text-foreground">Calendar</h1>
          <p className="text-sm text-muted-foreground">
            Deadlines from your incomplete tasks. Select a day to see what is due.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous month"
            onClick={() => goToMonth(subMonths(visibleMonth, 1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setVisibleMonth(startOfMonth(today));
              setSelectedDate(today);
            }}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next month"
            onClick={() => goToMonth(addMonths(visibleMonth, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <LoadingSpinner />
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-destructive">
          {error}
        </div>
      ) : (
        <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_20rem]">
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex flex-col gap-2 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-app-display text-xl text-foreground">
                {format(visibleMonth, "MMMM yyyy")}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-brand" />
                  Due
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/50" />
                  Soft
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-destructive" />
                  Overdue
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 border-b border-border bg-muted/60">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="px-2 py-2 text-center text-xs font-medium text-muted-foreground"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {days.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const dayEvents = eventsByDay.get(key) || [];
                const inMonth = isSameMonth(day, visibleMonth);
                const selected = isSameDay(day, selectedDate);
                const todayCell = isToday(day);
                const extra = Math.max(0, dayEvents.length - 2);

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDate(startOfLocalDay(day))}
                    className={cn(
                      "flex min-h-[4.75rem] flex-col gap-1 border-b border-r border-border p-1.5 text-left transition-colors hover:bg-muted/50 lg:min-h-[7.5rem] lg:p-2",
                      !inMonth && "bg-muted/30 text-muted-foreground",
                      selected && "bg-brand/10 hover:bg-brand/10"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full text-sm",
                        todayCell && "bg-primary text-primary-foreground",
                        selected && !todayCell && "font-medium text-brand"
                      )}
                    >
                      {format(day, "d")}
                    </span>
                    <div className="hidden min-w-0 space-y-1 lg:block">
                      {dayEvents.slice(0, 2).map((event) => (
                        <EventChip key={event.id} event={event} today={today} />
                      ))}
                      {extra > 0 && (
                        <span className="block px-1 text-[11px] text-muted-foreground">
                          +{extra} more
                        </span>
                      )}
                    </div>
                    {dayEvents.length > 0 && (
                      <div className="mt-auto flex gap-1 lg:hidden">
                        {dayEvents.slice(0, 3).map((event) => (
                          <span
                            key={event.id}
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              event.kind === "hard" && startOfLocalDay(event.date) < today
                                ? "bg-destructive"
                                : event.kind === "hard"
                                  ? "bg-brand"
                                  : "bg-muted-foreground/50"
                            )}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="space-y-4">
            <section className="rounded-xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                <h2 className="font-medium text-card-foreground">
                  {format(selectedDate, "EEEE, MMM d")}
                </h2>
              </div>
              {selectedEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No deadlines on this day.</p>
              ) : (
                <ul className="space-y-2">
                  {selectedEvents.map((event) => (
                    <li key={event.id}>
                      <Link
                        href={taskHref(event.task)}
                        className="block rounded-lg bg-muted/60 px-3 py-2 transition-colors hover:bg-muted"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-card-foreground">
                            {event.task.title}
                          </p>
                          <span
                            className={cn(
                              "shrink-0 rounded px-1.5 py-0.5 text-[11px]",
                              eventTone(event, today)
                            )}
                          >
                            {event.kind === "hard"
                              ? startOfLocalDay(event.date) < today
                                ? "Overdue"
                                : "Due"
                              : "Soft"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {[event.task.projectTitle, event.task.stageTitle]
                            .filter(Boolean)
                            .join(" · ") || "Assigned task"}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <ListTodo className="h-4 w-4 text-muted-foreground" />
                <h2 className="font-medium text-card-foreground">Upcoming</h2>
              </div>
              {upcoming.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {tasks.length === 0
                    ? "No incomplete tasks with deadlines right now."
                    : "No upcoming deadlines from today."}
                </p>
              ) : (
                <ul className="space-y-2">
                  {upcoming.map((event) => (
                    <li key={`upcoming-${event.id}`}>
                      <Link
                        href={taskHref(event.task)}
                        className="flex items-start justify-between gap-3 rounded-lg px-1 py-1.5 transition-colors hover:bg-muted/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm text-card-foreground">
                            {event.task.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {event.kind === "hard" ? "Due" : "Soft deadline"}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {format(event.date, "MMM d")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
