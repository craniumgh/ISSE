import crypto from "crypto";
import db from "../config/db.js";

const CHAT_TABLE = "tbl_chat_messages";
let schemaReadyPromise = null;

const generateId = () => {
  const timestampHex = Date.now().toString(16).padStart(12, "0").slice(-12);
  return `${timestampHex}${crypto.randomBytes(6).toString("hex")}`;
};

const addColumnIfMissing = async (existingColumns, columnName, definition) => {
  if (!existingColumns.has(columnName)) {
    await db.query(`ALTER TABLE ${CHAT_TABLE} ADD COLUMN ${definition}`);
    existingColumns.add(columnName);
  }
};

const addIndexIfMissing = async (existingIndexes, indexName, definition) => {
  if (!existingIndexes.has(indexName)) {
    await db.query(`ALTER TABLE ${CHAT_TABLE} ADD INDEX ${definition}`);
    existingIndexes.add(indexName);
  }
};

const normalizeSenderRole = (role) => (role === "freelancer" ? "expert" : role);

export const ensureChatSchema = async () => {
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS ${CHAT_TABLE} (
      _id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      chatParticipantId VARCHAR(80) NOT NULL,
      userId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
      freelancerId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
      senderId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      receiverId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      sender ENUM('user','expert') NOT NULL,
      message TEXT NOT NULL,
      messageType VARCHAR(30) DEFAULT 'text',
      status ENUM('sent','delivered','seen') DEFAULT 'sent',
      tempId VARCHAR(80) DEFAULT NULL,
      isRead BOOLEAN DEFAULT FALSE,
      isDeleted BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_chat_sender (senderId),
      INDEX idx_chat_receiver (receiverId),
      INDEX idx_chat_participant_created (chatParticipantId, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const columns = await db.query(`SHOW COLUMNS FROM ${CHAT_TABLE}`);
  const existingColumns = new Set((columns || []).map((column) => column.Field));

  await addColumnIfMissing(existingColumns, "chatParticipantId", "chatParticipantId VARCHAR(80) NOT NULL DEFAULT '' AFTER _id");
  await addColumnIfMissing(existingColumns, "userId", "userId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL AFTER chatParticipantId");
  await addColumnIfMissing(existingColumns, "freelancerId", "freelancerId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL AFTER userId");
  await addColumnIfMissing(existingColumns, "sender", "sender ENUM('user','expert') NOT NULL DEFAULT 'user' AFTER receiverId");
  await addColumnIfMissing(existingColumns, "messageType", "messageType VARCHAR(30) DEFAULT 'text' AFTER message");
  await addColumnIfMissing(existingColumns, "status", "status ENUM('sent','delivered','seen') DEFAULT 'sent' AFTER messageType");
  await addColumnIfMissing(existingColumns, "tempId", "tempId VARCHAR(80) DEFAULT NULL AFTER status");
  await addColumnIfMissing(existingColumns, "isDeleted", "isDeleted BOOLEAN DEFAULT FALSE AFTER isRead");
  await addColumnIfMissing(existingColumns, "isEdited", "isEdited BOOLEAN DEFAULT FALSE AFTER isDeleted");

  const createdAtColumn = (columns || []).find((column) => column.Field === "created_at");
  const updatedAtColumn = (columns || []).find((column) => column.Field === "updated_at");
  if (createdAtColumn && !String(createdAtColumn.Type || "").toLowerCase().includes("(3)")) {
    await db.query(`ALTER TABLE ${CHAT_TABLE} MODIFY COLUMN created_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3)`);
  }
  if (updatedAtColumn && !String(updatedAtColumn.Type || "").toLowerCase().includes("(3)")) {
    await db.query(`ALTER TABLE ${CHAT_TABLE} MODIFY COLUMN updated_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)`);
  }

  const senderColumn = (columns || []).find((column) => column.Field === "sender");
  const senderType = String(senderColumn?.Type || "").toLowerCase();
  if (!senderType.includes("admin")) {
    await db.query(`ALTER TABLE ${CHAT_TABLE} MODIFY COLUMN sender ENUM('user','expert','freelancer','admin') NOT NULL DEFAULT 'user'`);
  }

  const indexes = await db.query(`SHOW INDEX FROM ${CHAT_TABLE}`);
  const existingIndexes = new Set((indexes || []).map((index) => index.Key_name));
  await addIndexIfMissing(existingIndexes, "idx_chat_participant_created", "idx_chat_participant_created (chatParticipantId, created_at)");
  await addIndexIfMissing(existingIndexes, "idx_chat_user_created", "idx_chat_user_created (userId, created_at)");
  await addIndexIfMissing(existingIndexes, "idx_chat_freelancer_created", "idx_chat_freelancer_created (freelancerId, created_at)");
  })().catch((error) => {
    schemaReadyPromise = null;
    throw error;
  });

  return schemaReadyPromise;
};

