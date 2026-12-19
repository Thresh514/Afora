import "server-only";
import { and, eq } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import { notifications } from "@/database/postgres/drizzle-schema";

export async function listNotifications(userId: string) {
  return getNeonDb().query.notifications.findMany({
    where: eq(notifications.userId, userId),
    orderBy: (n, { desc }) => desc(n.createdAt),
  });
}
export async function readNotification(userId: string, id: string) {
  await getNeonDb()
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
}
export async function insertNotifications(values: (typeof notifications.$inferInsert)[]) {
  if (!values.length) return;
  return getNeonDb().insert(notifications).values(values);
}
