import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { UserTaskWithContext } from "@/types/types";
import { occurrencesInRange, type Meeting, type MeetingOccurrence } from "./meetings.ts";

export type CalendarView = "day" | "week" | "month";
export type DeadlineEvent = {
  id: string;
  date: Date;
  kind: "hard" | "soft";
  title: string;
  task: UserTaskWithContext;
};
export type MeetingEvent = {
  id: string;
  date: Date;
  kind: "meeting";
  title: string;
  occurrence: MeetingOccurrence;
};
export type CalendarEvent = DeadlineEvent | MeetingEvent;

function parseDeadline(value: string | undefined | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : startOfDay(parsed);
}

export function compareCalendarEvents(a: CalendarEvent, b: CalendarEvent) {
  return (
    a.date.getTime() - b.date.getTime() ||
    Number(a.kind === "meeting") - Number(b.kind === "meeting") ||
    a.title.localeCompare(b.title)
  );
}

export function eventsFromTasks(tasks: UserTaskWithContext[]): DeadlineEvent[] {
  const events: DeadlineEvent[] = [];
  for (const task of tasks) {
    const hard = parseDeadline(task.hard_deadline);
    const soft = parseDeadline(task.soft_deadline);
    if (hard)
      events.push({ id: `${task.id}-hard`, date: hard, kind: "hard", title: task.title, task });
    if (soft && (!hard || soft.getTime() !== hard.getTime())) {
      events.push({ id: `${task.id}-soft`, date: soft, kind: "soft", title: task.title, task });
    }
  }
  return events.sort(compareCalendarEvents);
}

export function eventsFromMeetings(meetings: Meeting[], start: Date, end: Date): MeetingEvent[] {
  return meetings
    .flatMap((meeting) =>
      occurrencesInRange(meeting, start, end).map((occurrence) => ({
        id: `${meeting.id}-${occurrence.startsAt}`,
        date: new Date(occurrence.startsAt),
        kind: "meeting" as const,
        title: meeting.title,
        occurrence,
      }))
    )
    .sort(compareCalendarEvents);
}

export function visibleCalendarDays(date: Date, view: CalendarView, weekStartsOn: 0 | 1 = 0) {
  if (view === "day") return [startOfDay(date)];
  return eachDayOfInterval({
    start: startOfWeek(view === "month" ? startOfMonth(date) : date, { weekStartsOn }),
    end: endOfWeek(view === "month" ? endOfMonth(date) : date, { weekStartsOn }),
  });
}

export function moveCalendarDate(date: Date, view: CalendarView, direction: -1 | 1) {
  if (view === "month") return addMonths(date, direction);
  return addDays(date, direction * (view === "week" ? 7 : 1));
}

export function meetingEnd(event: MeetingEvent) {
  return new Date(event.date.getTime() + event.occurrence.meeting.durationMinutes * 60000);
}

export function meetingOverlapsDay(event: MeetingEvent, day: Date) {
  return event.date < addDays(day, 1) && meetingEnd(event) > day;
}

export function calendarEventsOnDay(events: CalendarEvent[], day: Date) {
  return events.filter((event) =>
    event.kind === "meeting"
      ? meetingOverlapsDay(event, day)
      : event.date.getTime() === day.getTime()
  );
}

export type TimelineMeeting = {
  event: MeetingEvent;
  start: number;
  end: number;
  lane: number;
  laneCount: number;
};

function clockMinutes(date: Date) {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

/** Position adjacent and overlapping meetings without hiding any event. */
export function layoutTimelineMeetings(
  events: MeetingEvent[],
  day: Date,
  minimumMinutes = 32
): TimelineMeeting[] {
  const nextDay = addDays(day, 1);
  const segments = events
    .filter((event) => meetingOverlapsDay(event, day))
    .map((event) => {
      const finish = meetingEnd(event);
      const start = event.date < day ? 0 : clockMinutes(event.date);
      const end = finish >= nextDay ? 1440 : clockMinutes(finish);
      return { event, start, end: Math.min(1440, Math.max(end, start + minimumMinutes)) };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end || compareCalendarEvents(a.event, b.event));

  const result: TimelineMeeting[] = [];
  let group: TimelineMeeting[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -1;

  function finishGroup() {
    for (const segment of group) segment.laneCount = laneEnds.length;
    result.push(...group);
    group = [];
    laneEnds = [];
    groupEnd = -1;
  }

  for (const segment of segments) {
    if (segment.start >= groupEnd) finishGroup();
    let lane = laneEnds.findIndex((end) => end <= segment.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = segment.end;
    groupEnd = Math.max(groupEnd, segment.end);
    group.push({ ...segment, lane, laneCount: 1 });
  }
  finishGroup();
  return result;
}
