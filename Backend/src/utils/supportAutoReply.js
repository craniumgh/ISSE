import db from "../config/db.js";
import supportChatModel from "../models/supportChat.js";

const DEFAULT_COOLDOWN_MINUTES = 30;
const AUTO_REPLY_SENDER_NAME = "InstaYaar Support";
const DEFAULT_AUTO_REPLY_TEXT =
  "Hi, welcome to InstaYaar Support. We have received your message. Please wait, our support team will connect with you shortly.";

const getCooldownMinutes = () => {
  const rawValue = Number(process.env.SUPPORT_AUTO_REPLY_COOLDOWN_MINUTES);
  return Number.isFinite(rawValue) && rawValue > 0 ? rawValue : DEFAULT_COOLDOWN_MINUTES;
};

const isWithinCooldown = (createdAt, cooldownMinutes) => {
  if (!createdAt) return false;
  const createdTime = new Date(createdAt).getTime();
  if (!Number.isFinite(createdTime)) return false;
  return Date.now() - createdTime < cooldownMinutes * 60 * 1000;
};

const toSocketConversationUpdate = (conversation, message) => ({
  convId: Number(conversation?.conversation_id || conversation?.id || message?.convId),
  lastMessage: message?.content || message?.message || DEFAULT_AUTO_REPLY_TEXT,
  last_message: message?.content || message?.message || DEFAULT_AUTO_REPLY_TEXT,
  lastSenderRole: "admin",
  last_sender_role: "admin",
  updatedAt: message?.createdAt || new Date().toISOString(),
  last_message_at: message?.createdAt || new Date().toISOString(),
  userName: conversation?.user_name,
  userAvatar: conversation?.user_avatar,
  userId: conversation?.user_id,
  status: conversation?.status || "active",
});

export const maybeCreateSupportAutoReply = async (conversationId, options = {}) => {
  const convId = Number(conversationId);
  if (!Number.isInteger(convId) || convId <= 0) return null;

  const cooldownMinutes = options.cooldownMinutes || getCooldownMinutes();
  const autoReplyText = String(options.message || process.env.SUPPORT_AUTO_REPLY_MESSAGE || DEFAULT_AUTO_REPLY_TEXT).trim();
  if (!autoReplyText) return null;

  const lockKey = `support_auto_reply_${convId}`;
  let hasLock = false;

  try {
    const [lockRow] = await db.query("SELECT GET_LOCK(?, 2) AS locked", [lockKey]);
    hasLock = Number(lockRow?.locked) === 1;
    if (!hasLock) return null;

    const conversation = await supportChatModel.getConversationById(convId);
    if (!conversation || ["resolved", "closed"].includes(String(conversation.status || "").toLowerCase())) {
      return null;
    }

    const lastAdminMessage = await supportChatModel.getLastMessageByRole(convId, "admin");
    if (lastAdminMessage && isWithinCooldown(lastAdminMessage.created_at, cooldownMinutes)) {
      return null;
    }

    const result = await supportChatModel.saveMessage(convId, "admin", autoReplyText, {
      senderName: AUTO_REPLY_SENDER_NAME,
      status: "delivered",
      isRead: false,
    });

    const insertedRow = await supportChatModel.getMessageById(result.insertId);
    return supportChatModel.mapMessageRow({
      ...insertedRow,
      user_type: conversation.user_type,
    });
  } finally {
    if (hasLock) {
      await db.query("SELECT RELEASE_LOCK(?)", [lockKey]).catch(() => {});
    }
  }
};

export const emitSupportAutoReply = async (supportNs, conversationId, message) => {
  if (!supportNs || !message) return;

  const conversation = await supportChatModel.getConversationById(Number(conversationId));
  const room = `support_conv_${conversationId}`;

  supportNs.to(room).emit("support:message", message);
  supportNs.emit("support:conv_update", toSocketConversationUpdate(conversation, message));

  if (conversation?.user_id) {
    supportNs.to(`user_${conversation.user_id}`).emit("support:message", message);
    supportNs.to(`user_${conversation.user_id}`).emit(
      "support:conv_update",
      toSocketConversationUpdate(conversation, message),
    );

    try {
      const { UserNotificationService } = await import("./notificationService.js");
      const targetUserType = conversation.user_type === "expert" ? "Yaar" : "Employer";
      const previewText = message?.content || message?.message || DEFAULT_AUTO_REPLY_TEXT;
      await UserNotificationService.sendToUser(conversation.user_id, targetUserType, {
        type: "support_chat",
        title: "InstaYaar Support",
        body: previewText.length > 100 ? `${previewText.substring(0, 97)}...` : previewText,
        data: {
          type: "support_chat",
          notification_type: "support_chat",
          convId: String(conversationId),
          conversationId: String(conversationId),
          ticketId: String(conversationId),
          screen: "/support-chat",
          deep_link: "/support-chat",
          message: previewText,
          senderName: "InstaYaar Support"
        }
      });
    } catch (e) {
      console.error("[AutoReply Push] Error sending push:", e.message);
    }
  }
};

export const SUPPORT_AUTO_REPLY_TEXT = DEFAULT_AUTO_REPLY_TEXT;
