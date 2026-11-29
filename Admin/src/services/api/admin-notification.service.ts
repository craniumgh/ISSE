import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

// Types
export interface AdminNotification {
    notification_id: number;
    admin_id: number | null;
    type: string;
    title: string;
    message: string;
    data: any;
    is_read: number;
    read_at: string | null;
    created_at: string;
}

export interface AdminNotificationsResponse {
    total: number;
    notifications: AdminNotification[];
}

export const adminNotificationService = {
    // Get all notifications
    getNotifications: async (limit = 50, offset = 0): Promise<ApiResponse<AdminNotificationsResponse>> => {
        return await apiClient.get(API_ENDPOINTS.NOTIFICATIONS_LIST, {
            params: { limit, offset },
        });
    },

    // Mark a notification as read
    markAsRead: async (notificationId: number): Promise<ApiResponse> => {
        return await apiClient.put(API_ENDPOINTS.NOTIFICATION_READ(notificationId));
    },

    // Mark all notifications as read
    markAllAsRead: async (): Promise<ApiResponse> => {
        return await apiClient.put(API_ENDPOINTS.NOTIFICATIONS_READ_ALL);
    },

    // Get unread notification count
    getUnreadCount: async (): Promise<ApiResponse<{ unread_count: number }>> => {
        return await apiClient.get(API_ENDPOINTS.NOTIFICATIONS_UNREAD_COUNT);
    },
};
