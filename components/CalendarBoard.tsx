"use client";

import { useWorkspacePreferences } from "@/components/providers/WorkspacePreferencesProvider";
import { timeFormatPattern } from "@/lib/workspace-preferences";
import MeetingCheckIn from "./MeetingCheckIn";
import { meetingAudience, type MeetingOccurrence, type Meeting } from "@/lib/meetings";
import {
  calendarEventsOnDay,
  compareCalendarEvents,
  eventsFromMeetings,
  eventsFromTasks,
  layoutTimelineMeetings,
  meetingEnd,
  moveCalendarDate,
  visibleCalendarDays,
  type CalendarView,
  type CalendarEvent,
  type MeetingEvent,
} from "@/lib/calendar";
import type { UserTaskWithContext } from "@/types/types";
import { addDays, format, isSameDay, isSameMonth, startOfDay } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, ListTodo } from "lucide-react";
// import { Clock3 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/LoadingSpinner";
import { cn } from "@/lib/utils";

const VIEWS: CalendarView[] = ["day", "week", "month"];
const HOUR_HEIGHT = 64;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function eventTone(event: CalendarEvent, today: Date) {
  if (event.kind === "meeting") return "bg-brand/10 text-brand";
  if (event.kind === "hard" && event.date < today) return "bg-destructive/10 text-destructive";
  if (event.kind === "hard") return "bg-muted text-foreground";
  return "bg-muted/60 text-muted-foreground";
}

function eventLabel(event: CalendarEvent, today: Date) {
  if (event.kind === "meeting") return "Meeting";
  if (event.kind === "soft") return "Soft deadline";
  return event.date < today ? "Overdue" : "Due";
}

function eventContext(event: CalendarEvent) {
  if (event.kind === "meeting") return meetingAudience(event.occurrence.meeting);
  return (
    [event.task.projectTitle, event.task.stageTitle].filter(Boolean).join(" · ") || "Assigned task"
  );
}

function useCalendarTime() {
  const { preferences } = useWorkspacePreferences();
  const pattern = timeFormatPattern(preferences.timeFormat);
  return {
    formatTime: (date: Date) => format(date, pattern),
    meetingTime: (event: MeetingEvent) =>
      `${format(event.date, pattern)} – ${format(meetingEnd(event), pattern)}`,
    hourPattern: timeFormatPattern(preferences.timeFormat, true),
  };
}

function EventLink({
  event,
  children,
  className,
  openMeeting,
}: {
  event: CalendarEvent;
  children: ReactNode;
  className?: string;
  openMeeting: (occurrence: MeetingOccurrence) => void;
}) {
  const { meetingTime } = useCalendarTime();
  if (event.kind === "meeting")
    return (
      <button
        type="button"
        className={className}
        title={`${meetingTime(event)} · ${event.title}`}
        onClick={() => openMeeting(event.occurrence)}
      >
        {children}
      </button>
    );
  const task = event.task;
  return (
    <Link
      className={className}
      title={event.title}
      href={`/org/${task.orgId}/proj/${task.projId}/stage/${task.stageId}/task/${task.id}`}
    >
      {children}
    </Link>
  );
}

function EventChip({
  event,
  today,
  openMeeting,
}: {
  event: CalendarEvent;
  today: Date;
  openMeeting: (occurrence: MeetingOccurrence) => void;
}) {
  const { formatTime } = useCalendarTime();
  return (
    <EventLink
      event={event}
      openMeeting={openMeeting}
      className={cn(
        "block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] leading-4 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        eventTone(event, today)
      )}
    >
      {event.kind === "meeting" && (
        <span className="mr-1 font-medium">{formatTime(event.date)}</span>
      )}
      {event.title}
    </EventLink>
  );
}

