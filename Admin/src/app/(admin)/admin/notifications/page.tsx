"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { adminNotificationService, AdminNotification } from "@/services/api";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/useToast";

dayjs.extend(relativeTime);

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const router = useRouter();
  const { showSuccess, showError } = useToast();

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const response = await adminNotificationService.getNotifications(100);
      if (response.success && response.data) {
        setNotifications(response.data.notifications);
      }
    } catch (error: any) {
      showError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAsRead = async (id: number) => {
    try {
      const response = await adminNotificationService.markAsRead(id);
      if (response.success) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.notification_id === id ? { ...n, is_read: 1 } : n
          )
        );
      }
    } catch (error: any) {
      showError(error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const response = await adminNotificationService.markAllAsRead();
      if (response.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
        showSuccess("All notifications marked as read");
      }
    } catch (error: any) {
      showError(error);
    }
  };

  const handleNotificationClick = async (notification: AdminNotification) => {
    // Mark as read first
    if (!notification.is_read) {
      await handleMarkAsRead(notification.notification_id);
    }

    // Redirect if URL is provided in metadata
    if (notification.data && notification.data.url) {
      router.push(notification.data.url);
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filter === "unread") return n.is_read === 0;
    if (filter === "read") return n.is_read === 1;
    return true;
  });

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
      case 'profile_update':
        return "👤";
      case 'document_submitted':
        return "📄";
      case 'payment_received':
        return "💰";
      default:
        return "🔔";
    }
  };

  return (
    <>
      <Breadcrumb pageName="🔔 Notifications" />

      <div className="mb-6 flex items-center justify-end">
        <div className="flex gap-2">
          <button
            onClick={handleMarkAllAsRead}
            disabled={notifications.filter(n => !n.is_read).length === 0}
            className="rounded-lg border border-stroke bg-white px-4 py-2.5 text-body-sm font-medium hover:bg-gray-2 disabled:opacity-50 dark:border-strokedark dark:bg-gray-dark"
          >
            Mark all as read
          </button>
        </div>
      </div>

      <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
        {/* Filter buttons */}
        <div className="mb-6 flex flex-wrap gap-3">
          <button
            onClick={() => setFilter("all")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${filter === "all" ? "bg-primary text-white" : "border border-stroke text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3"
              }`}
          >
            All
          </button>
          <button
            onClick={() => setFilter("unread")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${filter === "unread" ? "bg-primary text-white" : "border border-stroke text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3"
              }`}
          >
            Unread
          </button>
          <button
            onClick={() => setFilter("read")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${filter === "read" ? "bg-primary text-white" : "border border-stroke text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3"
              }`}
          >
            Read
          </button>
        </div>

        {/* Notifications list */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotifications.map((notification) => (
              <div
                key={notification.notification_id}
                onClick={() => handleNotificationClick(notification)}
                className={`flex cursor-pointer items-start gap-4 rounded-lg border p-4 transition hover:shadow-md ${notification.is_read
                  ? "border-stroke bg-white dark:border-dark-3 dark:bg-gray-dark"
                  : "border-primary/20 bg-blue-light-6 dark:border-primary/20 dark:bg-primary/10"
                  }`}
              >
                <div className="relative flex-shrink-0">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-2xl dark:bg-dark-3">
                    {getIconByType(notification.type)}
                  </div>
                  {!notification.is_read && (
                    <span className="absolute right-0 top-0 block h-3 w-3 rounded-full border-2 border-white bg-primary dark:border-gray-dark"></span>
                  )}
                </div>

                <div className="flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="mb-1 font-medium text-dark dark:text-white">
                        {notification.title}
                      </h4>
                      <p className="text-sm text-gray-5 dark:text-gray-4">
                        {notification.message}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-gray-4 dark:text-gray-5">
                    {dayjs(notification.created_at).fromNow()}
                  </p>
                </div>
              </div>
            ))}

            {filteredNotifications.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <svg
                  className="mb-4 h-16 w-16 text-gray-4 dark:text-gray-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                <h3 className="mb-2 text-lg font-semibold text-dark dark:text-white">
                  No notifications
                </h3>
                <p className="text-sm text-gray-5 dark:text-gray-4">
                  {filter === 'all'
                    ? "You're all caught up! Check back later for new notifications."
                    : `You have no ${filter} notifications.`
                  }
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
