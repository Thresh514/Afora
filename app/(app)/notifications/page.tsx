"use client";

import type { Notification } from "@/types/notifications";
import { useNotifications } from "@/hooks/useNotifications";
import { Button } from "@/components/ui/button";
import { Bell, CalendarDays, Check, Mail, MessageSquare, Star, UserPlus } from "lucide-react";

const getNotificationIcon = (type: Notification["type"]) => {
  switch (type) {
    case "meeting":
      return <CalendarDays className="h-4 w-4" />;
    case "message":
      return <MessageSquare className="h-5 w-5" />;
    case "mention":
      return <Mail className="h-5 w-5" />;
    case "follow":
      return <UserPlus className="h-5 w-5" />;
    case "star":
      return <Star className="h-5 w-5" />;
    case "system":
    case "welcome":
    case "assignment":
    case "deadline":
      return <Bell className="h-5 w-5" />;
    default:
      return <Bell className="h-5 w-5" />;
  }
};

export default function NotificationsPage() {
  const { notifications, unreadCount, markingAll, markAsRead, markAllAsRead, openNotification } =
    useNotifications();

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="font-app-display text-2xl text-foreground">Notifications</h1>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="rounded-full bg-brand/10 px-3 py-1 text-sm text-brand">
            {unreadCount} unread
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={markingAll || unreadCount === 0}
            onClick={() => void markAllAsRead()}
          >
            Mark all as read
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {notifications.map((notification) => {
          return (
            <div
              key={notification.id}
              className={`flex items-start gap-4 p-4 rounded-lg transition-colors ${
                notification.read
                  ? "bg-card border border-border/70"
                  : "bg-accent/40 border border-brand/20"
              } hover:bg-accent/60`}
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 items-start gap-4 text-left rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => void openNotification(notification, false)}
              >
                <div
                  className={`p-2 rounded-full ${
                    notification.read ? "bg-muted text-muted-foreground" : "bg-brand/10 text-brand"
                  }`}
                >
                  {getNotificationIcon(notification.type)}
                </div>

                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <h3 className="font-semibold text-card-foreground">{notification.title}</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        {new Date(notification.time).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-muted-foreground">{notification.description}</p>
                </div>
              </button>
              {!notification.read && (
                <button
                  type="button"
                  onClick={() => void markAsRead(notification.id)}
                  className="shrink-0 rounded-sm p-1 text-brand hover:text-brand/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  title="Mark as read"
                  aria-label="Mark as read"
                >
                  <Check className="h-4 w-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
