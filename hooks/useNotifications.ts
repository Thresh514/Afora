"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { markAllNotificationsRead, markNotificationRead } from "@/actions/actions";
import { useUser } from "@/lib/auth-client";
import { getMyNotifications } from "@/lib/client-queries";
import { workspaceQueryKey } from "@/lib/workspace-query-client";
import type { Notification } from "@/types/notifications";
import { useWorkspaceQuery } from "./useWorkspaceQuery";

export function useNotifications() {
  const { user } = useUser();
  const key = user?.email ? `notifications:${user.email}` : null;
  const scope = user?.id || user?.email;
  const [items] = useWorkspaceQuery(key, getMyNotifications);
  // Temporarily hide meeting notifications while the feature is disabled.
  const notifications = (items || []).filter((notification) => notification.type !== "meeting");
  const queryClient = useQueryClient();
  const router = useRouter();
  const [markingAll, setMarkingAll] = useState(false);

  async function updateReadCache(ids: string[]) {
    if (!scope || !key) return;
    const queryKey = workspaceQueryKey(scope, key);
    const readIds = new Set(ids);
    await queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData<Notification[]>(queryKey, (current) =>
      current?.map((notification) =>
        readIds.has(notification.id) ? { ...notification, read: true } : notification
      )
    );
    void queryClient.invalidateQueries({ queryKey, exact: true });
  }

  async function markAsRead(id: string) {
    try {
      await markNotificationRead(id);
      await updateReadCache([id]);
    } catch {
      toast.error("Unable to mark notification as read");
    }
  }

  async function markAllAsRead() {
    setMarkingAll(true);
    try {
      const result = await markAllNotificationsRead();
      await updateReadCache([
        ...notifications.map((notification) => notification.id),
        ...result.ids,
      ]);
    } catch {
      toast.error("Unable to mark all notifications as read");
    } finally {
      setMarkingAll(false);
    }
  }

  async function openNotification(notification: Notification, externalInNewTab = true) {
    const { link } = notification;
    const internal = link?.startsWith("/") && !link.startsWith("//");
    if (link && !internal && externalInNewTab) window.open(link, "_blank", "noopener,noreferrer");
    if (!notification.read) await markAsRead(notification.id);
    if (link && internal) router.push(link);
    if (link && !internal && !externalInNewTab) window.location.assign(link);
  }

  return {
    notifications,
    unreadCount: notifications.filter((notification) => !notification.read).length,
    markingAll,
    markAsRead,
    markAllAsRead,
    openNotification,
  };
}
