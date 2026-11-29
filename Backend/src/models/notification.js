import db from "../config/db.js";
import { EMPLOYER_USER_TYPE, PROVIDER_USER_TYPE, normalizeUserType } from "../utils/providerTerminology.js";

let tableReady = false;

const safeJsonStringify = (value) => {
  if (!value || typeof value !== "object") return "{}";
  return JSON.stringify(value);
};

const safeJsonParse = (value) => {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
};

const ensureNotificationUserTypeEnum = async () => {
  const columns = await db.query("SHOW COLUMNS FROM tbl_user_notifications LIKE 'user_type'");
  const currentType = String(columns?.[0]?.Type || "").toLowerCase();
  if (
    currentType.includes("'employer'") &&
    currentType.includes("'yaar'") &&
    !currentType.includes("'expert'") &&
    !currentType.includes("'freelancer'") &&
    !currentType.includes("'user'")
  ) {
    return;
  }

  await db.query(`
    ALTER TABLE tbl_user_notifications
    MODIFY COLUMN user_type VARCHAR(24) NOT NULL
  `);
  await db.query(`
    UPDATE tbl_user_notifications
    SET user_type = CASE
      WHEN LOWER(user_type) IN ('yaar', 'expert', 'freelancer') THEN 'Yaar'
      ELSE 'Employer'
    END
  `);
  await db.query(`
    ALTER TABLE tbl_user_notifications
    MODIFY COLUMN user_type ENUM('${EMPLOYER_USER_TYPE}', '${PROVIDER_USER_TYPE}') NOT NULL
  `);
};

