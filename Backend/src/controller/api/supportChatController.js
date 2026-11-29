import supportChatModel from "../../models/supportChat.js";
import { handleError, handleSuccess } from "../../utils/responseHandler.js";
import { uploadToBunny } from "../../utils/bunnyUploader.js";
import { emitSupportAutoReply, maybeCreateSupportAutoReply } from "../../utils/supportAutoReply.js";
import { UserNotificationService } from "../../utils/notificationService.js";

const normalizeActor = (req) => {
  if (req.admin) {
    return {
      id: String(req.admin.admin_id || req.admin.id),
      type: "admin",
      name: req.admin.full_name || req.admin.email || "Admin Support"
    };
  }

  if (req.freelancer || req.userType === "Yaar" || req.userType === "expert") {
    const expert = req.freelancer || {};
    return {
      id: String(req.userId || expert._id || expert.id),
      type: "expert",
      dbType: "expert",
      name: `${expert.firstName || ""} ${expert.lastName || ""}`.trim() || expert.phoneNumber || "Yaar"
    };
  }

  const user = req.user || {};
  return {
    id: String(req.userId || user._id || user.id),
    type: "user",
    dbType: "employer",
    name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.phoneNumber || "Client"
  };
};

const emitLegacySupportEvents = (req, chatId, message = null, status = null) => {
  const io = req.app?.get("io");
  if (!io) return;

  if (message) {
    io.emit(`support-chat-${chatId}`, message);
    io.emit("admin-support-notification", { chatId: String(chatId) });
  }

  if (status) {
    io.emit(`support-chat-status-${chatId}`, { status });
    io.emit("admin-support-notification", { chatId: String(chatId) });
  }
};

const getConversationPayload = async (conversationId) => {
  const conversation = await supportChatModel.getConversationById(Number(conversationId));
  if (!conversation) return null;
  const messages = await supportChatModel.getMessages(Number(conversationId), null, 100);
  return supportChatModel.mapConversationRow(conversation, messages);
};

const maybeSendAutoReplyForUser = async (req, conversationId) => {
  const autoMessage = await maybeCreateSupportAutoReply(conversationId);
  if (!autoMessage) return null;

  const supportNs = req.app?.get("io")?.of?.("/support");
  await emitSupportAutoReply(supportNs, conversationId, autoMessage);
  return autoMessage;
};

/**
 * USER — Get or create their support conversation.
 * Also returns the last 30 messages for initial load.
 * GET /api/support/conversation
 */
export const getOrCreateConversation = async (req, res) => {
  try {
    const actor = normalizeActor(req);
    const conv = await supportChatModel.getOrCreateConversation(actor.id, actor.dbType || "employer");
    const messages = await supportChatModel.getMessages(conv.id, null, 50);
    const unread = await supportChatModel.getUnreadCount(conv.id, "user");

    if (conv && conv.user_avatar && !conv.user_avatar.startsWith('http')) {
      conv.user_avatar = `${process.env.APP_URL}/${conv.user_avatar}`;
    }
    const latestConversation = await supportChatModel.getConversationById(conv.id);
    const conversationPayload = supportChatModel.mapConversationRow(latestConversation || conv, messages);

    return handleSuccess(res, 200, "Conversation fetched", {
      conversation: conversationPayload,
      result: conversationPayload,
      messages,
      unread,
    });
  } catch (error) {
    console.error("❌ getOrCreateConversation error:", error);
    return handleError(res, 500, error.message);
  }
};

/**
 * USER + ADMIN — Get paginated messages (cursor-based via before_id).
 * GET /api/support/messages?convId=&before=
 */
export const getMessages = async (req, res) => {
  try {
    const convId = req.query.convId || req.query.conv_id;
    const before = req.query.before || req.query.beforeId || req.query.before_id;
    let resolvedConvId = convId;

    if (!resolvedConvId && (req.user || req.freelancer || req.userId)) {
      const actor = normalizeActor(req);
      const conv = await supportChatModel.getOrCreateConversation(actor.id, actor.dbType || "employer");
      resolvedConvId = conv.id;
    }

    if (!resolvedConvId) return handleError(res, 400, "convId is required");

    // Security: users can only fetch their own conversation
    if (req.user || req.freelancer || req.userId) {
      const actor = normalizeActor(req);
      const conv = await supportChatModel.getConversationById(Number(resolvedConvId));
      if (!conv || String(conv.user_id) !== String(actor.id)) {
        return handleError(res, 403, "Access denied to this conversation");
      }
      await supportChatModel.markRead(Number(resolvedConvId), "user");
    }
    // Admins have unrestricted access (req.admin set by authenticateAdmin)

    const messages = await supportChatModel.getMessages(
      Number(resolvedConvId),
      before ? Number(before) : null,
      50
    );

    return handleSuccess(res, 200, "Messages fetched", {
      messages,
      hasMore: messages.length === 50,
    });
  } catch (error) {
    console.error("❌ getMessages error:", error);
    return handleError(res, 500, error.message);
  }
};

