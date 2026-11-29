import db from "../config/db.js";
import { isPrimaryAdminEmail } from "../utils/protectedAdmin.js";

export default {

  fetch_admin_by_id: async (admin_id) => {
    try {
      return await db.query("SELECT * FROM tbl_admin WHERE admin_id = ?", [admin_id]);
    } catch (error) {
      throw error;
    }
  },

  fetch_admin_by_email: async (email) => {
    try {
      return await db.query("SELECT * FROM tbl_admin WHERE email = ?", [email]);
    } catch (error) {
      throw error;
    }
  },

  create_admin: async (data) => {
    try {
      return await db.query("INSERT INTO tbl_admin SET ?", [data]);
    } catch (error) {
      throw error;
    }
  },

  update_admin_login: async (admin_id) => {
    try {
      return await db.query(
        "UPDATE tbl_admin SET last_login = NOW() WHERE admin_id = ?",
        [admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  update_admin_token_hash: async (admin_id, token_hash) => {
    try {
      return await db.query(
        "UPDATE tbl_admin SET current_token_hash = ? WHERE admin_id = ?",
        [token_hash, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  update_admin_password: async (admin_id, password_hash) => {
    try {
      return await db.query(
        "UPDATE tbl_admin SET password_hash = ? WHERE admin_id = ?",
        [password_hash, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  update_admin_profile: async (admin_id, full_name) => {
    try {
      return await db.query(
        "UPDATE tbl_admin SET full_name = ? WHERE admin_id = ?",
        [full_name, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  update_admin_status: async (admin_id, is_active) => {
    try {
      return await db.query(
        "UPDATE tbl_admin SET is_active = ? WHERE admin_id = ?",
        [is_active, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  fetch_all_admins: async () => {
    try {
      return await db.query(
        "SELECT admin_id, full_name, email, role, permissions, is_active, last_login, created_at FROM tbl_admin ORDER BY created_at DESC"
      );
    } catch (error) {
      throw error;
    }
  },

  count_admins: async () => {
    try {
      const rows = await db.query("SELECT COUNT(*) AS total FROM tbl_admin");
      return Number(rows?.[0]?.total || 0);
    } catch (error) {
      throw error;
    }
  },

  delete_admin: async (admin_id) => {
    try {
      const [admin] = await db.query("SELECT email FROM tbl_admin WHERE admin_id = ?", [admin_id]);
      if (admin && isPrimaryAdminEmail(admin.email)) {
        throw new Error("Primary admin account cannot be deleted");
      }

      return await db.query("DELETE FROM tbl_admin WHERE admin_id = ?", [admin_id]);
    } catch (error) {
      throw error;
    }
  },

  // Password Reset Methods
  create_password_reset_token: async (admin_id, reset_token, expiry_hours) => {
    try {
      return await db.query(
        "INSERT INTO tbl_admin_password_reset_tokens (admin_id, reset_token, token_expiry) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))",
        [admin_id, reset_token, expiry_hours]
      );
    } catch (error) {
      throw error;
    }
  },

  fetch_password_reset_token: async (reset_token) => {
    try {
      return await db.query(
        "SELECT * FROM tbl_admin_password_reset_tokens WHERE reset_token = ? AND token_expiry > NOW() AND is_used = 0",
        [reset_token]
      );
    } catch (error) {
      throw error;
    }
  },

  mark_token_used: async (token_id) => {
    try {
      return await db.query(
        "UPDATE tbl_admin_password_reset_tokens SET is_used = 1, used_at = NOW() WHERE token_id = ?",
        [token_id]
      );
    } catch (error) {
      throw error;
    }
  },

  // Admin table reset password token methods
  update_admin_reset_password_token: async (admin_id, reset_token, expiry) => {
    try {
      return await db.query(
        "UPDATE tbl_admin SET reset_password_token = ?, reset_password_token_expiry = ? WHERE admin_id = ?",
        [reset_token, expiry, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  fetch_admin_by_reset_password_token: async (token) => {
    try {
      return await db.query(
        "SELECT * FROM tbl_admin WHERE reset_password_token = ?",
        [token]
      );
    } catch (error) {
      throw error;
    }
  },



  // Admin Notification Methods
  create_notification: async (data) => {
    try {
      return await db.query("INSERT INTO tbl_admin_notifications SET ?", [data]);
    } catch (error) {
      throw error;
    }
  },

  fetch_notifications: async (admin_id, { limit = 50, offset = 0, status = "all", type = "all", dateFrom = "", dateTo = "", search = "" } = {}) => {
    try {
      const whereParts = ["(admin_id = ? OR admin_id IS NULL)"];
      const params = [admin_id];

      if (status === "unread") {
        whereParts.push("is_read = 0");
      } else if (status === "read") {
        whereParts.push("is_read = 1");
      }

      if (type && type !== "all") {
        const typeLower = type.toLowerCase();
        if (typeLower === "application" || typeLower === "applications") {
          whereParts.push("type IN ('application', 'applications')");
        } else if (typeLower === "partnership" || typeLower === "partnerships") {
          whereParts.push("type IN ('partnership', 'partnerships')");
        } else if (typeLower === "contact" || typeLower === "contacts" || typeLower === "inquiry") {
          whereParts.push("type IN ('contact', 'contacts', 'inquiry')");
        } else if (typeLower === "newsletter" || typeLower === "newsletters" || typeLower === "subscriber") {
          whereParts.push("type IN ('newsletter', 'newsletters', 'subscriber')");
        } else {
          whereParts.push("type = ?");
          params.push(type);
        }
      }

      if (dateFrom) {
        whereParts.push("DATE(created_at) >= ?");
        params.push(dateFrom);
      }

      if (dateTo) {
        whereParts.push("DATE(created_at) <= ?");
        params.push(dateTo);
      }

      if (search) {
        whereParts.push("(title LIKE ? OR message LIKE ?)");
        params.push(`%${search}%`, `%${search}%`);
      }

      const whereSql = `WHERE ${whereParts.join(" AND ")}`;

      // Query matching count
      const countRes = await db.query(`SELECT COUNT(*) as count FROM tbl_admin_notifications ${whereSql}`, params);
      const totalMatching = countRes[0]?.count || 0;

      // Query notifications list
      const notifications = await db.query(
        `SELECT * FROM tbl_admin_notifications 
         ${whereSql} 
         ORDER BY created_at DESC 
         LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), parseInt(offset)]
      );

      // Global summary stats
      const baseScopeSql = "WHERE (admin_id = ? OR admin_id IS NULL)";
      const totalAll = (await db.query(`SELECT COUNT(*) as count FROM tbl_admin_notifications ${baseScopeSql}`, [admin_id]))[0]?.count || 0;
      const unreadCount = (await db.query(`SELECT COUNT(*) as count FROM tbl_admin_notifications ${baseScopeSql} AND is_read = 0`, [admin_id]))[0]?.count || 0;
      const readCount = (await db.query(`SELECT COUNT(*) as count FROM tbl_admin_notifications ${baseScopeSql} AND is_read = 1`, [admin_id]))[0]?.count || 0;
      const todayCount = (await db.query(`SELECT COUNT(*) as count FROM tbl_admin_notifications ${baseScopeSql} AND DATE(created_at) = CURDATE()`, [admin_id]))[0]?.count || 0;
      const thisWeekCount = (await db.query(`SELECT COUNT(*) as count FROM tbl_admin_notifications ${baseScopeSql} AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)`, [admin_id]))[0]?.count || 0;

      return {
        notifications,
        total: totalMatching,
        stats: {
          total: totalAll,
          unread: unreadCount,
          read: readCount,
          today: todayCount,
          thisWeek: thisWeekCount,
        }
      };
    } catch (error) {
      throw error;
    }
  },

  mark_notification_as_read: async (notification_id, admin_id) => {
    try {
      return await db.query(
        "UPDATE tbl_admin_notifications SET is_read = 1, read_at = NOW() WHERE notification_id = ? AND (admin_id = ? OR admin_id IS NULL)",
        [notification_id, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  mark_all_notifications_as_read: async (admin_id) => {
    try {
      return await db.query(
        "UPDATE tbl_admin_notifications SET is_read = 1, read_at = NOW() WHERE (admin_id = ? OR admin_id IS NULL) AND is_read = 0",
        [admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  bulk_mark_as_read: async (notification_ids = [], admin_id) => {
    try {
      if (!Array.isArray(notification_ids) || notification_ids.length === 0) return;
      const placeholders = notification_ids.map(() => "?").join(",");
      return await db.query(
        `UPDATE tbl_admin_notifications SET is_read = 1, read_at = NOW() WHERE notification_id IN (${placeholders}) AND (admin_id = ? OR admin_id IS NULL)`,
        [...notification_ids, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  delete_notification: async (notification_id, admin_id) => {
    try {
      return await db.query(
        "DELETE FROM tbl_admin_notifications WHERE notification_id = ? AND (admin_id = ? OR admin_id IS NULL)",
        [notification_id, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  bulk_delete_notifications: async (notification_ids = [], admin_id) => {
    try {
      if (!Array.isArray(notification_ids) || notification_ids.length === 0) return;
      const placeholders = notification_ids.map(() => "?").join(",");
      return await db.query(
        `DELETE FROM tbl_admin_notifications WHERE notification_id IN (${placeholders}) AND (admin_id = ? OR admin_id IS NULL)`,
        [...notification_ids, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  get_unread_notification_count: async (admin_id) => {
    try {
      const result = await db.query(
        "SELECT COUNT(*) as count FROM tbl_admin_notifications WHERE (admin_id = ? OR admin_id IS NULL) AND is_read = 0",
        [admin_id]
      );
      return result[0]?.count || 0;
    } catch (error) {
      throw error;
    }
  },

  update_admin_permissions: async (admin_id, role, permissions) => {
    try {
      return await db.query(
        "UPDATE tbl_admin SET role = ?, permissions = ? WHERE admin_id = ?",
        [role, permissions ? JSON.stringify(permissions) : null, admin_id]
      );
    } catch (error) {
      throw error;
    }
  },

  fetch_admin_details: async (admin_id) => {
    try {
      const [admin] = await db.query(
        "SELECT admin_id, full_name, email, role, permissions, is_active, last_login, created_at FROM tbl_admin WHERE admin_id = ?",
        [admin_id]
      );
      return admin;
    } catch (error) {
      throw error;
    }
  },

  update_admin_details: async (admin_id, fields) => {
    try {
      // fields: { full_name?, email?, password_hash? }
      const setClauses = Object.keys(fields).map(k => `${k} = ?`).join(', ');
      const values = [...Object.values(fields), admin_id];
      return await db.query(
        `UPDATE tbl_admin SET ${setClauses} WHERE admin_id = ?`,
        values
      );
    } catch (error) {
      throw error;
    }
  }

};
