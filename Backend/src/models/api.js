import db from "../config/db.js";

export default {

  fetch_user_by_id: async (user_id) => {
    try {
      return await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [user_id]);
    } catch (error) {
      throw error;
    }
  },

  fetch_user_by_id_all: async (user_id) => {
    try {
      return await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [user_id]);
    } catch (error) {
      throw error;
    }
  },

  fetch_user_by_email: async (email) => {
    try {
      return await db.query("SELECT * FROM tbl_clients WHERE email = ?", [email]);
    } catch (error) {
      throw error;
    }
  },

  fetch_deleted_user_by_email: async (email) => {
    try {
      return await db.query("SELECT * FROM tbl_clients WHERE email = ? AND status = 'inactive'", [email]);
    } catch (error) {
      throw error;
    }
  },

  fetch_user_by_mobile: async (mobile_number) => {
    try {
      const rows = await db.query("SELECT * FROM tbl_clients WHERE phoneNumber = ?", [mobile_number]);
      if (rows && rows.length > 0) return rows;

      const last10 = mobile_number.replace(/\D/g, '').slice(-10);
      if (last10.length === 10) {
        return await db.query("SELECT * FROM tbl_clients WHERE phoneNumber LIKE ?", [`%${last10}`]);
      }

      return [];
    } catch (error) {
      throw error;
    }
  },

  fetch_deleted_user_by_mobile: async (mobile_number) => {
    try {
      const rows = await db.query("SELECT * FROM tbl_clients WHERE phoneNumber = ? AND status = 'inactive'", [mobile_number]);
      if (rows && rows.length > 0) return rows;

      const last10 = mobile_number.replace(/\D/g, '').slice(-10);
      if (last10.length === 10) {
        return await db.query("SELECT * FROM tbl_clients WHERE phoneNumber LIKE ? AND status = 'inactive'", [`%${last10}`]);
      }

      return [];
    } catch (error) {
      throw error;
    }
  },

  create_user: async (data) => {
    try {
      return await db.query("INSERT INTO tbl_clients SET ?", [data]);
    } catch (error) {
      throw error;
    }
  },

  update_user: async (user_id, data) => {
    try {
      return await db.query("UPDATE tbl_clients SET ? WHERE _id = ?", [data, user_id]);
    } catch (error) {
      throw error;
    }
  },

  update_account_status: async (user_id, status) => {
    try {
      return await db.query("UPDATE tbl_clients SET status = ? WHERE _id = ?", [status, user_id]);
    } catch (error) {
      throw error;
    }
  },

  fetch_all_users: async (filters = {}) => {
    try {
      const values = [];
      let query = "SELECT * FROM tbl_clients WHERE 1=1";
      
      if (filters.status) {
        query += " AND status = ?";
        values.push(filters.status);
      }
      if (filters.search) {
        query += " AND (firstName LIKE ? OR lastName LIKE ? OR email LIKE ? OR phoneNumber LIKE ? OR city LIKE ?)";
        const term = `%${filters.search}%`;
        values.push(term, term, term, term, term);
      }
      query += " ORDER BY created_at DESC";
      return await db.query(query, values);
    } catch (error) {
      throw error;
    }
  },

  fetch_deleted_users: async () => {
    try {
      return await db.query("SELECT * FROM tbl_clients WHERE status = 'inactive' ORDER BY updated_at DESC");
    } catch (error) {
      throw error;
    }
  },

  fetch_user_filter_counts: async () => {
    try {
      const [counts] = await db.query(`
        SELECT
          COUNT(*) AS all_users,
          SUM(LOWER(TRIM(COALESCE(status, ''))) NOT IN ('suspended', 'blocked', 'deleted', 'inactive')) AS active,
          0 AS pending,
          SUM(status = 'inactive') AS rejected,
          SUM(status = 'suspended') AS suspended
        FROM tbl_clients
      `);
      return counts[0] || counts;
    } catch (error) {
      throw error;
    }
  },

  fetch_onboarding_funnel_stats: async () => {
    try {
      const [stats] = await db.query(`
        SELECT
          COUNT(*) as total_users,
          SUM(firstName IS NOT NULL) as profile_completed,
          SUM(isEmailVerified = 1) as email_verified,
          SUM(isAgreementAccepted = 1) as agreement_accepted,
          SUM(status = 'active') as fully_approved
        FROM tbl_clients
      `);
      return stats[0] || stats;
    } catch (error) {
      throw error;
    }
  },

  log_user_activity: async (user_id, activity_type, activity_details = null) => {
    try {
      const crypto = await import('crypto');
      const _id = crypto.randomBytes(12).toString("hex");
      return await db.query(
        "INSERT INTO tbl_audit_logs (_id, action, details, performedBy) VALUES (?, ?, ?, ?)",
        [_id, activity_type, activity_details ? JSON.stringify(activity_details) : null, `user:${user_id}`]
      );
    } catch (error) {
      console.error("Error logging user activity:", error);
    }
  },

  update_user_socket_id: async (userId, socketId) => {
    return true;
  },

  unregister_device_token: async (token) => {
    try {
      return await db.query("UPDATE tbl_clients SET fcm = '' WHERE fcm = ?", [token]);
    } catch (error) {
      throw error;
    }
  },

  // Legacy stubs to prevent runtime errors in external files
  update_user_password: async () => true,
  update_temp_password_token: async () => true,
  lock_user_account: async () => true,
  update_failed_login: async () => true,
  update_otp: async () => true,
  verify_otp: async () => [],
  clear_otp: async () => true,
  increment_otp_attempts: async () => true,
  update_biometric_settings: async () => true,
  update_user_language: async () => true
};