/**
 * ADMIN — Get all support conversations for the list panel.
 * GET /admin/support/conversations
 */
export const getAllConversations = async (req, res) => {
  try {
    const { status } = req.query;
    const conversations = await supportChatModel.getAllConversations(status);
    const APP_URL = process.env.APP_URL;

    const enriched = conversations.map(c => ({
      ...c,
      user_avatar: (c.user_avatar && !c.user_avatar.startsWith('http'))
        ? `${APP_URL}/${c.user_avatar}`
        : c.user_avatar
    }));

    return handleSuccess(res, 200, "Conversations fetched", { conversations: enriched, result: enriched });
  } catch (error) {
    console.error("❌ getAllConversations error:", error);
    return handleError(res, 500, error.message);
  }
};

/**
 * ADMIN — Get single conversation messages (for opening a conv from admin panel).
 * GET /admin/support/conversations/:convId/messages
 */
export const getConversationMessages = async (req, res) => {
  try {
    const { convId } = req.params;
    const { before } = req.query;

    if (!before) {
      await supportChatModel.markRead(Number(convId), "admin");
    }

    const messages = await supportChatModel.getMessages(
      Number(convId),
      before ? Number(before) : null,
      30
    );
    const unread = await supportChatModel.getUnreadCount(Number(convId), "admin");

    return handleSuccess(res, 200, "Messages fetched", {
      messages,
      result: messages,
      unread,
      hasMore: messages.length === 30,
    });
  } catch (error) {
    console.error("❌ getConversationMessages error:", error);
    return handleError(res, 500, error.message);
  }
};

/**
 * ADMIN — Close a conversation.
 * POST /admin/support/conversations/:convId/close
 */
export const closeConversation = async (req, res) => {
  try {
    const { convId } = req.params;
    await supportChatModel.updateConversationStatus(Number(convId), "closed");

    // Emit status update via socket
    const io = req.app.get("io");
    if (io) {
      const room = `support_conv_${convId}`;
      const conv = await supportChatModel.getConversationById(Number(convId));
      const payload = { convId: Number(convId), status: 'closed' };

      io.of("/support").to(room).emit("support:status_update", payload);
      if (conv) {
        io.of("/support").to(`user_${conv.user_id}`).emit("support:status_update", payload);
      }
    }

    return handleSuccess(res, 200, "Conversation closed");
  } catch (error) {
    console.error("❌ closeConversation error:", error);
    return handleError(res, 500, error.message);
  }
};

/**
 * ADMIN — Start or get a conversation for a specific user.
 * POST /admin/support/conversations/user/:userId
 */
export const createConversationForUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const conv = await supportChatModel.getOrCreateConversation(userId, "employer");

    if (conv && conv.user_avatar && !conv.user_avatar.startsWith('http')) {
      conv.user_avatar = `${process.env.APP_URL}/${conv.user_avatar}`;
    }

    const io = req.app?.get("io");
    if (io) {
      io.of("/support").to(`user_${userId}`).emit("support:new_chat", { conversation: conv });
    }

    const payload = await getConversationPayload(conv.id);
    return handleSuccess(res, 201, "Conversation created/fetched", { conversation: payload, result: payload });
  } catch (error) {
    console.error("❌ createConversationForUser error:", error);
    return handleError(res, 500, error.message);
  }
};

/**
 * USER — Close their own conversation.
 * POST /api/support/close
 */
export const closeUserConversation = async (req, res) => {
  try {
    const actor = normalizeActor(req);
    const conv = await supportChatModel.getOrCreateConversation(actor.id, actor.dbType || "employer");
    await supportChatModel.closeConversation(conv.id);

    // Emit status update via socket
    const io = req.app.get("io");
    if (io) {
      const room = `support_conv_${conv.id}`;
      const payload = { convId: conv.id, status: 'closed' };
      io.of("/support").to(room).emit("support:status_update", payload);
    }

    return handleSuccess(res, 200, "Conversation closed");
  } catch (error) {
    console.error("❌ closeUserConversation error:", error);
    return handleError(res, 500, error.message);
  }
};

