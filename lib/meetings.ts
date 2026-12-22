export type MeetingPrompt = { label: string; count: number };
export type MeetingInput = {
  teamId: string | null;
  title: string;
  startsAt: string;
  durationMinutes: number;
  recurrence: "once" | "daily" | "weekly";
  prompts: MeetingPrompt[];
};
export type Meeting = MeetingInput & {
  id: string;
  groupId: string;
  groupTitle: string;
  teamTitle: string | null;
  scopeVersion: number;
};

export function meetingAudience(meeting: Meeting) {
  return meeting.teamId
    ? `${meeting.groupTitle} · ${meeting.teamTitle || "Team"}`
    : meeting.groupTitle;
}
export type MeetingOccurrence = { meeting: Meeting; startsAt: string };

function interval(meeting: MeetingInput) {
  return meeting.recurrence === "once" ? 0 : 86400000 * (meeting.recurrence === "weekly" ? 7 : 1);
}

export function occurrencesInRange(meeting: Meeting, start: Date, end: Date): MeetingOccurrence[] {
  const first = Date.parse(meeting.startsAt);
  const step = interval(meeting);
  let time = step ? first + Math.max(0, Math.ceil((+start - first) / step)) * step : first;
  const result: MeetingOccurrence[] = [];
  while (time < +end) {
    if (time >= +start) result.push({ meeting, startsAt: new Date(time).toISOString() });
    if (!step) break;
    time += step;
  }
  return result;
}

export function isOccurrence(meeting: MeetingInput, value: string) {
  const elapsed = Date.parse(value) - Date.parse(meeting.startsAt);
  const step = interval(meeting);
  return elapsed === 0 || (step > 0 && elapsed > 0 && elapsed % step === 0);
}
