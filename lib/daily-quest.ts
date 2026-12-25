export type DailyQuest = {
  day: string;
  dismissed: boolean;
  completed: boolean;
  streak: number;
  goodThings: string[];
  badThings: string[];
};

export function questDay(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function questStreak(day: string, completedDays: string[]) {
  const completed = new Set(completedDays);
  const cursor = new Date(`${day}T00:00:00Z`);
  if (!completed.has(day)) cursor.setUTCDate(cursor.getUTCDate() - 1);

  let streak = 0;
  while (completed.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}