export const getConversationId = (userId, freelancerId, bookingId = null) => {
  if (bookingId) {
    const cleanBId = String(bookingId).replace(/^chat_booking_|^booking_/, "");
    return `chat_booking_${cleanBId}`;
  }
  return `chat_${userId}_${freelancerId}`;
};

export const parseConversationId = (conversationId = "") => {
  const str = String(conversationId || "");
  if (str.startsWith("chat_booking_") || str.startsWith("booking_")) {
    const bookingId = str.replace(/^chat_booking_|^booking_/, "");
    return { userId: "", freelancerId: "", bookingId };
  }
  const matchWithBooking = str.match(/^chat_([^_]+)_([^_]+)_([^_]+)$/);
  if (matchWithBooking) {
    return { userId: matchWithBooking[1], freelancerId: matchWithBooking[2], bookingId: matchWithBooking[3] };
  }
  const match = str.match(/^chat_([^_]+)_([^_]+)$/);
  if (!match) {
    return { userId: "", freelancerId: "", bookingId: str };
  }
  return { userId: match[1], freelancerId: match[2], bookingId: "" };
};

const normalizeMessage = (row) => ({
  _id: row._id,
  chatParticipantId: row.chatParticipantId,
  userId: row.userId,
  freelancerId: row.freelancerId,
  sender: normalizeSenderRole(row.sender),
  senderId: row.senderId,
  receiverId: row.receiverId,
  message: row.message,
  messageType: row.messageType || "text",
  status: row.status || (row.isRead ? "seen" : "sent"),
  tempId: row.tempId || undefined,
  isDeleted: Boolean(row.isDeleted),
  read: Boolean(row.isRead),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const normalizeEmployer = (row) => {
  if (!row) return null;
  const fullName = [row.firstName, row.lastName].filter(Boolean).join(" ").trim();
  return {
    _id: row._id,
    userId: row.userId,
    firstName: row.firstName,
    lastName: row.lastName,
    city: row.city,
    state: row.state,
    status: row.status,
    profile: row.profile,
    fullName: row.fullName || fullName || "Client",
    name: row.name || fullName || "Client",
    profileImage: row.profile,
  };
};

const normalizeFreelancer = (row) => {
  if (!row) return null;
  const legalName = [row.firstName, row.lastName].filter(Boolean).join(" ").trim();
  const identityName = legalName || "Yaar";
  return {
    _id: row._id,
    freelancerId: row.freelancerId,
    firstName: row.firstName,
    lastName: row.lastName,
    profile: row.profile,
    status: row.status,
    displayName: row.displayName || "",
    fullName: row.fullName || identityName,
    name: row.name || identityName,
    profileImage: row.profile,
    isVerified: Boolean(row.isVerified),
    isOnline: Boolean(row.isOnline),
  };
};

const getProfiles = async (userId, freelancerId) => {
  const [users, experts] = await Promise.all([
    userId
      ? db.query("SELECT _id, firstName, lastName, email, phoneNumber, profile, city, state, status FROM tbl_clients WHERE _id = ?", [userId])
      : Promise.resolve([]),
    freelancerId
      ? db.query("SELECT _id, firstName, lastName, displayName, email, phoneNumber, profile, status, isVerified, isOnline FROM tbl_yaars WHERE _id = ?", [freelancerId])
      : Promise.resolve([]),
  ]);

  return {
    user: normalizeEmployer(users?.[0]),
    expert: normalizeFreelancer(experts?.[0]),
  };
};

const parseTransactionMeta = (description, fallbackOfferingTitle, createdAt, categoryName) => {
  let effectiveActivity = categoryName || "Explore";
  let effectiveDate = createdAt;
  let effectiveTime = "6:00 PM";
  let effectiveAddress = "Indore, Madhya Pradesh";
  let effectiveDuration = 1;
  let effectiveNotes = "";

  if (description && typeof description === "string") {
    const trimmed = description.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (
          parsed.activity &&
          parsed.activity.trim().length > 0 &&
          parsed.activity !== "Booked via InstaYaar Mobile App" &&
          !parsed.activity.toLowerCase().includes("okay") &&
          !parsed.activity.toLowerCase().includes("hhhh") &&
          !parsed.activity.toLowerCase().includes("marks") &&
          parsed.activity !== "Companionship" &&
          parsed.activity !== "Activity"
        ) {
          effectiveActivity = parsed.activity;
        }
        if (parsed.date) effectiveDate = parsed.date;
        if (parsed.time) effectiveTime = parsed.time;
        if (parsed.address) effectiveAddress = parsed.address;
        if (parsed.duration) effectiveDuration = Number(parsed.duration) || 1;
        if (parsed.notes) effectiveNotes = parsed.notes;
      } catch (_) {}
    } else if (trimmed.length > 0 && trimmed !== "Booked via InstaYaar Mobile App") {
      effectiveNotes = trimmed;
    }
  }

  if (!effectiveActivity || effectiveActivity === "Companionship" || effectiveActivity === "Activity") {
    effectiveActivity = categoryName || "Explore";
  }

  return {
    activity: effectiveActivity,
    date: effectiveDate,
    time: effectiveTime,
    address: effectiveAddress,
    duration: effectiveDuration,
    notes: effectiveNotes,
  };
};