function AgendaEvent({
  event,
  today,
  openMeeting,
  showDate = false,
}: {
  event: CalendarEvent;
  today: Date;
  openMeeting: (occurrence: MeetingOccurrence) => void;
  showDate?: boolean;
}) {
  const { meetingTime } = useCalendarTime();
  return (
    <EventLink
      event={event}
      openMeeting={openMeeting}
      className="block w-full rounded-md bg-muted/40 px-3 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-sm font-medium text-foreground">{event.title}</p>
        <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[11px]", eventTone(event, today))}>
          {eventLabel(event, today)}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {showDate && `${format(event.date, "MMM d")} · `}
        {event.kind === "meeting" ? `${meetingTime(event)} · ` : "All day · "}
        {eventContext(event)}
      </p>
    </EventLink>
  );
}

type CalendarGridProps = {
  days: Date[];
  selectedDate: Date;
  today: Date;
  events: CalendarEvent[];
  selectDate: (date: Date) => void;
  openMeeting: (occurrence: MeetingOccurrence) => void;
};

function MonthGrid({
  days,
  selectedDate,
  today,
  events,
  selectDate,
  openMeeting,
}: CalendarGridProps) {
  return (
    <>
      <div className="grid grid-cols-7 border-b border-border bg-muted/60">
        {days.slice(0, 7).map((date) => {
          const day = format(date, "EEE");
          return (
            <div
              key={day}
              className="px-2 py-2 text-center text-xs font-medium text-muted-foreground"
            >
              {day}
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const entries = calendarEventsOnDay(events, day);
          const selected = isSameDay(day, selectedDate);
          const current = isSameDay(day, today);
          return (
            <div
              key={format(day, "yyyy-MM-dd")}
              className={cn(
                "flex min-h-[4.75rem] min-w-0 flex-col gap-1 border-b border-r border-border p-1.5 lg:min-h-[7.5rem] lg:p-2",
                !isSameMonth(day, selectedDate) && "bg-muted/30 text-muted-foreground",
                selected && "bg-brand/10"
              )}
              onClick={() => selectDate(day)}
            >
              <button
                type="button"
                aria-label={format(day, "EEEE, MMMM d, yyyy")}
                aria-pressed={selected}
                onClick={() => selectDate(day)}
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  current && "bg-primary text-primary-foreground hover:bg-primary",
                  selected && !current && "font-medium text-brand"
                )}
              >
                {format(day, "d")}
              </button>
              <div className="hidden min-w-0 space-y-1 lg:block">
                {entries.slice(0, 3).map((event) => (
                  <EventChip key={event.id} event={event} today={today} openMeeting={openMeeting} />
                ))}
                {entries.length > 3 && (
                  <button
                    type="button"
                    className="px-1 text-left text-[11px] text-muted-foreground hover:text-foreground"
                    onClick={() => selectDate(day)}
                  >
                    +{entries.length - 3} more
                  </button>
                )}
              </div>
              {entries.length > 0 && (
                <div className="mt-auto flex gap-1 lg:hidden">
                  {entries.slice(0, 3).map((event) => (
                    <span
                      key={event.id}
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        event.kind === "meeting"
                          ? "bg-brand"
                          : event.kind === "hard" && event.date < today
                            ? "bg-destructive"
                            : "bg-muted-foreground/60"
                      )}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function TimeGrid({
  days,
  selectedDate,
  today,
  events,
  selectDate,
  openMeeting,
}: CalendarGridProps) {
  const { meetingTime, hourPattern } = useCalendarTime();
  const scrollRef = useRef<HTMLDivElement>(null);
  const meetings = events.filter((event): event is MeetingEvent => event.kind === "meeting");
  const layouts = days.map((day) => layoutTimelineMeetings(meetings, day));
  const firstHour = Math.min(
    24,
    ...layouts.flatMap((layout) => layout.map((segment) => Math.floor(segment.start / 60)))
  );
  const dayKey = format(days[0], "yyyy-MM-dd");
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop =
        (firstHour === 24 ? 8 : Math.max(0, firstHour - 1)) * HOUR_HEIGHT;
    }
  }, [dayKey, days.length, firstHour]);

  const columns = { gridTemplateColumns: `4.5rem repeat(${days.length}, minmax(0, 1fr))` };
  return (
    <div ref={scrollRef} className="max-h-[70vh] overflow-auto">
      <div className={days.length === 7 ? "min-w-[52rem]" : "min-w-0"}>
        <div className="sticky top-0 z-20 grid border-b border-border bg-card" style={columns}>
          <div className="border-r border-border" />
          {days.map((day) => {
            const selected = isSameDay(day, selectedDate);
            const current = isSameDay(day, today);
            return (
              <button
                key={format(day, "yyyy-MM-dd")}
                type="button"
                aria-pressed={selected}
                onClick={() => selectDate(day)}
                className={cn(
                  "min-w-0 border-r border-border px-2 py-3 text-center text-sm text-muted-foreground hover:bg-muted",
                  selected && "bg-brand/10 text-brand"
                )}
              >
                <span className="block text-xs">{format(day, "EEE")}</span>
                <span
                  className={cn(
                    "mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full font-medium",
                    current && "bg-primary text-primary-foreground"
                  )}
                >
                  {format(day, "d")}
                </span>
              </button>
            );
          })}
          <div className="flex items-center justify-end border-r border-t border-border px-2 py-2 text-xs text-muted-foreground">
            All day
          </div>
          {days.map((day) => (
            <div
              key={`all-day-${format(day, "yyyy-MM-dd")}`}
              className="max-h-28 min-w-0 space-y-1 overflow-y-auto border-r border-t border-border p-1.5"
            >
              {calendarEventsOnDay(events, day)
                .filter((event) => event.kind !== "meeting")
                .map((event) => (
                  <EventChip key={event.id} event={event} today={today} openMeeting={openMeeting} />
                ))}
            </div>
          ))}
        </div>
        <div className="grid" style={columns}>
          <div className="border-r border-border bg-card">
            {HOURS.map((hour) => (
              <div
                key={hour}
                className="pr-2 pt-1 text-right text-[11px] text-muted-foreground"
                style={{ height: HOUR_HEIGHT }}
              >
                {format(new Date(2000, 0, 1, hour), hourPattern)}
              </div>
            ))}
          </div>
          {days.map((day, dayIndex) => (
            <div
              key={format(day, "yyyy-MM-dd")}
              className="relative min-w-0 border-r border-border"
              style={{ height: HOUR_HEIGHT * 24 }}
            >
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className="border-b border-border"
                  style={{ height: HOUR_HEIGHT }}
                />
              ))}
              {layouts[dayIndex].map(({ event, start, end, lane, laneCount }) => (
                <div
                  key={event.id}
                  className="absolute px-0.5 py-px"
                  style={{
                    top: Math.min(HOUR_HEIGHT * 24 - 34, (start / 60) * HOUR_HEIGHT),
                    height: Math.max(34, ((end - start) / 60) * HOUR_HEIGHT),
                    left: `${(lane / laneCount) * 100}%`,
                    width: `${100 / laneCount}%`,
                  }}
                >
                  <EventLink
                    event={event}
                    openMeeting={openMeeting}
                    className="flex h-full w-full min-w-0 flex-col overflow-hidden rounded-md border-l-2 border-brand bg-brand/10 px-1.5 py-1 text-left text-brand hover:bg-brand/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="block w-full truncate text-[10px] leading-tight">
                      {meetingTime(event)}
                    </span>
                    <span className="block w-full truncate text-xs font-medium leading-tight">
                      {event.title}
                    </span>
                  </EventLink>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function viewHeading(view: CalendarView, date: Date, days: Date[]) {
  if (view === "month") return format(date, "MMMM yyyy");
  if (view === "day") return format(date, "EEEE, MMMM d, yyyy");
  const first = days[0],
    last = days[days.length - 1];
  return `${format(first, first.getFullYear() === last.getFullYear() ? "MMM d" : "MMM d, yyyy")} – ${format(last, "MMM d, yyyy")}`;
}

export default function CalendarBoard({
  loading,
  error,
  tasks,
  meetings = [],
  meetingsLoading = false,
  meetingsError = null,
}: {
  loading: boolean;
  error: string | null;
  tasks: UserTaskWithContext[];
  meetings?: Meeting[];
  meetingsLoading?: boolean;
  meetingsError?: Error | null;
}) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(today);
  const { preferences } = useWorkspacePreferences();
  const [selectedView, setView] = useState<CalendarView | null>(null);
  const view = selectedView ?? preferences.calendarView;
  const [activeMeeting, setActiveMeeting] = useState<MeetingOccurrence | null>(null);
  const deadlines = useMemo(() => eventsFromTasks(tasks), [tasks]);
  const days = useMemo(
    () => visibleCalendarDays(selectedDate, view, preferences.weekStartsOn),
    [selectedDate, view, preferences.weekStartsOn]
  );
  const visibleEvents = useMemo(
    () =>
      [
        ...deadlines,
        ...eventsFromMeetings(
          meetings,
          new Date(days[0].getTime() - 24 * 60 * 60 * 1000),
          addDays(days[days.length - 1], 1)
        ),
      ].sort(compareCalendarEvents),
    [deadlines, meetings, days]
  );
  const selectedEvents = calendarEventsOnDay(visibleEvents, selectedDate);
  const upcoming = [
    ...deadlines.filter((event) => event.date >= today),
    ...eventsFromMeetings(meetings, new Date(), addDays(today, 30)),
  ]
    .sort(compareCalendarEvents)
    .slice(0, 8);
  const gridProps = {
    days,
    selectedDate,
    today,
    events: visibleEvents,
    selectDate: setSelectedDate,
    openMeeting: setActiveMeeting,
  };

  return (
    <div className="mx-auto min-h-screen w-full max-w-[90rem] px-3 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-app-display mb-2 text-2xl text-foreground">Calendar</h1>
          <p className="text-sm text-muted-foreground">Your task deadlines.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg bg-muted p-1"
            role="group"
            aria-label="Calendar view"
          >
            {VIEWS.map((option) => (
              <Button
                key={option}
                variant="ghost"
                size="sm"
                type="button"
                aria-pressed={view === option}
                className={cn(
                  "h-8 capitalize px-3",
                  view === option && "bg-background text-foreground hover:bg-background"
                )}
                onClick={() => setView(option)}
              >
                {option}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Previous ${view}`}
              onClick={() => setSelectedDate((date) => moveCalendarDate(date, view, -1))}
            >
              <ChevronLeft />
            </Button>
            <Button type="button" variant="outline" onClick={() => setSelectedDate(today)}>
              Today
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Next ${view}`}
              onClick={() => setSelectedDate((date) => moveCalendarDate(date, view, 1))}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>

      {meetingsError && (
        <p className="mb-4 text-sm text-destructive">
          Unable to load meetings: {meetingsError.message}
        </p>
      )}
      {meetingsLoading && <p className="mb-4 text-sm text-muted-foreground">Loading meetings…</p>}
      {loading && (
        <div className="flex justify-center py-4">
          <LoadingSpinner />
        </div>
      )}
      {error && (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-col gap-2 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-app-display text-xl text-foreground">
              {viewHeading(view, selectedDate, days)}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              {/* <span className="inline-flex items-center gap-1.5">
                <Clock3 className="h-3.5 w-3.5 text-brand" />
                Meeting
              </span> */}
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-foreground/60" />
                Due
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-muted-foreground/40" />
                Soft
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-destructive" />
                Overdue
              </span>
            </div>
          </div>
          {view === "month" ? <MonthGrid {...gridProps} /> : <TimeGrid {...gridProps} />}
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
              <p className="text-sm text-muted-foreground">No events on this day.</p>
            ) : (
              <ul className="space-y-2">
                {selectedEvents.map((event) => (
                  <li key={event.id}>
                    <AgendaEvent event={event} today={today} openMeeting={setActiveMeeting} />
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
              <p className="text-sm text-muted-foreground">No upcoming events.</p>
            ) : (
              <ul className="space-y-2">
                {upcoming.map((event) => (
                  <li key={event.id}>
                    <AgendaEvent
                      event={event}
                      today={today}
                      openMeeting={setActiveMeeting}
                      showDate
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
      {activeMeeting && (
        <MeetingCheckIn
          key={
            activeMeeting.meeting.id + activeMeeting.startsAt + activeMeeting.meeting.scopeVersion
          }
          occurrence={activeMeeting}
          close={() => setActiveMeeting(null)}
        />
      )}
    </div>
  );
}
