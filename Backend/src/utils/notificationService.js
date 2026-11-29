import { notificationModel, deviceModel } from "../models/notification.js";
import db from "../config/db.js";
import { sendNotificationToUser, sendNotificationToMultipleUsers } from "../notification/firebaseUserNotification.js";
import { getGlobalSocketIO } from "./socketManager.js";
import { getActorLanguage } from "./languagePreference.js";
import { t } from "./localization.js";
import { EMPLOYER_USER_TYPE, PROVIDER_USER_TYPE, normalizeUserType } from "./providerTerminology.js";

const SENSITIVE_KEYS = new Set([
  "aadhaar",
  "aadhaarnumber",
  "aadhaar_number",
  "otp",
  "password",
  "token",
  "jwt",
  "auth_token",
  "authorization",
  "bankaccount",
  "bank_account",
  "accountnumber",
  "ifsc",
  "upisecret",
  "upi_secret",
  "pin",
  "secret",
  "raw_id_doc",
]);

export const sanitizeNotificationData = (inputData = {}) => {
  if (!inputData || typeof inputData !== "object") return {};
  const cleaned = {};
  for (const [key, value] of Object.entries(inputData)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_KEYS.has(lowerKey)) {
      continue;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      cleaned[key] = sanitizeNotificationData(value);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
};

const ensureAdminNotificationTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS tbl_admin_notifications (
      notification_id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      admin_id INT NULL,
      type VARCHAR(80) NOT NULL,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      data JSON NULL,
      is_read TINYINT(1) NOT NULL DEFAULT 0,
      read_at DATETIME NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_admin_read_created (admin_id, is_read, created_at),
      INDEX idx_global_read_created (is_read, created_at),
      INDEX idx_type_created (type, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
};

const resolveAdminUrl = (type, data = {}) => {
  if (data.url) return data.url;
  if (data.yaarId || data.freelancerId) return `/admin/yaars/${data.yaarId || data.freelancerId}`;
  if (data.offeringId || data.serviceId) return `/admin/services/${data.offeringId || data.serviceId}`;
  if (data.bookingId) return `/admin/bookings/${data.bookingId}`;
  if (data.clientId || data.userId || data.employerId) return `/admin/clients/${data.clientId || data.userId || data.employerId}`;
  if (data.withdrawalId) return `/admin/withdrawals/${data.withdrawalId}`;
  if (data.safetyId || data.reportId) return `/admin/safety/${data.safetyId || data.reportId}`;
  if (data.ticketId) return `/admin/support/${data.ticketId}`;

  const normalizedType = String(type || "").toLowerCase();
  if (normalizedType.includes("yaar") || normalizedType.includes("expert") || normalizedType.includes("freelancer")) return "/admin/yaars";
  if (normalizedType.includes("offering") || normalizedType.includes("service")) return "/admin/services";
  if (normalizedType.includes("booking") || normalizedType.includes("plan")) return "/admin/bookings";
  if (normalizedType.includes("withdrawal") || normalizedType.includes("payout")) return "/admin/withdrawals";
  if (normalizedType.includes("safety") || normalizedType.includes("report")) return "/admin/safety";
  if (normalizedType.includes("support") || normalizedType.includes("ticket")) return "/admin/support";
  if (normalizedType.includes("client") || normalizedType.includes("user")) return "/admin/clients";
  return "/admin/notifications";
};

export const resolveUserDeepLink = (type, userType, data = {}) => {
  if (data.deep_link) return data.deep_link;
  if (data.url) return data.url;
  const isYaar = normalizeUserType(userType) === PROVIDER_USER_TYPE;
  const t = String(type || "").toLowerCase();

  if (t.includes("request") || t.includes("incoming")) {
    return isYaar && data.bookingId ? `/yaar/requests/${data.bookingId}` : "/yaar/incoming-requests";
  }
  if (t.includes("booking") || t.includes("plan")) {
    if (t.includes("rate") || t.includes("review")) {
      return isYaar ? `/yaar/bookings/${data.bookingId || ""}` : `/client/rate/${data.bookingId || ""}`;
    }
    return isYaar
      ? `/yaar/bookings/${data.bookingId || ""}`
      : `/client/bookings/${data.bookingId || ""}`;
  }
  if (t.includes("chat") || t.includes("message")) {
    return data.conversationId ? `/chat/${data.conversationId}` : isYaar ? "/yaar/chat" : "/chat";
  }
  if (t.includes("earning") || t.includes("withdrawal") || t.includes("payout")) {
    return isYaar ? "/yaar/earnings" : "/client/bookings";
  }
  if (t.includes("approval") || t.includes("verify") || t.includes("verification")) {
    return isYaar ? "/yaar/approval-pending" : "/profile";
  }
  if (t.includes("safety") || t.includes("dispute") || t.includes("report")) {
    return isYaar ? "/yaar/safety" : "/safety";
  }
  if (t.includes("support")) {
    return isYaar ? `/yaar/support/${data.ticketId || ""}` : `/support/${data.ticketId || ""}`;
  }
  return isYaar ? "/yaar/dashboard" : "/home";
};

const emitAdminNotification = (payload) => {
  const io = getGlobalSocketIO();
  if (!io) return false;
  io.emit("adminNotification", payload);
  return true;
};

const emitUserNotification = (userId, payload) => {
  const io = getGlobalSocketIO();
  if (!io || !userId) return false;

  let emitted = false;
  for (const socket of io.sockets.sockets.values()) {
    if (String(socket.userId || "") === String(userId)) {
      socket.emit("userNotification", payload);
      // Backwards compatible events
      if (payload?.type === "freelancer_status_update" || payload?.data?.type === "freelancer_status_update" || payload?.type === "yaar_status_update") {
        socket.emit("freelancer_status_update", payload.data || payload);
        socket.emit("profile_status_update", payload.data || payload);
        socket.emit("status_update", payload.data || payload);
      }
      emitted = true;
    }
  }
  return emitted;
};

const getActorTokenConfig = (userType) => {
  const normalizedUserType = normalizeUserType(userType);

  if (normalizedUserType === PROVIDER_USER_TYPE) {
    return {
      normalizedUserType,
      table: "tbl_yaars",
      label: "Yaar",
    };
  }

  return {
    normalizedUserType: EMPLOYER_USER_TYPE,
    table: "tbl_clients",
    label: "Client",
  };
};

export const fetchAllFcmTokensForUser = async (userId, userType) => {
  const config = getActorTokenConfig(userType);
  const activeDeviceTokens = await deviceModel.getActiveTokens(userId, userType);

  // Also query legacy column as fallback
  const rows = await db.query(
    `SELECT fcm FROM ${config.table} WHERE _id = ? LIMIT 1`,
    [userId]
  );
  const legacyToken = String(rows?.[0]?.fcm || "").trim();

  const tokenSet = new Set(activeDeviceTokens);
  if (legacyToken && legacyToken.length >= 20) {
    tokenSet.add(legacyToken);
  }

  return {
    tokens: Array.from(tokenSet),
    ...config,
  };
};

const clearStaleFcmToken = async ({ userId, table, token }) => {
  await deviceModel.deactivateToken(token);
  await db.query(
    `UPDATE ${table} SET fcm = '' WHERE _id = ? AND fcm = ?`,
    [userId, token]
  );
};

export const deliverPushToUser = async (userId, userType, payload) => {
  try {
    const { tokens, table, label } = await fetchAllFcmTokensForUser(userId, userType);
    if (!tokens || tokens.length === 0) {
      return { delivered: false, reason: "missing_token" };
    }

    const sanitizedData = sanitizeNotificationData(payload.data || {});

    let result;
    if (tokens.length === 1) {
      const singleRes = await sendNotificationToUser(
        tokens[0],
        payload.title,
        payload.body,
        sanitizedData
      );
      result = {
        delivered: Boolean(singleRes?.success),
        invalidTokens: singleRes?.shouldRemove ? [tokens[0]] : [],
      };
    } else {
      const multiRes = await sendNotificationToMultipleUsers(
        tokens,
        payload.title,
        payload.body,
        sanitizedData
      );
      result = {
        delivered: (multiRes?.successCount || 0) > 0,
        invalidTokens: multiRes?.invalidTokens || [],
      };
    }

    if (result.invalidTokens && result.invalidTokens.length > 0) {
      for (const staleToken of result.invalidTokens) {
        await clearStaleFcmToken({ userId, table, token: staleToken });
      }
      console.log(`[FCM] Deactivated ${result.invalidTokens.length} stale token(s) for ${label} ${userId}`);
    }

    return {
      delivered: result.delivered,
      reason: result.delivered ? "sent" : "send_failed",
    };
  } catch (error) {
    console.error(`[FCM] Failed for ${userType} ID ${userId}:`, error.message);
    return { delivered: false, reason: "send_error" };
  }
};

export const AdminNotificationService = {
  sendToAdmins: async (type, payload) => {
    try {
      await ensureAdminNotificationTable();
      const title = String(payload?.title || "Admin alert").slice(0, 255);
      const message = String(payload?.message || payload?.body || "");
      const sanitizedData = sanitizeNotificationData(payload?.data || {});
      const data = {
        ...sanitizedData,
        url: resolveAdminUrl(type, sanitizedData),
      };

      const result = await db.query(
        `INSERT INTO tbl_admin_notifications
          (admin_id, type, title, message, data, is_read)
         VALUES (NULL, ?, ?, ?, ?, 0)`,
        [String(type || "general").slice(0, 80), title, message, JSON.stringify(data)]
      );

      const notification = {
        notification_id: result?.insertId,
        admin_id: null,
        type: String(type || "general").slice(0, 80),
        title,
        message,
        data,
        is_read: 0,
        created_at: new Date().toISOString(),
      };

      emitAdminNotification(notification);
      console.log(`[ADMIN NOTIFICATION] Saved type=${type}, title=${title}`);
      return true;
    } catch (error) {
      console.error(`[ADMIN NOTIFICATION] Failed type=${type}:`, error.message);
      return false;
    }
  },
};

export const UserNotificationService = {
  sendToUser: async (userId, userType, payload) => {
    try {
      const language = await getActorLanguage({ userId, userType });
      const rawData = payload?.data || {};
      const sanitizedData = sanitizeNotificationData(rawData);
      const notificationType = sanitizedData.type || payload?.type || "general";
      const placeholders = { ...sanitizedData, ...(payload?.placeholders || {}) };
      const title = payload?.titleKey
        ? t(payload.titleKey, language, placeholders)
        : t(payload?.title || "InstaYaar update", language, placeholders);
      const body = payload?.bodyKey
        ? t(payload.bodyKey, language, placeholders)
        : t(payload?.body || payload?.message || "", language, placeholders);

      const deepLink = resolveUserDeepLink(notificationType, userType, sanitizedData);
      const enrichedData = {
        ...sanitizedData,
        type: notificationType,
        language,
        deep_link: deepLink,
      };

      const notificationPayload = {
        type: notificationType,
        title,
        body,
        data: enrichedData,
        result: { type: notificationType, title, body, data: enrichedData },
      };

      const saved = await notificationModel.create({
        userId,
        userType,
        type: notificationType,
        title,
        body,
        data: enrichedData,
      });

      if (saved === false) {
        console.log(`[USER NOTIFICATION] Skipped duplicate for ${userType} ID ${userId}, type=${notificationType}`);
        return false;
      }

      emitUserNotification(userId, notificationPayload);
      await deliverPushToUser(userId, userType, {
        title,
        body,
        data: enrichedData,
      });

      console.log(`[USER NOTIFICATION] Saved for ${userType} ID ${userId}, type=${notificationType}`);
      return true;
    } catch (error) {
      console.error(`[USER NOTIFICATION] Failed for ${userType} ID ${userId}:`, error.message);
      return false;
    }
  },

  sendBroadcastNotification: async (targetType, payload) => {
    const target = String(targetType || "").toLowerCase();
    const rows = target.includes("expert") || target.includes("yaar")
      ? await db.query("SELECT _id FROM tbl_yaars WHERE (status IS NULL OR status NOT IN ('deleted', 'banned'))")
      : await db.query("SELECT _id FROM tbl_clients WHERE (status IS NULL OR status NOT IN ('deleted', 'banned'))");
    const userType = target.includes("expert") || target.includes("yaar") ? "Yaar" : "Employer";

    await Promise.all(rows.map((row) => UserNotificationService.sendToUser(row._id, userType, payload)));
    return true;
  },
};

