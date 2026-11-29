import 'dotenv/config';
import jwt from "jsonwebtoken";
import db from "../../config/db.js";
import { notificationModel, deviceModel } from "../../models/notification.js";
import { deliverPushToUser, UserNotificationService } from "../../utils/notificationService.js";

const JWT_SECRET = process.env.JWT_SECRET_USER || "javaScriptIsFundkyldkdladkladjfljalsdjf";

/**
 * Sends a notification to a specific user by mapping it to FCM / DB tracking.
 * Provides backwards compatibility for legacy scripts as well as InstaYaar notifications.
 */
export const sendNotificationToUserHelper = async (
  userId,
  type,
  titleKey,
  bodyKey,
  data = {},
  skipSave = false
) => {
  const title = String(titleKey || "InstaYaar update");
  const body = String(bodyKey || "");
  const payload = {
    type,
    title,
    body,
    data: { ...data, type },
  };

  if (skipSave) {
    const result = await deliverPushToUser(userId, data?.userType || "Employer", {
      title,
      body,
      data: payload.data,
    });
    return result.delivered;
  }

  return UserNotificationService.sendToUser(userId, data?.userType || "Employer", payload);
};

const getActor = (req) => ({
  userId: req.userId,
  userType: req.userType === "Yaar" ? "Yaar" : "Employer",
});

const parsePaging = (req) => ({
  limit: Math.min(Math.max(Number(req.query.limit) || 30, 1), 100),
  offset: Math.max(Number(req.query.offset) || 0, 0),
});

export const getMyNotificationsController = async (req, res) => {
  try {
    const actor = getActor(req);
    const paging = parsePaging(req);
    const [notifications, unreadCount] = await Promise.all([
      notificationModel.list({ ...actor, ...paging }),
      notificationModel.unreadCount(actor),
    ]);

    return res.status(200).json({
      status: true,
      success: true,
      result: notifications,
      data: notifications,
      notifications,
      unreadCount,
    });
  } catch (error) {
    console.error("Failed to fetch user notifications:", error);
    return res.status(500).json({ status: false, success: false, message: "Failed to fetch notifications" });
  }
};

export const getUnreadNotificationCountController = async (req, res) => {
  try {
    const unreadCount = await notificationModel.unreadCount(getActor(req));
    return res.status(200).json({ status: true, success: true, unreadCount });
  } catch (error) {
    console.error("Failed to fetch notification count:", error);
    return res.status(500).json({ status: false, success: false, message: "Failed to fetch notification count" });
  }
};

export const markNotificationReadController = async (req, res) => {
  try {
    const notificationId = Number(req.params.notificationId);
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({ status: false, success: false, message: "Valid notification id is required" });
    }

    await notificationModel.markRead({ ...getActor(req), notificationId });
    const unreadCount = await notificationModel.unreadCount(getActor(req));
    return res.status(200).json({ status: true, success: true, message: "Notification marked as read", unreadCount });
  } catch (error) {
    console.error("Failed to mark notification read:", error);
    return res.status(500).json({ status: false, success: false, message: "Failed to update notification" });
  }
};

export const markAllNotificationsReadController = async (req, res) => {
  try {
    const actor = getActor(req);
    await notificationModel.markAllRead(actor);
    return res.status(200).json({ status: true, success: true, message: "All notifications marked as read", unreadCount: 0 });
  } catch (error) {
    console.error("Failed to mark notifications read:", error);
    return res.status(500).json({ status: false, success: false, message: "Failed to update notifications" });
  }
};

/**
 * Register device FCM token for push notifications
 */
