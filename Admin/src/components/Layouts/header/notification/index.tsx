"use client";

import {
  Dropdown,
  DropdownContent,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BellIcon } from "./icons";
import { adminNotificationService, AdminNotification } from "@/services/api";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { useRouter } from "next/navigation";

dayjs.extend(relativeTime);

export function Notification() {
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState<AdminNotification[]>([]);
  const isMobile = useIsMobile();
  const router = useRouter();

  const fetchData = async () => {
    try {
      // Get unread count
      const countRes = await adminNotificationService.getUnreadCount();
      if (countRes.success && countRes.data) {
        setUnreadCount(countRes.data.unread_count);
      }

      // Get latest 5 notifications
      const listRes = await adminNotificationService.getNotifications(5);
      if (listRes.success && listRes.data) {
        setRecentNotifications(listRes.data.notifications);
      }
    } catch (error) {
      console.error("Failed to fetch header notifications", error);
    }
  };

  useEffect(() => {
    fetchData();
    // Poll every 1 minute for basic real-time
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleNotificationClick = async (notification: AdminNotification) => {
    setIsOpen(false);
    if (!notification.is_read) {
      await adminNotificationService.markAsRead(notification.notification_id);
      fetchData(); // refresh count
    }

    if (notification.data && notification.data.url) {
      router.push(notification.data.url);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;

    try {
      const response = await adminNotificationService.markAllAsRead();
      if (response.success) {
        fetchData();
      }
    } catch (error) {
      console.error('Failed to mark all notifications as read', error);
    }
  };

  const getIconByType = (type: string) => {
    switch (type) {
      case 'application':
      case 'applications':
        return "🎓";
      case 'partnership':
      case 'partnerships':
        return "🤝";
      case 'contact':
      case 'contacts':
        return "✉️";
      case 'newsletter':
      case 'newsletters':
        return "📬";
      case 'profile_update': return "👤";
      case 'document_submitted': return "📄";
      case 'payment_received': return "💰";
      default: return "🔔";
    }
  };

  return (
    <Dropdown
      isOpen={isOpen}
      setIsOpen={(open) => {
        setIsOpen(open);
        if (open) fetchData(); // refresh on open
      }}
    >
      <DropdownTrigger
        className="grid size-12 place-items-center rounded-full border bg-gray-2 text-dark outline-none hover:text-primary focus-visible:border-primary focus-visible:text-primary dark:border-dark-4 dark:bg-dark-3 dark:text-white dark:focus-visible:border-primary"
        aria-label="View Notifications"
      >
        <span className="relative">
          <BellIcon />

          {unreadCount > 0 && (
            <span
              className={cn(
                "absolute -right-1 -top-1 z-1 flex size-5 items-center justify-center rounded-full bg-red-light text-[10px] font-bold text-white ring-2 ring-gray-2 dark:ring-dark-3",
              )}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
              <span className="absolute inset-0 -z-1 animate-ping rounded-full bg-red-light opacity-75" />
            </span>
          )}
        </span>
      </DropdownTrigger>

      <DropdownContent
        align="end"
        className="border border-stroke bg-white px-3.5 py-3 shadow-md dark:border-dark-3 dark:bg-gray-dark min-[350px]:min-w-[22rem]"
      >
        <div className="mb-2 flex items-center justify-between px-2 py-1.5 border-b border-stroke dark:border-dark-3 pb-3">
          <span className="text-lg font-semibold text-dark dark:text-white">
            Notifications
          </span>
          <button
            type="button"
            onClick={handleMarkAllAsRead}
            disabled={unreadCount === 0}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold transition-all",
              unreadCount > 0
                ? "bg-primary text-white hover:bg-primary/90"
                : "bg-gray-100 text-gray-400 cursor-not-allowed dark:bg-dark-4 dark:text-gray-5",
            )}
          >
            Mark all read
          </button>
        </div>

        <ul className="mb-3 max-h-[23rem] space-y-1.5 overflow-y-auto">
          {recentNotifications.length > 0 ? (
            recentNotifications.map((item) => (
              <li key={item.notification_id} role="menuitem">
                <div
                  onClick={() => handleNotificationClick(item)}
                  className={cn(
                    "flex cursor-pointer items-center gap-4 rounded-lg px-2 py-2 outline-none transition-colors",
                    item.is_read
                      ? "hover:bg-gray-2 dark:hover:bg-dark-3"
                      : "bg-blue-light-6 hover:bg-blue-light-5 dark:bg-primary/10 dark:hover:bg-primary/20"
                  )}
                >
                  <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-gray-100 text-xl dark:bg-dark-4">
                    {getIconByType(item.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <strong className="block truncate text-sm font-semibold text-dark dark:text-white">
                      {item.title}
                    </strong>
                    <span className="block truncate text-xs text-gray-5 dark:text-gray-4 mt-0.5">
                      {item.message}
                    </span>
                    <span className="block text-[10px] text-gray-4 dark:text-gray-5 mt-1">
                      {dayjs(item.created_at).fromNow()}
                    </span>
                  </div>
                  {!item.is_read && (
                    <div className="size-2 rounded-full bg-primary flex-shrink-0"></div>
                  )}
                </div>
              </li>
            ))
          ) : (
            <div className="py-8 text-center text-sm text-gray-4 dark:text-gray-5">
              No recent notifications
            </div>
          )}
        </ul>

        <Link
          href="/admin/notifications"
          onClick={() => setIsOpen(false)}
          className="block rounded-lg border border-primary p-2.5 text-center text-sm font-bold tracking-wide text-primary outline-none transition-all hover:bg-primary hover:text-white focus:bg-primary focus:text-white dark:border-dark-4 dark:text-gray-4 dark:hover:bg-dark-3"
        >
          See all notifications
        </Link>
      </DropdownContent>
    </Dropdown>
  );
}
