import "server-only";
import { requireUser } from "../authorization";
import { listNotifications, readNotification } from "../data/notifications";
import { isoTimestamp } from "../data/workspace";
import { insertNotifications } from "@/lib/server/data/notifications";
import { findUser } from "@/lib/server/data/workspace";
import type { Notification } from "@/types/notifications";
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
    description: n.description,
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
