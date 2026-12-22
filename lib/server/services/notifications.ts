import "server-only";
import { requireUser } from "../authorization";
import {
  hasNotification,
  insertNotifications,
  listNotifications,
  readAllNotifications,
  readNotification,
} from "../data/notifications";
import { findUser, isoTimestamp } from "../data/workspace";
import type { Notification } from "@/types/notifications";
import { plainNotificationText } from "@/lib/utils";

export type NotificationInput = {
  type: string;
  title: string;
  description: string;
  link?: string;
};

export function personName(user: { displayName?: string | null; email?: string | null }) {
  return user.displayName?.trim() || user.email || "A teammate";
}
export const orgLink = (groupId: string) => `/org/${groupId}`;
export const teamLink = (groupId: string, teamId: string) => `/org/${groupId}/proj/${teamId}`;
export const taskLink = (groupId: string, teamId: string, stageId: string, taskId: string) =>
  `/org/${groupId}/proj/${teamId}/stage/${stageId}/task/${taskId}`;

function rowsFor(userIds: string[], n: NotificationInput, exceptUserId?: string) {
  return [...new Set(userIds.filter((id) => id && id !== exceptUserId))].map((userId) => ({
    userId,
    type: n.type,
    title: n.title,
    description: plainNotificationText(n.description),
    link: n.link,
    isRead: false,
  }));
}

export async function notifyUsers(userIds: string[], n: NotificationInput, exceptUserId?: string) {
  try {
    const values = rowsFor(userIds, n, exceptUserId);
    if (values.length) await insertNotifications(values);
  } catch (error) {
    console.error("Failed to send notifications", error);
  }
}
export async function notifyUser(
  userId: string | null | undefined,
  n: NotificationInput,
  exceptUserId?: string
) {
  if (!userId) return;
  await notifyUsers([userId], n, exceptUserId);
}
export async function notifyEach(
  items: { userId: string; notification: NotificationInput }[],
  exceptUserId?: string
) {
  try {
    const values = items.flatMap((item) => rowsFor([item.userId], item.notification, exceptUserId));
    if (values.length) await insertNotifications(values);
  } catch (error) {
    console.error("Failed to send notifications", error);
  }
}
export async function notifyOnce(userId: string, n: NotificationInput) {
  try {
    if (await hasNotification(userId, n.type, n.title, n.link)) return;
    await insertNotifications(rowsFor([userId], n));
  } catch (error) {
    console.error("Failed to send notification", error);
  }
}

export async function sendNotification(n: Notification, userEmail: string) {
  const user = await findUser(userEmail);
  if (!user) throw new Error("User not found");
  return insertNotifications([
    {
      userId: user.id,
      type: n.type,
      title: n.title,
      description: n.description,
      link: n.link,
      isRead: n.read,
    },
  ]);
}
export async function sendNotificationBulk(n: Notification, userEmails: string[]) {
  const users = await Promise.all(userEmails.map(findUser));
  if (users.some((u) => !u)) throw new Error("User not found");
  if (!users.length) return;
  return insertNotifications(
    users.map((u) => ({
      userId: u!.id,
      type: n.type,
      title: n.title,
      description: n.description,
      link: n.link,
      isRead: n.read,
    }))
  );
}

export async function getMyNotifications() {
  const actor = await requireUser();
  const rows = await listNotifications(actor.id);
  return rows.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    description: plainNotificationText(n.description),
    link: n.link || undefined,
    time: isoTimestamp(n.createdAt),
    read: n.isRead,
  }));
}
export async function markNotificationRead(id: string) {
  const actor = await requireUser();
  await readNotification(actor.id, id);
  return { success: true };
}
export async function markAllNotificationsRead() {
  const actor = await requireUser();
  const ids = await readAllNotifications(actor.id);
  return { success: true, ids };
}
