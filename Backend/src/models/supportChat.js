import db from "../config/db.js";

const parseAttachments = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const toPublicUserType = (userType) => (userType === "expert" ? "expert" : "employer");

let moderationColumnsReady = false;

const ensureModerationColumns = async () => {
  if (moderationColumnsReady) return;

  const requiredColumns = [
    {
      name: "is_deleted",
      definition: "ADD COLUMN is_deleted TINYINT(1) NOT NULL DEFAULT 0 AFTER is_read",
    },
    {
      name: "edited_at",
      definition: "ADD COLUMN edited_at DATETIME NULL AFTER created_at",
    },
    {
      name: "deleted_at",
      definition: "ADD COLUMN deleted_at DATETIME NULL AFTER edited_at",
    },
  ];

  for (const column of requiredColumns) {
    const existing = await db.query(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'support_messages'
         AND COLUMN_NAME = ?`,
      [column.name]
    );

    if (!existing || existing.length === 0) {
      await db.query(`ALTER TABLE support_messages ${column.definition}`);
    }
  }

  moderationColumnsReady = true;
};

const model = {
  mapMessageRow(row) {
    const senderType = row.sender_role === "admin"
      ? "admin"
      : row.user_type === "expert"
        ? "expert"
        : "user";

    return {
      _id: String(row.id),
      id: row.id,
      chatId: String(row.conversation_id),
      convId: row.conversation_id,
      senderId: row.sender_id || "",
      senderRole: row.sender_role,
      senderType,
      content: row.message,
      message: row.message,
      attachments: parseAttachments(row.attachments),
      isAi: false,
      senderName: row.sender_name || (row.sender_role === "admin" ? "Admin Support" : undefined),
      status: row.status || (row.is_read ? "seen" : "delivered"),
      timestamp: row.created_at,
      createdAt: row.created_at,
      editedAt: row.edited_at || null,
      deletedAt: row.deleted_at || null,
      isDeleted: !!row.is_deleted,
      isRead: !!row.is_read
    };
  },

  mapConversationRow(row, messages = []) {
    return {
      _id: String(row.conversation_id || row.id),
      conversation_id: row.conversation_id || row.id,
      user_id: row.user_id,
      userType: toPublicUserType(row.user_type),
      status: row.status,
      createdAt: row.created_at,
      created_at: row.created_at,
      updatedAt: row.updated_at,
      updated_at: row.updated_at,
      unread_count: row.unread_count || 0,
      unreadCount: Number(row.unread_count || 0),
      lastActivityAt: row.last_activity_at || row.last_message_at || row.updated_at,
      last_activity_at: row.last_activity_at || row.last_message_at || row.updated_at,
      lastMessageAt: row.last_message_at || row.last_activity_at || row.updated_at,
      last_message_at: row.last_message_at || row.last_activity_at || row.updated_at,
      lastSenderRole: row.last_sender_role || null,
      last_sender_role: row.last_sender_role || null,
      userId: {
        _id: row.user_id,
        firstName: row.first_name || "",
        lastName: row.last_name || "",
        email: row.email || "",
        phoneNumber: row.phone_number || "",
        profile: row.user_avatar || "",
        profileImage: row.user_avatar || ""
      },
      user_name: row.user_name,
      user_avatar: row.user_avatar,
      messages
    };
  },

  async getOrCreateConversation(userId, userType = "employer") {
    await db.query(
      `INSERT INTO support_conversations (user_id, user_type, status)
       VALUES (?, ?, 'open')
       ON DUPLICATE KEY UPDATE
         status = IF(status IN ('resolved', 'closed'), 'open', status),
         updated_at = NOW()`,
      [userId, userType]
    );

    const [conversation] = await db.query(
      `SELECT
          sc.*,
          sc.id AS conversation_id,
          COALESCE(e.firstName, f.firstName, '') AS first_name,
          COALESCE(e.lastName, f.lastName, '') AS last_name,
          COALESCE(e.email, f.email, '') AS email,
          COALESCE(e.phoneNumber, f.phoneNumber, '') AS phone_number,
          COALESCE(NULLIF(TRIM(CONCAT(COALESCE(e.firstName, f.firstName, ''), ' ', COALESCE(e.lastName, f.lastName, ''))), ''), 'InstaYaar User') AS user_name,
          COALESCE(e.profile, f.profile, '') AS user_avatar,
          (SELECT COUNT(*) FROM support_messages WHERE conversation_id = sc.id AND sender_role = 'admin' AND is_read = 0) AS unread_count
       FROM support_conversations sc
       LEFT JOIN tbl_clients e ON e._id = sc.user_id AND sc.user_type = 'employer'
       LEFT JOIN tbl_yaars f ON f._id = sc.user_id AND sc.user_type = 'expert'
       WHERE sc.user_id = ? AND sc.user_type = ?`,
      [userId, userType]
    );

    return conversation;
  },

  async getConversationById(conversationId) {
    const [conversation] = await db.query(
      `SELECT
          sc.*,
          sc.id AS conversation_id,
          COALESCE(e.firstName, f.firstName, '') AS first_name,
          COALESCE(e.lastName, f.lastName, '') AS last_name,
          COALESCE(e.email, f.email, '') AS email,
          COALESCE(e.phoneNumber, f.phoneNumber, '') AS phone_number,
          COALESCE(NULLIF(TRIM(CONCAT(COALESCE(e.firstName, f.firstName, ''), ' ', COALESCE(e.lastName, f.lastName, ''))), ''), 'InstaYaar User') AS user_name,
          COALESCE(e.profile, f.profile, '') AS user_avatar
       FROM support_conversations sc
       LEFT JOIN tbl_clients e ON e._id = sc.user_id AND sc.user_type = 'employer'
       LEFT JOIN tbl_yaars f ON f._id = sc.user_id AND sc.user_type = 'expert'
       WHERE sc.id = ?`,
      [conversationId]
    );

    return conversation;
  },

  async saveMessage(conversationId, senderRole, message, options = {}) {
    await ensureModerationColumns();
    const result = await db.query(
      `INSERT INTO support_messages
        (conversation_id, sender_role, sender_id, sender_name, message, attachments, status, is_read)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        conversationId,
        senderRole,
        options.senderId || null,
        options.senderName || null,
        message,
        options.attachments ? JSON.stringify(options.attachments) : null,
        options.status || (senderRole === "admin" ? "delivered" : "sent"),
        options.isRead ? 1 : 0
      ]
    );

    await db.query(
      `UPDATE support_conversations
       SET status = IF(status IN ('open', 'pending'), 'active', status), updated_at = NOW()
       WHERE id = ?`,
      [conversationId]
    );

    return result;
  },

  async getMessages(conversationId, beforeId = null, limit = 30) {
    await ensureModerationColumns();
    const rows = beforeId
      ? await db.query(
          `SELECT sm.*, sc.user_type
           FROM support_messages sm
           JOIN support_conversations sc ON sc.id = sm.conversation_id
           WHERE sm.conversation_id = ? AND sm.id < ?
           ORDER BY sm.id DESC
           LIMIT ?`,
          [conversationId, beforeId, limit]
        )
      : await db.query(
          `SELECT sm.*, sc.user_type
           FROM support_messages sm
           JOIN support_conversations sc ON sc.id = sm.conversation_id
           WHERE sm.conversation_id = ?
           ORDER BY sm.id DESC
           LIMIT ?`,
          [conversationId, limit]
        );

    return rows.map((row) => this.mapMessageRow(row)).reverse();
  },

  async markRead(conversationId, readerRole) {
    const senderRole = readerRole === "admin" ? "user" : "admin";
    return await db.query(
      `UPDATE support_messages
       SET is_read = 1, status = 'seen'
       WHERE conversation_id = ? AND sender_role = ? AND is_read = 0`,
      [conversationId, senderRole]
    );
  },

  async getUnreadCount(conversationId, readerRole) {
    await ensureModerationColumns();
    const senderRole = readerRole === "admin" ? "user" : "admin";
    if (readerRole === "admin") {
      const [row] = await db.query(
        `SELECT COUNT(*) AS count
         FROM support_messages sm
         WHERE sm.conversation_id = ?
           AND sm.sender_role = 'user'
           AND sm.is_read = 0
           AND COALESCE(sm.is_deleted, 0) = 0
           AND sm.created_at > COALESCE((
             SELECT MAX(admin_msg.created_at)
             FROM support_messages admin_msg
             WHERE admin_msg.conversation_id = sm.conversation_id
               AND admin_msg.sender_role = 'admin'
               AND COALESCE(admin_msg.is_deleted, 0) = 0
           ), '1970-01-01')`,
        [conversationId]
      );
      return row?.count || 0;
    }

    const [row] = await db.query(
      `SELECT COUNT(*) AS count
       FROM support_messages
       WHERE conversation_id = ?
         AND sender_role = ?
         AND is_read = 0
         AND COALESCE(is_deleted, 0) = 0`,
      [conversationId, senderRole]
    );
    return row?.count || 0;
  },

  async getAllConversations(status = null) {
    await ensureModerationColumns();
    const params = [];
    // Only return conversations where the user has sent at least one message,
    // or where an admin has manually initiated/sent a message (non-null sender_id).
    let where = `WHERE EXISTS (
      SELECT 1 FROM support_messages
      WHERE conversation_id = sc.id
        AND (sender_role = 'user' OR (sender_role = 'admin' AND sender_id IS NOT NULL))
    )`;
    if (status && status !== "all") {
      where += " AND sc.status = ?";
      params.push(status);
    }

    const rows = await db.query(
      `SELECT
          sc.id AS conversation_id,
          sc.user_id,
          sc.user_type,
          sc.status,
          sc.created_at,
          sc.updated_at,
          COALESCE(e.firstName, f.firstName, '') AS first_name,
          COALESCE(e.lastName, f.lastName, '') AS last_name,
          COALESCE(e.email, f.email, '') AS email,
          COALESCE(e.phoneNumber, f.phoneNumber, '') AS phone_number,
          COALESCE(NULLIF(TRIM(CONCAT(COALESCE(e.firstName, f.firstName, ''), ' ', COALESCE(e.lastName, f.lastName, ''))), ''), 'InstaYaar User') AS user_name,
          COALESCE(e.profile, f.profile, '') AS user_avatar,
          last_msg.id AS last_message_id,
          last_msg.message AS last_message,
          last_msg.sender_role AS last_sender_role,
          last_msg.sender_id AS last_sender_id,
          last_msg.sender_name AS last_sender_name,
          last_msg.attachments AS last_attachments,
          last_msg.status AS last_status,
          COALESCE(last_msg.created_at, sc.updated_at) AS last_message_at,
          GREATEST(sc.updated_at, COALESCE(last_msg.created_at, sc.created_at)) AS last_activity_at,
          COALESCE(unread.unread_count, 0) AS unread_count
       FROM support_conversations sc
       LEFT JOIN tbl_clients e ON e._id = sc.user_id AND sc.user_type = 'employer'
       LEFT JOIN tbl_yaars f ON f._id = sc.user_id AND sc.user_type = 'expert'
       LEFT JOIN support_messages last_msg ON last_msg.id = (
         SELECT id FROM support_messages
         WHERE conversation_id = sc.id
         ORDER BY id DESC
         LIMIT 1
       )
       LEFT JOIN (
         SELECT sm.conversation_id, COUNT(*) AS unread_count
         FROM support_messages sm
         LEFT JOIN (
           SELECT conversation_id, MAX(created_at) AS last_admin_message_at
           FROM support_messages
           WHERE sender_role = 'admin' AND COALESCE(is_deleted, 0) = 0
           GROUP BY conversation_id
         ) admin_seen ON admin_seen.conversation_id = sm.conversation_id
         WHERE sm.sender_role = 'user'
           AND sm.is_read = 0
           AND COALESCE(sm.is_deleted, 0) = 0
           AND sm.created_at > COALESCE(admin_seen.last_admin_message_at, '1970-01-01')
         GROUP BY sm.conversation_id
       ) unread ON unread.conversation_id = sc.id
       ${where}
       ORDER BY last_activity_at DESC, sc.id DESC`,
      params
    );

    return rows.map((row) => {
      const messages = row.last_message_id
        ? [this.mapMessageRow({
            id: row.last_message_id,
            conversation_id: row.conversation_id,
            sender_role: row.last_sender_role,
            sender_id: row.last_sender_id,
            sender_name: row.last_sender_name,
            message: row.last_message,
            attachments: row.last_attachments,
            created_at: row.last_message_at,
            user_type: row.user_type,
            status: row.last_status,
            is_read: row.unread_count === 0
          })]
        : [];
      return this.mapConversationRow(row, messages);
    });
  },

  async updateConversationStatus(conversationId, status) {
    return await db.query(
      `UPDATE support_conversations SET status = ?, updated_at = NOW() WHERE id = ?`,
      [status, conversationId]
    );
  },

  async closeConversation(conversationId) {
    return await this.updateConversationStatus(conversationId, "closed");
  },

  async getLastMessageByRole(conversationId, senderRole) {
    const [row] = await db.query(
      `SELECT * FROM support_messages
       WHERE conversation_id = ? AND sender_role = ?
       ORDER BY id DESC LIMIT 1`,
      [conversationId, senderRole]
    );
    return row;
  },

  async getMessageById(messageId) {
    await ensureModerationColumns();
    const [row] = await db.query(`SELECT * FROM support_messages WHERE id = ?`, [messageId]);
    return row;
  },

  async editMessage(messageId, message) {
    await ensureModerationColumns();
    await db.query(
      `UPDATE support_messages
       SET message = ?, edited_at = NOW(), is_deleted = 0, deleted_at = NULL
       WHERE id = ? AND sender_role = 'admin'`,
      [message, messageId]
    );
    return await this.getMessageById(messageId);
  },

  async deleteMessage(messageId) {
    await ensureModerationColumns();
    await db.query(
      `UPDATE support_messages
       SET message = 'This message was deleted', attachments = NULL, is_deleted = 1, deleted_at = NOW()
       WHERE id = ? AND sender_role = 'admin'`,
      [messageId]
    );
    return await this.getMessageById(messageId);
  }
};

export default model;