/**
 * USER — Reopen their own conversation.
 * POST /api/support/reopen
 */
export const reopenConversation = async (req, res) => {
  try {
    const actor = normalizeActor(req);
    const conv = await supportChatModel.getOrCreateConversation(actor.id, actor.dbType || "employer");

    // Emit status update via socket
    const io = req.app.get("io");
    if (io) {
      const room = `support_conv_${conv.id}`;
      const payload = { convId: conv.id, status: 'open' };
      io.of("/support").to(room).emit("support:status_update", payload);
    }

    return handleSuccess(res, 200, "Conversation reopened", { conversation: conv });
  } catch (error) {
    console.error(" reopenConversation error:", error);
    return handleError(res, 500, error.message);
  }
};

/**
 * ADMIN - Delete a message.
 * DELETE /api/support/admin/messages/:messageId
 */
export const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;

    // First get the message to verify it exists and get conversation_id
    const message = await supportChatModel.getMessageById(Number(messageId));
    if (!message) {
      return handleError(res, 404, "Message not found");
    }

    if (message.sender_role !== "admin") {
      return handleError(res, 403, "Only admin messages can be deleted from the admin panel");
    }

    const updatedMessageRow = await supportChatModel.deleteMessage(Number(messageId));
    const updatedMessage = supportChatModel.mapMessageRow({
      ...updatedMessageRow,
      user_type: (await supportChatModel.getConversationById(message.conversation_id))?.user_type
    });

    // Emit message deletion via socket
    const io = req.app.get("io");
    if (io) {
      const room = `support_conv_${message.conversation_id}`;
      const payload = { messageId: Number(messageId), convId: message.conversation_id, message: updatedMessage };

      io.emit(`support-chat-message-updated-${message.conversation_id}`, updatedMessage);
      io.emit("admin-support-notification", { chatId: String(message.conversation_id) });
      io.of("/support").to(room).emit("support:message_deleted", payload);
      io.of("/support").to(room).emit("support:message_updated", updatedMessage);

      // Also emit to the specific user
      const conv = await supportChatModel.getConversationById(message.conversation_id);
      if (conv) {
        io.of("/support").to(`user_${conv.user_id}`).emit("support:message_deleted", payload);
        io.of("/support").to(`user_${conv.user_id}`).emit("support:message_updated", updatedMessage);
      }
    }

    return handleSuccess(res, 200, "Message deleted successfully", { message: updatedMessage });
  } catch (error) {
    console.error(" deleteMessage error:", error);
    return handleError(res, 500, error.message);
  }
};

export const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const content = String(req.body.content || req.body.message || "").trim();

    if (!content) {
      return handleError(res, 400, "Message content is required");
    }

    if (content.length > 4000) {
      return handleError(res, 400, "Message content is too long");
    }

    const message = await supportChatModel.getMessageById(Number(messageId));
    if (!message) {
      return handleError(res, 404, "Message not found");
    }

    if (message.sender_role !== "admin") {
      return handleError(res, 403, "Only admin messages can be edited from the admin panel");
    }

    const updatedMessageRow = await supportChatModel.editMessage(Number(messageId), content);
    const conversation = await supportChatModel.getConversationById(message.conversation_id);
    const updatedMessage = supportChatModel.mapMessageRow({
      ...updatedMessageRow,
      user_type: conversation?.user_type
    });

    const io = req.app.get("io");
    if (io) {
      const room = `support_conv_${message.conversation_id}`;
      io.emit(`support-chat-message-updated-${message.conversation_id}`, updatedMessage);
      io.emit("admin-support-notification", { chatId: String(message.conversation_id) });
      io.of("/support").to(room).emit("support:message_updated", updatedMessage);
      if (conversation) {
        io.of("/support").to(`user_${conversation.user_id}`).emit("support:message_updated", updatedMessage);
      }
    }

    return handleSuccess(res, 200, "Message updated successfully", { message: updatedMessage });
  } catch (error) {
    console.error(" editMessage error:", error);
    return handleError(res, 500, error.message);
  }
};

