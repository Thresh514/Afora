"use client";

import type { Notification } from "@/types/notifications";
import { useNotifications } from "@/hooks/useNotifications";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Bell, CalendarDays, Check, Mail, MessageSquare, Star, UserPlus } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { ScrollArea } from "@/components/ui/scroll-area";

const getNotificationIcon = (type: Notification["type"]) => {
  switch (type) {
    case "meeting":
      return <CalendarDays className="h-4 w-4" />;
    case "message":
      return <MessageSquare className="h-4 w-4" />;
    case "mention":
      return <Mail className="h-4 w-4" />;
    case "follow":
      return <UserPlus className="h-4 w-4" />;
    case "star":
      return <Star className="h-4 w-4" />;
    case "system":
    case "welcome":
    case "assignment":
    case "deadline":
      return <Bell className="h-4 w-4" />;
    default:
      return <Bell className="h-4 w-4" />;
  }
};

export default function NotificationDropdown() {
  const { notifications, unreadCount, markingAll, markAsRead, markAllAsRead, openNotification } =
    useNotifications();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
          className="relative size-9 rounded-full text-foreground [&_svg]:size-5"
        >
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-medium text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[26rem] p-0" align="end" sideOffset={8}>
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h3 className="text-lg font-semibold">Notifications</h3>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <span className="text-xs text-muted-foreground">{unreadCount} unread</span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-brand"
              disabled={markingAll || unreadCount === 0}
              onClick={() => void markAllAsRead()}
            >
              Mark all as read
            </Button>
          </div>
        </div>
        <ScrollArea className="h-[360px]">
          <div className="space-y-0">
            {notifications.length === 0 ? (
              <div className="flex h-[360px] items-center justify-center px-6 text-center text-base text-muted-foreground">
                No notifications yet
              </div>
            ) : (
              notifications.map((notification) => {
                return (
                  <div
                    key={notification.id}
                    className={`flex items-start gap-2 border-b px-5 py-4 last:border-b-0 transition-colors ${
                      notification.read ? "bg-background" : "bg-muted/50"
                    } hover:bg-muted/80`}
                  >
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-start gap-3 text-left rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={async () => {
                        await openNotification(notification);
                        if (notification.link) setOpen(false);
                      }}
                    >
                      <div
                        className={`shrink-0 rounded-full p-1.5 ${
                          notification.read
                            ? "bg-muted text-muted-foreground"
                            : "bg-brand/10 text-brand"
                        }`}
                      >
                        {getNotificationIcon(notification.type)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-base font-medium">{notification.title}</p>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {notification.description}
                        </p>
                        <span className="text-xs text-muted-foreground">
                          {new Date(notification.time).toLocaleString()}
                        </span>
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
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
        <div className="border-t p-3">
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block w-full rounded-md px-3 py-2.5 text-center text-sm font-medium text-brand hover:bg-muted"
          >
            View all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