const getLatestBooking = async (userId, freelancerId) => {
  if (!userId || !freelancerId) return null;
  try {
    const rows = await db.query(
      `SELECT t._id, t.bookingId, t.amount, t.status, t.bookingStatus, t.created_at, t.description,
              (SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = t.freelancerId LIMIT 1) AS categoryName
       FROM tbl_transactions t
       WHERE t.userId = ? AND t.freelancerId = ?
       ORDER BY t.created_at DESC LIMIT 1`,
      [userId, freelancerId]
    );
    if (!rows || rows.length === 0) return null;
    const r = rows[0];
    const meta = parseTransactionMeta(r.description, null, r.created_at, r.categoryName);
    return {
      _id: r._id,
      id: r._id,
      bookingId: r.bookingId || `BK-${r._id.slice(0, 8)}`,
      amount: Number(r.amount || 0),
      status: r.bookingStatus || r.status || 'pending',
      bookingStatus: r.bookingStatus || r.status || 'pending',
      activity: meta.activity,
      scheduledDate: meta.date,
      timeSlot: meta.time,
      location: meta.address,
      durationHours: meta.duration,
    };
  } catch (err) {
    return null;
  }
};

export const getConversationPayload = async (conversationId, viewerRole = "user") => {
  await ensureChatSchema();
  const parsed = parseConversationId(conversationId);
  let userId = parsed.userId;
  let freelancerId = parsed.freelancerId;
  let bookingId = parsed.bookingId;

  let specificBooking = null;
  if (bookingId) {
    try {
      const rows = await db.query(
        `SELECT t._id, t.bookingId, t.amount, t.status, t.bookingStatus, t.created_at, t.description, t.userId, t.freelancerId,
                (SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = t.freelancerId LIMIT 1) AS categoryName
         FROM tbl_transactions t
         WHERE t._id = ? OR t.bookingId = ?
         LIMIT 1`,
        [bookingId, bookingId]
      );
      if (rows && rows.length > 0) {
        const r = rows[0];
        if (!userId) userId = r.userId;
        if (!freelancerId) freelancerId = r.freelancerId;
        const meta = parseTransactionMeta(r.description, null, r.created_at, r.categoryName);
        specificBooking = {
          _id: r._id,
          id: r._id,
          bookingId: r.bookingId || `BK-${r._id.slice(0, 8)}`,
          amount: Number(r.amount || 0),
          status: r.bookingStatus || r.status || 'pending',
          bookingStatus: r.bookingStatus || r.status || 'pending',
          activity: meta.activity,
          scheduledDate: meta.date,
          timeSlot: meta.time,
          location: meta.address,
          durationHours: meta.duration,
        };
      }
    } catch (_) {}
  }

  const possibleConvIds = Array.from(new Set([
    conversationId,
    ...(parsed.bookingId ? [`chat_booking_${parsed.bookingId}`, `booking_${parsed.bookingId}`, parsed.bookingId] : []),
    ...(parsed.userId && parsed.freelancerId ? [getConversationId(parsed.userId, parsed.freelancerId), `chat_${parsed.userId}_${parsed.freelancerId}`, `${parsed.userId}_${parsed.freelancerId}`] : []),
  ]));
  const msgPlaceholders = possibleConvIds.map(() => "?").join(",");

  const [messages, profiles, latestBooking] = await Promise.all([
    db.query(`SELECT * FROM ${CHAT_TABLE} WHERE chatParticipantId IN (${msgPlaceholders}) ORDER BY created_at ASC, _id ASC`, possibleConvIds),
    getProfiles(userId, freelancerId),
    specificBooking ? Promise.resolve(specificBooking) : getLatestBooking(userId, freelancerId),
  ]);

  const activeBooking = specificBooking || latestBooking;
  const activity = activeBooking?.activity || "Explore";
  const partnerUser = viewerRole === "expert" ? profiles.user : profiles.expert;
  const partnerName = partnerUser?.fullName || partnerUser?.name || (viewerRole === "expert" ? "Client" : "Yaar");
  const partnerPhoto = partnerUser?.profileImage || partnerUser?.profile || "";

  return {
    _id: conversationId,
    conversation_id: conversationId,
    conv_id: conversationId,
    id: conversationId,
    mutual_match_id: conversationId,
    chatParticipant: conversationId,
    userId: profiles.user || userId,
    freelancerId: profiles.expert || freelancerId,
    user: profiles.user,
    expert: profiles.expert,
    freelancer: profiles.expert,
    partner_id: partnerUser?._id || (viewerRole === "expert" ? userId : freelancerId),
    partner_name: partnerName,
    partner_photo: partnerPhoto,
    activity: activity,
    transactionTitle: activity,
    is_verified: partnerUser?.isVerified ?? true,
    partner: {
      partner_id: partnerUser?._id || (viewerRole === "expert" ? userId : freelancerId),
      user_id: partnerUser?._id || (viewerRole === "expert" ? userId : freelancerId),
      id: partnerUser?._id || (viewerRole === "expert" ? userId : freelancerId),
      partner_name: partnerName,
      full_name: partnerName,
      name: partnerName,
      partner_photo: partnerPhoto,
      photo_url: partnerPhoto,
      profile_photo: partnerPhoto,
      activity: activity,
      is_verified: partnerUser?.isVerified ?? true,
    },
    other_user: {
      partner_id: partnerUser?._id || (viewerRole === "expert" ? userId : freelancerId),
      user_id: partnerUser?._id || (viewerRole === "expert" ? userId : freelancerId),
      id: partnerUser?._id || (viewerRole === "expert" ? userId : freelancerId),
      partner_name: partnerName,
      full_name: partnerName,
      name: partnerName,
      partner_photo: partnerPhoto,
      photo_url: partnerPhoto,
      profile_photo: partnerPhoto,
      activity: activity,
      is_verified: partnerUser?.isVerified ?? true,
    },
    booking_id: activeBooking?.bookingId || activeBooking?._id || "",
    bookingId: activeBooking?.bookingId || activeBooking?._id || "",
    booking: activeBooking ? {
      ...activeBooking,
      yaarName: profiles.expert?.fullName || "Yaar",
      yaarAvatar: profiles.expert?.profileImage || profiles.expert?.profile,
      yaarVerified: profiles.expert?.isVerified ?? true,
      clientName: profiles.user?.fullName || "Client",
      clientAvatar: profiles.user?.profileImage || profiles.user?.profile,
    } : null,
    viewerRole,
    messages: (messages || []).map(normalizeMessage),
    transactionStatus: activeBooking?.status || "active",
  };
};