export const sendAdminMessage = async (req, res) => {
  try {
    const { convId } = req.params;
    const content = req.body.content || req.body.message;
    const attachments = Array.isArray(req.body.attachments) ? req.body.attachments.map((item) => {
      if (typeof item !== "string") return item;
      try {
        return JSON.parse(item);
      } catch {
        return { url: item, type: "other", name: "Attachment" };
      }
    }) : [];

    if (!content && attachments.length === 0) {
      return handleError(res, 400, "Message content or attachment is required");
    }

    const conversation = await supportChatModel.getConversationById(Number(convId));
    if (!conversation) return handleError(res, 404, "Conversation not found");

    const actor = normalizeActor(req);
    const result = await supportChatModel.saveMessage(Number(convId), "admin", content || "Sent an attachment", {
      senderId: actor.id,
      senderName: actor.name,
      attachments,
      status: "delivered",
      isRead: false
    });

    const messages = await supportChatModel.getMessages(Number(convId), null, 100);
    const payload = supportChatModel.mapConversationRow(
      await supportChatModel.getConversationById(Number(convId)),
      messages
    );
    const message = messages.find((item) => item.id === result.insertId) || messages[messages.length - 1];
    emitLegacySupportEvents(req, convId, message);

    const supportNs = req.app?.get("io")?.of?.("/support");
    if (supportNs && message) {
      supportNs.to(`support_conv_${convId}`).emit("support:message", message);
      supportNs.to(`user_${conversation.user_id}`).emit("support:message", message);
      supportNs.emit("support:conv_update", {
        convId: Number(convId),
        last_message: message.content,
        last_message_at: message.createdAt,
        status: payload.status
      });
    }

    // Trigger Push Notification to User/Yaar so they know Admin replied
    try {
      const targetUserType = conversation.user_type === "expert" ? "Yaar" : "Employer";
      const previewText = content
        ? (content.length > 100 ? `${content.substring(0, 97)}...` : content)
        : (attachments.length > 0 ? "Sent an attachment" : "You have a new message from InstaYaar Support");

      await UserNotificationService.sendToUser(conversation.user_id, targetUserType, {
        type: "support_chat",
        title: "InstaYaar Support",
        body: previewText,
        data: {
          type: "support_chat",
          notification_type: "support_chat",
          convId: String(convId),
          conversationId: String(convId),
          ticketId: String(convId),
          screen: "/support-chat",
          deep_link: "/support-chat",
          message: previewText,
          senderName: "InstaYaar Support"
        }
      });
    } catch (notifErr) {
      console.error("[Support Push] Error sending push notification:", notifErr.message);
    }

    return handleSuccess(res, 201, "Message sent", { conversation: payload, result: payload, messages });
  } catch (error) {
    console.error("sendAdminMessage error:", error);
    return handleError(res, 500, error.message);
  }
};

export const updateConversationStatus = async (req, res) => {
  try {
    const { convId } = req.params;
    const { status } = req.body;
    const allowed = ["open", "pending", "active", "resolved", "closed"];

    if (!allowed.includes(status)) {
      return handleError(res, 400, "Invalid support status");
    }

    await supportChatModel.updateConversationStatus(Number(convId), status);
    const payload = await getConversationPayload(Number(convId));
    emitLegacySupportEvents(req, convId, null, status);

    const supportNs = req.app?.get("io")?.of?.("/support");
    if (supportNs) {
      supportNs.to(`support_conv_${convId}`).emit("support:status_update", { convId: Number(convId), status });
      if (payload?.user_id) {
        supportNs.to(`user_${payload.user_id}`).emit("support:status_update", { convId: Number(convId), status });
      }
    }

    return handleSuccess(res, 200, "Conversation status updated", { conversation: payload, result: payload });
  } catch (error) {
    console.error("updateConversationStatus error:", error);
    return handleError(res, 500, error.message);
  }
};

export const createConversationForActor = async (req, res) => {
  try {
    const { userType, userId } = req.params;
    const initialMessage = req.body.initialMessage || "Hello, I am an administrator. How can I assist you today?";
    const dbType = userType === "expert" ? "expert" : "employer";
    const conv = await supportChatModel.getOrCreateConversation(userId, dbType);

    if (initialMessage) {
      const existingMessages = await supportChatModel.getMessages(conv.id, null, 1);
      if (existingMessages.length === 0) {
        const actor = normalizeActor(req);
        await supportChatModel.saveMessage(conv.id, "admin", initialMessage, {
          senderId: actor.id,
          senderName: actor.name,
          status: "delivered"
        });
      }
    }

    const payload = await getConversationPayload(conv.id);
    emitLegacySupportEvents(req, conv.id, payload.messages[payload.messages.length - 1]);

    // Send Push Notification to User/Yaar
    try {
      const targetUserType = userType === "expert" ? "Yaar" : "Employer";
      const previewText = initialMessage
        ? (initialMessage.length > 100 ? `${initialMessage.substring(0, 97)}...` : initialMessage)
        : "Admin started a support chat with you";

      await UserNotificationService.sendToUser(userId, targetUserType, {
        type: "support_chat",
        title: "InstaYaar Support",
        body: previewText,
        data: {
          type: "support_chat",
          notification_type: "support_chat",
          convId: String(conv.id),
          conversationId: String(conv.id),
          ticketId: String(conv.id),
          screen: "/support-chat",
          deep_link: "/support-chat",
          message: previewText,
          senderName: "InstaYaar Support"
        }
      });
    } catch (notifErr) {
      console.error("[Support Push] Error sending initial push:", notifErr.message);
    }

    return handleSuccess(res, 201, "Conversation created/fetched", { conversation: payload, result: payload });
  } catch (error) {
    console.error("createConversationForActor error:", error);
    return handleError(res, 500, error.message);
  }
};

