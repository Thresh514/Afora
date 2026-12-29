import "server-only";
import { and, eq, isNotNull, lte } from "drizzle-orm";
import { z } from "zod";
import { dailyQuests } from "@/database/postgres/drizzle-schema";
import { getNeonDb } from "@/lib/neon/db";
import { dailyTeamQuestion, questDay, questStreak, type DailyQuest } from "@/lib/daily-quest";
import { requireUser } from "../authorization";
import { perform } from "./shared";

function today(timeZone: string) {
  return questDay(z.string().min(1).max(100).parse(timeZone));
}

async function readQuest(userId: string, day: string): Promise<DailyQuest> {
  const db = getNeonDb();
  const [todayRows, completedDays] = await Promise.all([
    db
      .select()
      .from(dailyQuests)
      .where(and(eq(dailyQuests.userId, userId), eq(dailyQuests.day, day))),
    db
      .select({ day: dailyQuests.day })
      .from(dailyQuests)
      .where(
        and(
          eq(dailyQuests.userId, userId),
          lte(dailyQuests.day, day),
          isNotNull(dailyQuests.completedAt)
        )
      ),
  ]);
  const row = todayRows[0];
  const days = completedDays.map((entry) => entry.day).filter((entry) => entry !== day);
  if (row?.completedAt) days.push(day);
  return {
    day,
    dismissed: Boolean(row?.dismissedAt),
    completed: Boolean(row?.completedAt),
    streak: questStreak(day, days),
    goodThings: row?.goodThings || [],
    badThings: row?.badThings || [],
    teamQuestion: row?.teamQuestion ?? dailyTeamQuestion(day),
    teamRating: row?.teamRating ?? null,
  };
}

export async function getDailyQuest(timeZone: string) {
  const user = await requireUser();
  return readQuest(user.id, today(timeZone));
}

export async function dismissDailyQuest(timeZone: string, expectedDay: string) {
  return perform(async () => {
    const user = await requireUser();
    const day = today(timeZone);
    if (day !== expectedDay) throw new Error("A new daily quest is available. Please reopen it.");
    const db = getNeonDb();
    await db
      .insert(dailyQuests)
      .values({ userId: user.id, day, dismissedAt: new Date().toISOString() })
      .onConflictDoNothing();
    return { quest: await readQuest(user.id, day) };
  });
}

const answers = z.array(z.string().trim().min(1).max(1000)).length(3);

export async function completeDailyQuest(
  timeZone: string,
  expectedDay: string,
  goodThings: string[],
  badThings: string[],
  teamRating: number
) {
  return perform(async () => {
    const user = await requireUser();
    const day = today(timeZone);
    if (day !== expectedDay) throw new Error("A new daily quest is available. Please reopen it.");
    const values = {
      goodThings: answers.parse(goodThings),
      badThings: answers.parse(badThings),
      teamQuestion: dailyTeamQuestion(day),
      teamRating: z.number().int().min(1).max(5).parse(teamRating),
      completedAt: new Date().toISOString(),
    };
    await getNeonDb()
      .insert(dailyQuests)
      .values({ userId: user.id, day, ...values })
      .onConflictDoUpdate({
        target: [dailyQuests.userId, dailyQuests.day],
        set: values,
      });
    return { quest: await readQuest(user.id, day) };
  });
}
