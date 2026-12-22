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
export async function readAllNotifications(userId: string) {
  const rows = await getNeonDb()
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)))
    .returning({ id: notifications.id });
  return rows.map((row) => row.id);
}
export async function insertNotifications(values: (typeof notifications.$inferInsert)[]) {
  if (!values.length) return;
  return getNeonDb().insert(notifications).values(values);
}
export async function hasNotification(
  userId: string,
  type: string,
  title: string,
  link?: string | null
) {
  const row = await getNeonDb().query.notifications.findFirst({
    where: and(
      eq(notifications.userId, userId),
      eq(notifications.type, type),
      eq(notifications.title, title),
      link ? eq(notifications.link, link) : undefined
    ),
    columns: { id: true },
  });
  return Boolean(row);
}
