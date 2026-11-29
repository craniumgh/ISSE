import db from "../config/db.js";

export default {
  create_broadcast: async (data) => {
    return { insertId: 1, ...data };
  },

  fetch_broadcasts: async (limit = 50, offset = 0) => {
    return [];
  },

  fetch_target_tokens: async (targetType) => {
    try {
      const queries = [];

      if (targetType === "all" || targetType === "employers") {
        queries.push(`
          SELECT DISTINCT fcm AS token
          FROM tbl_clients
          WHERE (status IS NULL OR status NOT IN ('deleted', 'banned')) AND fcm IS NOT NULL AND TRIM(fcm) != ''
        `);
      }

      if (targetType === "all" || targetType === "experts") {
        queries.push(`
          SELECT DISTINCT fcm AS token
          FROM tbl_yaars
          WHERE (status IS NULL OR status NOT IN ('deleted', 'banned')) AND fcm IS NOT NULL AND TRIM(fcm) != ''
        `);
      }

      if (queries.length === 0) return [];

      const rows = await db.query(queries.join(" UNION "));
      return [...new Set(rows.map((row) => row.token).filter(Boolean))];
    } catch (error) {
      throw error;
    }
  },

  fetch_target_users: async (targetType) => {
    try {
      const queries = [];

      if (targetType === "all" || targetType === "employers") {
        queries.push(`
          SELECT _id, 'Employer' AS userType
          FROM tbl_clients
          WHERE (status IS NULL OR status NOT IN ('deleted', 'banned'))
        `);
      }

      if (targetType === "all" || targetType === "experts") {
        queries.push(`
          SELECT _id, 'Yaar' AS userType
          FROM tbl_yaars
          WHERE (status IS NULL OR status NOT IN ('deleted', 'banned'))
        `);
      }

      if (queries.length === 0) return [];

      return await db.query(queries.join(" UNION ALL "));
    } catch (error) {
      throw error;
    }
  },

  unregister_token: async (token) => {
    try {
      await db.query("UPDATE tbl_clients SET fcm = '' WHERE fcm = ?", [token]);
      await db.query("UPDATE tbl_yaars SET fcm = '' WHERE fcm = ?", [token]);
    } catch (error) {
      throw error;
    }
  }
};
