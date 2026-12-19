"use client";

import type { Notification } from "@/types/notifications";
import { getMyNotifications } from "@/lib/client-queries";
import { markNotificationRead } from "@/lib/client-actions";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { useUser } from "@/lib/auth-client";
import { Bell, Check, Mail, MessageSquare, Star, UserPlus } from "lucide-react";

const getNotificationIcon = (type: Notification["type"]) => {
  switch (type) {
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
  const { user } = useUser();
  const [items] = useWorkspaceQuery(
    user?.email ? `notifications:${user.email}` : null,
    getMyNotifications
  );
  const notifications = items || [];

  const markAsRead = async (id: string) => {
    await markNotificationRead(id);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="font-app-display text-2xl text-foreground">Notifications</h1>
        {/* <p>This is a mock page for notifications.</p> */}
        <div className="rounded-full bg-brand/10 px-3 py-1 text-sm text-brand">
          {unreadCount} unread
        </div>
      </div>

      <div className="space-y-4">
        {notifications.map((notification) => {
          const { link } = notification;
          return (
            <div
              key={notification.id}
              className={`flex items-start gap-4 p-4 rounded-lg transition-colors ${
                notification.read
                  ? "bg-card border border-border/70"
                  : "bg-accent/40 border border-brand/20"
              } hover:bg-accent/60`}
              style={{ cursor: link ? "pointer" : "auto" }}
              onClick={link ? () => document.location.assign(link) : undefined}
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
                    {!notification.read && (
                      <button
                        onClick={(evt) => {
                          evt.stopPropagation();
                          markAsRead(notification.id);
                        }}
                        className="text-brand transition-colors hover:text-brand/80"
                        title="Mark as read"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-muted-foreground">{notification.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