export const listConversations = async (actorId, role = "user") => {
  await ensureChatSchema();
  const field = role === "expert" ? "freelancerId" : "userId";
  const normalizedRole = normalizeSenderRole(role);
  
  // 1. Fetch conversations from messages
  const messageRows = await db.query(
    `SELECT m.*, COALESCE(unread.unreadCount, 0) AS unreadCount
     FROM ${CHAT_TABLE} m
     LEFT JOIN (
       SELECT chatParticipantId, COUNT(*) AS unreadCount
       FROM ${CHAT_TABLE}
       WHERE ${field} = ? AND sender <> ? AND (isRead = FALSE OR isRead = 0 OR isRead IS NULL) AND isDeleted = FALSE
       GROUP BY chatParticipantId
     ) unread ON unread.chatParticipantId = m.chatParticipantId
     WHERE m.${field} = ?
       AND NOT EXISTS (
         SELECT 1
         FROM ${CHAT_TABLE} newer
         WHERE newer.chatParticipantId = m.chatParticipantId
           AND newer.${field} = m.${field}
           AND (
             newer.created_at > m.created_at
             OR (newer.created_at = m.created_at AND newer._id > m._id)
           )
       )
     ORDER BY m.created_at DESC, m._id DESC`,
    [actorId, normalizedRole, actorId]
  );

  // 2. Fetch conversations from bookings in tbl_transactions (each booking gets its own conversation)
  let bookingRows = [];
  try {
    bookingRows = await db.query(
      `SELECT t._id, t.bookingId, t.userId, t.freelancerId, t.amount, t.status, t.bookingStatus, t.created_at, t.description,
              (SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = t.freelancerId LIMIT 1) AS categoryName
       FROM tbl_transactions t
       WHERE t.${field} = ? AND t.userId IS NOT NULL AND t.userId != '' AND t.freelancerId IS NOT NULL AND t.freelancerId != ''
         AND LOWER(COALESCE(t.bookingStatus, t.status, '')) NOT IN ('cancelled', 'canceled', 'completed', 'refunded', 'rejected')
       ORDER BY t.created_at DESC LIMIT 50`,
      [actorId]
    );
  } catch (err) {
    bookingRows = [];
  }

  const convMap = new Map();

  for (const row of messageRows || []) {
    if (row.chatParticipantId && !convMap.has(row.chatParticipantId)) {
      convMap.set(row.chatParticipantId, {
        conversationId: row.chatParticipantId,
        lastMessage: row.isDeleted ? "Message deleted" : row.messageType === "file" ? "Attachment" : row.message,
        lastMessageAt: row.created_at,
        unreadCount: Number(row.unreadCount || 0),
      });
    }
  }

  for (const b of bookingRows || []) {
    const bookingConvId = getConversationId(b.userId, b.freelancerId, b._id);
    if (!convMap.has(bookingConvId)) {
      convMap.set(bookingConvId, {
        conversationId: bookingConvId,
        lastMessage: "Start a conversation",
        lastMessageAt: b.created_at,
        unreadCount: 0,
      });
    }
  }

  const convList = Array.from(convMap.values());

  const results = await Promise.all(
    convList.map(async (item) => {
      const payload = await getConversationPayload(item.conversationId, role);
      return {
        ...payload,
        last_message: item.lastMessage,
        lastMessage: item.lastMessage,
        last_message_at: item.lastMessageAt,
        lastMessageAt: item.lastMessageAt,
        last_message_time: item.lastMessageAt,
        unread_count: item.unreadCount,
        unreadCount: item.unreadCount,
      };
    })
  );

  // Filter out conversations that are linked to cancelled or completed bookings
  const activeResults = results.filter((c) => {
    const bStatus = (c.booking?.bookingStatus || c.booking?.status || c.transactionStatus || "").toLowerCase().trim();
    if (["cancelled", "canceled", "refunded", "completed", "rejected"].includes(bStatus)) {
      return false;
    }
    return true;
  });

  // Sort by lastMessageAt descending
  activeResults.sort((a, b) => {
    const tA = new Date(a.lastMessageAt || 0).getTime();
    const tB = new Date(b.lastMessageAt || 0).getTime();
    return tB - tA;
  });

  return activeResults;
};