export const ensureNotificationTable = async () => {
  if (tableReady) return;

  await db.query(`
    CREATE TABLE IF NOT EXISTS tbl_user_notifications (
      notification_id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      user_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      user_type ENUM('${EMPLOYER_USER_TYPE}', '${PROVIDER_USER_TYPE}') NOT NULL,
      notification_type VARCHAR(80) NOT NULL DEFAULT 'general',
      title VARCHAR(160) NOT NULL,
      body TEXT NOT NULL,
      data JSON NULL,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      read_at DATETIME NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_user_read_created (user_id, user_type, is_read, created_at),
      INDEX idx_user_created (user_id, user_type, created_at),
      INDEX idx_type_created (notification_type, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await ensureNotificationUserTypeEnum();

  await db.query(`
    CREATE TABLE IF NOT EXISTS tbl_user_devices (
      device_id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      user_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      user_type ENUM('${EMPLOYER_USER_TYPE}', '${PROVIDER_USER_TYPE}') NOT NULL,
      fcm_token VARCHAR(255) NOT NULL,
      platform ENUM('android', 'ios', 'web') NOT NULL DEFAULT 'android',
      app_version VARCHAR(32) NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_user_token (user_id, user_type, fcm_token),
      INDEX idx_user_active (user_id, user_type, is_active),
      INDEX idx_token (fcm_token)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  tableReady = true;
};

const mapNotification = (row) => ({
  notificationId: row.notification_id,
  userId: row.user_id,
  userType: row.user_type,
  type: row.notification_type,
  title: row.title,
  body: row.body,
  data: safeJsonParse(row.data),
  isRead: Boolean(row.is_read),
  readAt: row.read_at,
  createdAt: row.created_at,
});

export const deviceModel = {
  async register({ userId, userType, token, platform = "android", appVersion = "" }) {
    await ensureNotificationTable();
    if (!token || typeof token !== "string" || token.trim().length < 20) return false;
    const cleanToken = token.trim();
    const normalizedUserType = normalizeUserType(userType);
    const validPlatform = ["android", "ios", "web"].includes(String(platform).toLowerCase())
      ? String(platform).toLowerCase()
      : "android";

    await db.query(
      `INSERT INTO tbl_user_devices (user_id, user_type, fcm_token, platform, app_version, is_active)
       VALUES (?, ?, ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE is_active = TRUE, app_version = VALUES(app_version), platform = VALUES(platform), updated_at = NOW()`,
      [userId, normalizedUserType, cleanToken, validPlatform, String(appVersion || "").slice(0, 32)]
    );
    return true;
  },

  async unregister({ userId, token }) {
    await ensureNotificationTable();
    if (token) {
      await db.query(
        `UPDATE tbl_user_devices SET is_active = FALSE WHERE fcm_token = ?`,
        [String(token).trim()]
      );
    } else if (userId) {
      await db.query(
        `UPDATE tbl_user_devices SET is_active = FALSE WHERE user_id = ?`,
        [userId]
      );
    }
  },

  async getActiveTokens(userId, userType) {
    await ensureNotificationTable();
    const normalizedUserType = normalizeUserType(userType);
    const rows = await db.query(
      `SELECT fcm_token FROM tbl_user_devices
       WHERE user_id = ? AND user_type = ? AND is_active = TRUE`,
      [userId, normalizedUserType]
    );
    return rows.map((r) => r.fcm_token).filter(Boolean);
  },

  async deactivateToken(token) {
    await ensureNotificationTable();
    if (!token) return;
    await db.query(
      `UPDATE tbl_user_devices SET is_active = FALSE WHERE fcm_token = ?`,
      [String(token).trim()]
    );
  },
};

export const notificationModel = {
  async create({ userId, userType, type = "general", title, body, data = {} }) {
    await ensureNotificationTable();
    const normalizedType = String(type || "general").slice(0, 80);
    const normalizedUserType = normalizeUserType(userType);
    const dedupKey = data?.deduplicationKey || data?.dedupKey || null;
    const dedupeEntityId = data?.bookingId || data?.jobId || data?.serviceId || data?.withdrawalId || data?.ticketId || null;

    if (dedupKey) {
      const duplicateRows = await db.query(
        `SELECT notification_id
         FROM tbl_user_notifications
         WHERE user_id = ?
           AND user_type = ?
           AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.deduplicationKey')) = ?
           AND created_at >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)
         LIMIT 1`,
        [userId, normalizedUserType, String(dedupKey)]
      );
      if (duplicateRows.length > 0) {
        return false;
      }
    } else if (dedupeEntityId) {
      const duplicateRows = await db.query(
        `SELECT notification_id
         FROM tbl_user_notifications
         WHERE user_id = ?
           AND user_type = ?
           AND notification_type = ?
           AND (
             JSON_UNQUOTE(JSON_EXTRACT(data, '$.bookingId')) <=> ?
             OR JSON_UNQUOTE(JSON_EXTRACT(data, '$.jobId')) <=> ?
             OR JSON_UNQUOTE(JSON_EXTRACT(data, '$.serviceId')) <=> ?
             OR JSON_UNQUOTE(JSON_EXTRACT(data, '$.withdrawalId')) <=> ?
             OR JSON_UNQUOTE(JSON_EXTRACT(data, '$.ticketId')) <=> ?
           )
           AND created_at >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)
         LIMIT 1`,
        [
          userId,
          normalizedUserType,
          normalizedType,
          data?.bookingId ? String(data.bookingId) : null,
          data?.jobId ? String(data.jobId) : null,
          data?.serviceId ? String(data.serviceId) : null,
          data?.withdrawalId ? String(data.withdrawalId) : null,
          data?.ticketId ? String(data.ticketId) : null,
        ]
      );

      if (duplicateRows.length > 0) {
        return false;
      }
    }

    await db.query(
      `INSERT INTO tbl_user_notifications
        (user_id, user_type, notification_type, title, body, data)
       VALUES (?, ?, ?, ?, ?, CAST(? AS JSON))`,
      [
        userId,
        normalizedUserType,
        normalizedType,
        String(title || "Notification").slice(0, 160),
        String(body || ""),
        safeJsonStringify(data),
      ]
    );
    return true;
  },

  async list({ userId, userType, limit = 30, offset = 0 }) {
    await ensureNotificationTable();

    const rows = await db.query(
      `SELECT *
       FROM tbl_user_notifications
       WHERE user_id = ? AND user_type = ?
       ORDER BY created_at DESC, notification_id DESC
       LIMIT ? OFFSET ?`,
      [userId, normalizeUserType(userType), limit, offset]
    );

    return rows.map(mapNotification);
  },

  async unreadCount({ userId, userType }) {
    await ensureNotificationTable();

    const rows = await db.query(
      `SELECT COUNT(*) AS count
       FROM tbl_user_notifications
       WHERE user_id = ? AND user_type = ? AND is_read = FALSE`,
      [userId, normalizeUserType(userType)]
    );

    return Number(rows[0]?.count || 0);
  },

  async markRead({ userId, userType, notificationId }) {
    await ensureNotificationTable();

    await db.query(
      `UPDATE tbl_user_notifications
       SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
       WHERE notification_id = ? AND user_id = ? AND user_type = ?`,
      [notificationId, userId, normalizeUserType(userType)]
    );
  },

  async markAllRead({ userId, userType }) {
    await ensureNotificationTable();

    await db.query(
      `UPDATE tbl_user_notifications
       SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
       WHERE user_id = ? AND user_type = ? AND is_read = FALSE`,
      [userId, normalizeUserType(userType)]
    );
  },
};

