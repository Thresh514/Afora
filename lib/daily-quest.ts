export type DailyQuest = {
  day: string;
  dismissed: boolean;
  completed: boolean;
  streak: number;
  goodThings: string[];
  badThings: string[];
  teamQuestion: string;
  teamRating: number | null;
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

const teamQuestions = [
  "I felt supported by my team today.",
  "I had a clear understanding of my team's priorities today.",
  "I felt comfortable sharing my ideas with my team today.",
  "Collaboration with my team was effective today.",
  "I felt connected to my team today.",
  "I had the resources I needed to contribute to my team today.",
  "Communication within my team was clear today.",
];

export function dailyTeamQuestion(day: string) {
  const dayIndex = Math.floor(Date.parse(day + "T00:00:00Z") / 86_400_000);
  return teamQuestions[
    ((dayIndex % teamQuestions.length) + teamQuestions.length) % teamQuestions.length
  ];
}