export const saveMessage = async ({
  chatParticipantId,
  userId,
  freelancerId,
  sender,
  message,
  messageType = "text",
  tempId = null,
}) => {
  await ensureChatSchema();
  const normalizedSender = normalizeSenderRole(sender);

  if (!chatParticipantId || !userId || !freelancerId || !["user", "expert"].includes(normalizedSender)) {
    const error = new Error("Invalid chat participant payload");
    error.statusCode = 400;
    throw error;
  }

  const trimmedMessage = String(message || "").trim();
  if (!trimmedMessage) {
    const error = new Error("Message is required");
    error.statusCode = 400;
    throw error;
  }

  const expectedConversationId = getConversationId(userId, freelancerId);
  const isBookingScoped = String(chatParticipantId).startsWith("chat_booking_") || String(chatParticipantId).startsWith("booking_");
  const isDirectChat = chatParticipantId === expectedConversationId;
  const isMatchBooking = String(chatParticipantId).startsWith(`chat_${userId}_${freelancerId}`);

  if (!isBookingScoped && !isDirectChat && !isMatchBooking) {
    const parsed = parseConversationId(chatParticipantId);
    if (parsed.userId && parsed.freelancerId && (parsed.userId !== userId || parsed.freelancerId !== freelancerId)) {
      const error = new Error("Conversation id does not match participants");
      error.statusCode = 403;
      throw error;
    }
  }

  const senderId = normalizedSender === "user" ? userId : freelancerId;
  const receiverId = normalizedSender === "user" ? freelancerId : userId;
  const _id = generateId();

  await db.query(
    `INSERT INTO ${CHAT_TABLE}
      (_id, chatParticipantId, userId, freelancerId, senderId, receiverId, sender, message, messageType, status, tempId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'sent', ?)`,
    [_id, chatParticipantId, userId, freelancerId, senderId, receiverId, normalizedSender, trimmedMessage, messageType, tempId]
  );

  const [row] = await db.query(`SELECT * FROM ${CHAT_TABLE} WHERE _id = ?`, [_id]);
  return normalizeMessage(row);
};