export const registerDeviceTokenController = async (req, res) => {
  try {
    const token = req.body.device_token || req.body.deviceToken || req.body.fcm || req.body.token || req.body.fcmToken;
    const deviceType = req.body.device_type || req.body.deviceType || "android";
    const appVersion = req.body.app_version || req.body.appVersion || "";
    const directUserId = req.body.userId || req.body.user_id || req.body.clientId || req.body.client_id || req.body.id;
    const directUserType = req.body.userType || req.body.user_type || req.body.role;

    if (!token || typeof token !== "string" || token.trim() === "") {
      return res.status(400).json({ success: false, message: "Valid device token is required" });
    }

    const cleanToken = token.trim();
    let resolvedId = directUserId || null;
    let resolvedType = directUserType || null;

    // If an authorization token was sent, extract and resolve user profile
    const authHeader = req.headers.authorization;
    if (authHeader) {
      try {
        const rawToken = authHeader.replace("Bearer ", "").trim();
        let decoded = null;
        try {
          decoded = jwt.verify(rawToken, JWT_SECRET);
        } catch (_) {
          decoded = jwt.decode(rawToken);
        }
        if (decoded && (decoded.id || decoded.userId || decoded._id)) {
          resolvedId = decoded.id || decoded.userId || decoded._id;
          resolvedType = decoded.type || decoded.role || resolvedType;
        }
      } catch (authErr) {
        // Silently continue for unauthenticated/guest tokens
      }
    }

    if (resolvedId) {
      const typeStr = String(resolvedType || "").toLowerCase();
      let normalizedRole = "Employer";
      if (["employer", "user", "client"].includes(typeStr)) {
        normalizedRole = "Employer";
        await db.query("UPDATE tbl_clients SET fcm = ? WHERE _id = ? OR userId = ?", [cleanToken, resolvedId, resolvedId]);
      } else if (["expert", "yaar", "freelancer"].includes(typeStr)) {
        normalizedRole = "Yaar";
        await db.query("UPDATE tbl_yaars SET fcm = ? WHERE _id = ? OR freelancerId = ?", [cleanToken, resolvedId, resolvedId]);
      } else {
        // Auto-match client or yaar by ID
        const clientMatch = await db.query("SELECT _id FROM tbl_clients WHERE _id = ? OR userId = ? LIMIT 1", [resolvedId, resolvedId]);
        if (clientMatch.length > 0) {
          normalizedRole = "Employer";
          await db.query("UPDATE tbl_clients SET fcm = ? WHERE _id = ?", [cleanToken, clientMatch[0]._id]);
        } else {
          normalizedRole = "Yaar";
          const yaarMatch = await db.query("SELECT _id FROM tbl_yaars WHERE _id = ? OR freelancerId = ? LIMIT 1", [resolvedId, resolvedId]);
          if (yaarMatch.length > 0) {
            await db.query("UPDATE tbl_yaars SET fcm = ? WHERE _id = ?", [cleanToken, yaarMatch[0]._id]);
          }
        }
      }

      await deviceModel.register({
        userId: resolvedId,
        userType: normalizedRole,
        token: cleanToken,
        platform: deviceType,
        appVersion,
      });

      console.log(`[FCM] Registered token for user ${resolvedId} (${normalizedRole}): ${cleanToken.substring(0, 15)}...`);
    } else {
      console.log(`[FCM] Registered unauthenticated device token (${deviceType}): ${cleanToken.substring(0, 15)}...`);
    }

    return res.status(200).json({
      success: true,
      message: "Device token registered successfully",
      data: {
        device_token: cleanToken,
        device_type: deviceType,
        app_version: appVersion,
        userId: resolvedId,
      },
    });
  } catch (error) {
    console.error("Error registering device token:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to register device token" });
  }
};

/**
 * Unregister device FCM token
 */
export const unregisterDeviceTokenController = async (req, res) => {
  try {
    const token = req.body.device_token || req.body.deviceToken || req.body.fcm || req.body.token;
    if (token && typeof token === "string" && token.trim() !== "") {
      const cleanToken = token.trim();
      await deviceModel.unregister({ token: cleanToken });
      await db.query("UPDATE tbl_clients SET fcm = '' WHERE fcm = ?", [cleanToken]);
      await db.query("UPDATE tbl_yaars SET fcm = '' WHERE fcm = ?", [cleanToken]);
    }

    return res.status(200).json({
      success: true,
      message: "Device token unregistered successfully",
    });
  } catch (error) {
    console.error("Error unregistering device token:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to unregister device token" });
  }
};


