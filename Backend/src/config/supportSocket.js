/**
 * Support Chat Socket.IO Handler
 * Namespace: /support
 *
 * Auth strategy:
 *  - Users:  JWT_SECRET_USER  (same as main socket)
 *  - Admins: JWT_SECRET_ADMIN (separate secret for admin panel)
 *
 * Room strategy:
 *  - Each conversation: `support_conv_<convId>`
 *  - Admin joins ALL rooms on connect so they receive from any user.
 */

import jwt from "jsonwebtoken";

const SUPPORT_NS = "/support";
const MSG_PAGE_SIZE = 30;

/** Connected admin socket IDs (multiple admin tabs allowed) */
const connectedAdmins = new Set();

/**
 * Register the /support namespace on the given Socket.IO server instance.
 * @param {import('socket.io').Server} io
 */
const configureSupportSocket = (io) => {
  const supportNs = io.of(SUPPORT_NS);

  // ─────────────────────────────────────── Auth Middleware ──────────────────
  supportNs.use(async (socket, next) => {
    try {
      let authHeader =
        socket.handshake.headers.authorization ||
        (socket.handshake.auth?.token
          ? `Bearer ${socket.handshake.auth.token}`
          : null);

      const role =
        socket.handshake.headers["user-type"] ||
        socket.handshake.auth?.userType;

      if (!authHeader || !role) {
        return next(new Error("MISSING_AUTH"));
      }

      const token = authHeader.replace("Bearer ", "");

      if (role === "user" || role === "expert" || role === "employer" || role === "client" || role === "yaar") {
        const decoded = jwt.verify(token, process.env.JWT_SECRET_USER);
        socket.userId = decoded.id || decoded.user_id || decoded._id;
        socket.userType = decoded.type || (role === "expert" || role === "yaar" ? "expert" : "employer");
        socket.role = "user";
      } else if (role === "admin") {
        const decoded = jwt.verify(token, process.env.JWT_SECRET_ADMIN || process.env.JWT_SECRET_USER);
        socket.adminId = decoded.admin_id || decoded.id || decoded.user_id;
        socket.role = "admin";
      } else {
        return next(new Error("INVALID_ROLE"));
      }

      return next();
    } catch (err) {
      console.error("❌ Support socket auth error:", err.message);
      return next(new Error("JWT_INVALID"));
    }
  });

  // ─────────────────────────────────────── Connection ───────────────────────
  supportNs.on("connection", (socket) => {
    console.log(
      `🔌 Support socket connected [${socket.role}] id=${socket.id}`
    );

    if (socket.role === "admin") {
      connectedAdmins.add(socket.id);
    } else if (socket.role === "user") {
      socket.join(`user_${socket.userId}`);
      console.log(`👤 User joined private room: user_${socket.userId}`);
    }

    // ── support:join ──────────────────────────────────────────────────────
    socket.on("support:join", async ({ convId }) => {
      try {
        const supportModel = (await import("../models/supportChat.js")).default;
        const room = `support_conv_${convId}`;
        socket.join(room);
        console.log(`✅ [${socket.role}] joined room ${room}`);

        // Mark messages as read
        await supportModel.markRead(convId, socket.role);

        // Emit initial unread counts + conversation status back to joiner
        const unread = await supportModel.getUnreadCount(convId, socket.role);
        socket.emit("support:joined", { convId, unread });

        // Notify the other side that this party has read
        socket.to(room).emit("support:read_ack", {
          convId,
          role: socket.role,
        });
      } catch (err) {
        console.error("❌ support:join error:", err);
        socket.emit("support:error", { message: "Failed to join conversation" });
      }
    });

    // ── support:message ───────────────────────────────────────────────────
    socket.on("support:message", async ({ convId, message }) => {
      try {
        if (!message || !message.trim()) return;

        const sanitized = message.trim().substring(0, 5000); // cap length
        const supportModel = (await import("../models/supportChat.js")).default;

        // 1. Persist to DB first — never lose a message
        const result = await supportModel.saveMessage(
          convId,
          socket.role,
          sanitized
        );
        const messageId = result.insertId;

        const payload = {
          id: messageId,
          convId,
          senderRole: socket.role,
          message: sanitized,
          createdAt: new Date().toISOString(),
          isRead: false,
        };

        // 2. Broadcast to the room
        const room = `support_conv_${convId}`;
        supportNs.to(room).emit("support:message", payload);

        // 3. Update admin conversation list panel (with user info for new/existing convs)
        const conv = await supportModel.getConversationById(convId);
        const updatePayload = {
          convId,
          lastMessage: sanitized,
          lastSenderRole: socket.role,
          updatedAt: new Date().toISOString(),
          userName: conv?.user_name,
          userAvatar: conv?.user_avatar,
          userId: conv?.user_id,
          status: conv?.status || 'open'
        };

        // Broadcast to admins for the panel
        supportNs.emit("support:conv_update", updatePayload);
        
        // Also broadcast to the specific user's private room so their ChatList can update
        if (conv?.user_id) {
           supportNs.to(`user_${conv.user_id}`).emit("support:conv_update", updatePayload);
           // Also emit the message itself to the private room as a fallback for the chat view
           supportNs.to(`user_${conv.user_id}`).emit("support:message", payload);
        }

        // 4. Push notification if receiver is not in the room
        const roomSockets = supportNs.adapter.rooms.get(room);
        let receiverInRoom = false;
        
        if (roomSockets) {
          for (const sid of roomSockets) {
            const s = supportNs.sockets.get(sid);
            if (!s) continue;
            
            if (socket.role === "user") {
              // Looking for ANY admin in the room
              if (s.role === "admin") {
                receiverInRoom = true;
                break;
              }
            } else if (socket.role === "admin") {
              // Looking for the SPECIFIC user in the room
              if (s.role === "user" && String(s.userId) === String(conv?.user_id)) {
                receiverInRoom = true;
                break;
              }
            }
          }
        }

        if (!receiverInRoom) {
          const conv = await supportModel.getConversationById(convId);
          if (conv) {
            if (socket.role === "user") {
              supportNs.emit("support:admin_push", {
                convId,
                userId: conv.user_id,
                userName: conv.user_name,
                message: sanitized,
              });
            } else {
              const { UserNotificationService } = await import(
                "../utils/notificationService.js"
              );
              const targetUserType = conv.user_type === "expert" ? "Yaar" : "Employer";
              const previewText = sanitized.length > 100 ? `${sanitized.substring(0, 97)}...` : sanitized;
              await UserNotificationService.sendToUser(conv.user_id, targetUserType, {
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
            }
          }
        }

        console.log(
          `✅ Support message #${messageId} from [${socket.role}] in conv ${convId}`
        );
        
        // 5. PROFESSIONAL AUTO-REPLY LOGIC (for Users only)
        if (socket.role === "user") {
          // Check if any admin is currently in the room
          let adminInRoom = false;
          const roomSockets = supportNs.adapter.rooms.get(room);
          if (roomSockets) {
            for (const sid of roomSockets) {
              const s = supportNs.sockets.get(sid);
              if (s && s.role === "admin") {
                adminInRoom = true;
                break;
              }
            }
          }

          // If no admin is in the room, send one cooldown-protected acknowledgement.
          if (!adminInRoom) {
            const { maybeCreateSupportAutoReply, emitSupportAutoReply } = await import("../utils/supportAutoReply.js");
            const autoMessage = await maybeCreateSupportAutoReply(convId);
            if (autoMessage) {
              await emitSupportAutoReply(supportNs, convId, autoMessage);
              console.log(`Support auto-reply sent to conv ${convId}`);
            }
          }
        }
      } catch (err) {
        console.error("❌ support:message error:", err);
        socket.emit("support:error", { message: "Failed to send message" });
      }
    });

    // ── support:typing_start ──────────────────────────────────────────────
    socket.on("support:typing_start", async ({ convId }) => {
      socket
        .to(`support_conv_${convId}`)
        .emit("support:typing", { convId, role: socket.role });
    });

    // ── support:typing_stop ───────────────────────────────────────────────
    socket.on("support:typing_stop", async ({ convId }) => {
      socket
        .to(`support_conv_${convId}`)
        .emit("support:typing_stop", { convId, role: socket.role });
    });

    // ── support:read ──────────────────────────────────────────────────────
    socket.on("support:read", async ({ convId }) => {
      try {
        const supportModel = (await import("../models/supportChat.js")).default;
        await supportModel.markRead(convId, socket.role);
        supportNs
          .to(`support_conv_${convId}`)
          .emit("support:read_ack", { convId, role: socket.role });

        const conv = await supportModel.getConversationById(convId);
        if (conv?.user_id) {
          supportNs.to(`user_${conv.user_id}`).emit("support:read_ack", {
            convId: Number(convId),
            role: socket.role,
            unread: 0
          });
        }
      } catch (err) {
        console.error("❌ support:read error:", err);
      }
    });

    // ── support:load_more ─────────────────────────────────────────────────
    socket.on("support:load_more", async ({ convId, beforeId }) => {
      try {
        const supportModel = (await import("../models/supportChat.js")).default;
        const messages = await supportModel.getMessages(
          convId,
          beforeId,
          MSG_PAGE_SIZE
        );
        socket.emit("support:history", {
          convId,
          messages,
          hasMore: messages.length === MSG_PAGE_SIZE,
        });
      } catch (err) {
        console.error("❌ support:load_more error:", err);
        socket.emit("support:error", { message: "Failed to load history" });
      }
    });

    // ── disconnect ────────────────────────────────────────────────────────
    socket.on("disconnect", (reason) => {
      console.log(
        `🔌 Support socket disconnected [${socket.role}] reason=${reason}`
      );
      if (socket.role === "admin") {
        connectedAdmins.delete(socket.id);
      }
    });
  });

  console.log("✅ Support Socket.IO namespace configured at /support");
};

export default configureSupportSocket;