export const markConversationSeen = async (chatParticipantId, readerRole) => {
  await ensureChatSchema();
  const normalizedReaderRole = normalizeSenderRole(readerRole);
  if (!chatParticipantId || !["user", "expert"].includes(normalizedReaderRole)) return;

  const convStr = String(chatParticipantId || "");
  const parsed = parseConversationId(convStr);
  const possibleIds = new Set([convStr]);

  if (parsed.userId && parsed.freelancerId) {
    possibleIds.add(getConversationId(parsed.userId, parsed.freelancerId));
    possibleIds.add(`chat_${parsed.userId}_${parsed.freelancerId}`);
    possibleIds.add(`${parsed.userId}_${parsed.freelancerId}`);
  }

  let bookingTx = null;
  if (parsed.bookingId) {
    possibleIds.add(`chat_booking_${parsed.bookingId}`);
    possibleIds.add(`booking_${parsed.bookingId}`);
    possibleIds.add(parsed.bookingId);
    try {
      const bRows = await db.query(
        "SELECT userId, freelancerId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
        [parsed.bookingId, parsed.bookingId]
      );
      if (bRows && bRows.length > 0) {
        bookingTx = bRows[0];
        if (bookingTx.userId && bookingTx.freelancerId) {
          possibleIds.add(getConversationId(bookingTx.userId, bookingTx.freelancerId));
          possibleIds.add(`chat_${bookingTx.userId}_${bookingTx.freelancerId}`);
          possibleIds.add(`${bookingTx.userId}_${bookingTx.freelancerId}`);
        }
      }
    } catch (_) {}
  }

  const effectiveUserId = parsed.userId || bookingTx?.userId;
  const effectiveFreelancerId = parsed.freelancerId || bookingTx?.freelancerId;

  const idList = Array.from(possibleIds);
  const placeholders = idList.map(() => "?").join(",");
  const params = [...idList];

  let whereClause = `chatParticipantId IN (${placeholders})`;
  if (effectiveUserId && effectiveFreelancerId) {
    whereClause = `(${whereClause} OR (userId = ? AND freelancerId = ?))`;
    params.push(effectiveUserId, effectiveFreelancerId);
  }

  params.push(normalizedReaderRole);

  await db.query(
    `UPDATE ${CHAT_TABLE}
     SET isRead = TRUE, status = 'seen'
     WHERE ${whereClause}
       AND sender <> ?
       AND isDeleted = FALSE`,
    params
  );
};

export const deleteMessage = async (messageId, sender) => {
  await ensureChatSchema();
  const normalizedSender = normalizeSenderRole(sender);
  if (!messageId || !["user", "expert"].includes(normalizedSender)) return false;

  const result = await db.query(
    `UPDATE ${CHAT_TABLE}
     SET isDeleted = TRUE, message = 'Message deleted'
     WHERE _id = ? AND sender = ?`,
    [messageId, normalizedSender]
  );

  return result?.affectedRows > 0;
};

export const assertParticipantAccess = (conversationId, actorId, role) => {
  const { userId, freelancerId } = parseConversationId(conversationId);
  const expectedActorId = role === "expert" ? freelancerId : userId;
  return Boolean(expectedActorId && actorId && String(expectedActorId) === String(actorId));
};
