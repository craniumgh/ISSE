import 'dotenv/config';
import { handleError, handleSuccess } from "../../utils/responseHandler.js";
import adminModel from "../../models/admin.js";

//======================= NOTIFICATION ROUTES =======================

export const get_notifications = async (req, res) => {
    try {
        const admin = req.admin;
        const limit = parseInt(req.query.limit) || 20;
        const offset = parseInt(req.query.offset) || 0;
        const status = req.query.status || "all";
        const type = req.query.type || "all";
        const dateFrom = req.query.dateFrom || "";
        const dateTo = req.query.dateTo || "";
        const search = req.query.search || "";

        const result = await adminModel.fetch_notifications(admin.admin_id, {
            limit,
            offset,
            status,
            type,
            dateFrom,
            dateTo,
            search
        });

        // Parse JSON data field if present
        result.notifications.forEach(notification => {
            if (notification.data) {
                try {
                    if (typeof notification.data === 'string') {
                        notification.data = JSON.parse(notification.data);
                    }
                } catch (e) {
                    // Keep as is if parsing fails
                }
            }
        });

        return handleSuccess(res, 200, "Admin notifications fetched successfully", {
            total: result.total,
            stats: result.stats,
            notifications: result.notifications
        });
    } catch (error) {
        return handleError(res, 500, error.message);
    }
};

export const mark_notification_as_read = async (req, res) => {
    try {
        const { notification_id } = req.params;
        const admin = req.admin;

        await adminModel.mark_notification_as_read(notification_id, admin.admin_id);

        return handleSuccess(res, 200, "Notification marked as read");
    } catch (error) {
        return handleError(res, 500, error.message);
    }
};

export const mark_all_notifications_as_read = async (req, res) => {
    try {
        const admin = req.admin;

        await adminModel.mark_all_notifications_as_read(admin.admin_id);

        return handleSuccess(res, 200, "All notifications marked as read");
    } catch (error) {
        return handleError(res, 500, error.message);
    }
};

export const bulk_mark_as_read = async (req, res) => {
    try {
        const admin = req.admin;
        const { notification_ids } = req.body;

        await adminModel.bulk_mark_as_read(notification_ids, admin.admin_id);

        return handleSuccess(res, 200, "Selected notifications marked as read");
    } catch (error) {
        return handleError(res, 500, error.message);
    }
};

export const delete_notification = async (req, res) => {
    try {
        const { notification_id } = req.params;
        const admin = req.admin;

        await adminModel.delete_notification(notification_id, admin.admin_id);

        return handleSuccess(res, 200, "Notification deleted");
    } catch (error) {
        return handleError(res, 500, error.message);
    }
};

export const bulk_delete_notifications = async (req, res) => {
    try {
        const admin = req.admin;
        const { notification_ids } = req.body;

        await adminModel.bulk_delete_notifications(notification_ids, admin.admin_id);

        return handleSuccess(res, 200, "Selected notifications deleted");
    } catch (error) {
        return handleError(res, 500, error.message);
    }
};

export const get_unread_notification_count = async (req, res) => {
    try {
        const admin = req.admin;

        const count = await adminModel.get_unread_notification_count(admin.admin_id);

        return handleSuccess(res, 200, "Unread count fetched successfully", {
            unread_count: count
        });
    } catch (error) {
        return handleError(res, 500, error.message);
    }
};

//======================= HELPER FUNCTION FOR TRIGGERS =======================

/**
 * Global helper to create admin notifications from other controllers
 */
export const createAdminNotification = async (type, title, message, data = {}) => {
    try {
        const notificationData = {
            type,
            title,
            message,
            data: JSON.stringify(data),
            is_read: 0
        };

        await adminModel.create_notification(notificationData);
        return true;
    } catch (error) {
        console.error(`Error creating admin notification (${type}):`, error);
        return false;
    }
};