export const uploadSupportAttachment = async (req, res) => {
  try {
    if (!req.file) return handleError(res, 400, "Attachment file is required");
    const { url } = await uploadToBunny(req.file.path, req.file.originalname, "support_attachments");
    const mime = req.file.mimetype || "";
    const type = mime.startsWith("image/")
      ? "image"
      : mime.startsWith("video/")
        ? "video"
        : mime === "application/pdf"
          ? "pdf"
          : "other";

    return handleSuccess(res, 200, "Attachment uploaded", {
      url,
      type,
      name: req.file.originalname
    });
  } catch (error) {
    console.error("uploadSupportAttachment error:", error);
    return handleError(res, 500, error.message);
  }
};

export const startMySupportChat = async (req, res) => {
  try {
    const actor = normalizeActor(req);
    const conv = await supportChatModel.getOrCreateConversation(actor.id, actor.dbType || "employer");
    const messages = await supportChatModel.getMessages(conv.id, null, 100);
    const latestConversation = await supportChatModel.getConversationById(conv.id);
    const payload = supportChatModel.mapConversationRow(latestConversation || conv, messages);
    return handleSuccess(res, 200, "Conversation fetched", payload);
  } catch (error) {
    console.error("startMySupportChat error:", error);
    return handleError(res, 500, error.message);
  }
};

export const getMySupportChats = async (req, res) => {
  try {
    const actor = normalizeActor(req);
    const conv = await supportChatModel.getOrCreateConversation(actor.id, actor.dbType || "employer");
    const payload = await getConversationPayload(conv.id);
    return handleSuccess(res, 200, "Support chats fetched", [payload]);
  } catch (error) {
    console.error("getMySupportChats error:", error);
    return handleError(res, 500, error.message);
  }
};

export const getMySupportChatById = async (req, res) => {
  try {
    const actor = normalizeActor(req);
    const conv = await supportChatModel.getConversationById(Number(req.params.id));
    if (!conv || String(conv.user_id) !== String(actor.id)) {
      return handleError(res, 403, "Access denied to this conversation");
    }

    await supportChatModel.markRead(conv.id, actor.type === "admin" ? "admin" : "user");
    const payload = await getConversationPayload(conv.id);
    return handleSuccess(res, 200, "Support chat fetched", payload);
  } catch (error) {
    console.error("getMySupportChatById error:", error);
    return handleError(res, 500, error.message);
  }
};

export const sendUserMessage = async (req, res) => {
  try {
    const actor = normalizeActor(req);
    const chatId = req.body.chatId;
    const content = req.body.content || req.body.message;
    const attachments = Array.isArray(req.body.attachments) ? req.body.attachments : [];
    const conv = chatId
      ? await supportChatModel.getConversationById(Number(chatId))
      : await supportChatModel.getOrCreateConversation(actor.id, actor.dbType || "employer");

    if (!conv || String(conv.user_id) !== String(actor.id)) {
      return handleError(res, 403, "Access denied to this conversation");
    }

    const result = await supportChatModel.saveMessage(conv.id, "user", content || "Sent an attachment", {
      senderId: actor.id,
      senderName: actor.name,
      attachments,
      status: "delivered"
    });
    const messages = await supportChatModel.getMessages(conv.id, null, 100);
    const payload = supportChatModel.mapConversationRow(await supportChatModel.getConversationById(conv.id), messages);
    const message = messages.find((item) => item.id === result.insertId) || messages[messages.length - 1];

    emitLegacySupportEvents(req, conv.id, message);
    await maybeSendAutoReplyForUser(req, conv.id);

    const updatedPayload = await getConversationPayload(conv.id);
    return handleSuccess(res, 201, "Message sent", updatedPayload || payload);
  } catch (error) {
    console.error("sendUserMessage error:", error);
    return handleError(res, 500, error.message);
  }
};
