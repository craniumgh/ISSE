


import jwt from 'jsonwebtoken';
import apiModel from '../models/api.js';
import { setGlobalSocketIO } from './socketManager.js';
import db from '../config/db.js';
import * as kdChatModel from '../models/kdChat.js';
import { UserNotificationService } from './notificationService.js';

export let connectedClients = {
    users: {},
};

const configureSocketIO = (io) => {
    setGlobalSocketIO(io);

    io.on('connection', async (socket) => {
        console.log('🔌 New socket connection attempt:', socket.id);
        try {
            let authHeader = socket.handshake.headers.authorization;
            let rawUserType = socket.handshake.headers['user-type'] || socket.handshake.headers['usertype'] || socket.handshake.query?.userType || socket.handshake.query?.['user-type'];

            if (!authHeader && socket.handshake.auth) {
                authHeader = socket.handshake.auth.token ? `Bearer ${socket.handshake.auth.token}` : null;
                rawUserType = rawUserType || socket.handshake.auth.userType || socket.handshake.auth['user-type'];
            }

            let userType = 'user';
            const normalizedType = String(rawUserType || '').toLowerCase().trim();
            if (['freelancer', 'yaar', 'expert'].includes(normalizedType)) {
                userType = 'expert';
            } else if (['employer', 'client', 'user'].includes(normalizedType)) {
                userType = 'user';
            } else if (normalizedType === 'admin') {
                userType = 'admin';
            } else if (authHeader) {
                userType = 'user';
            }

            if (!authHeader) {
                console.log('❌ Missing authorization header/auth token');
                socket.emit('auth_error', {
                    message: 'Missing authorization',
                    code: 'MISSING_AUTH'
                });
                setTimeout(() => {
                    if (socket.connected) {
                        socket.disconnect();
                    }
                }, 3000);
                return;
            }

            const token = authHeader.replace('Bearer ', '').trim();
            let decoded;

            try {
                if (userType === 'admin') {
                    decoded = jwt.verify(token, process.env.JWT_SECRET_ADMIN || "admin_secret");
                } else {
                    const secret = process.env.JWT_SECRET || process.env.JWT_SECRET_USER || "instayaar_secret_key";
                    decoded = jwt.verify(token, secret);
                    if (decoded.type === "expert" || decoded.type === "freelancer" || decoded.type === "yaar") {
                        userType = 'expert';
                    } else if (["employer", "client", "user"].includes(decoded.type)) {
                        userType = 'user';
                    }
                }
            } catch (jwtError) {
                console.log('❌ JWT validation failed:', jwtError.message);
                socket.emit('auth_error', {
                    message: 'Invalid or expired token',
                    code: 'JWT_INVALID'
                });
                setTimeout(() => {
                    if (socket.connected) {
                        socket.disconnect();
                    }
                }, 3000);
                return;
            }

            let userData = null;
            let userId = null;
            switch (userType) {
                case 'admin':
                    if (!decoded.admin_id) {
                        socket.emit('auth_error', {
                            message: 'Invalid admin token payload',
                            code: 'INVALID_TOKEN_PAYLOAD'
                        });
                        setTimeout(() => {
                            if (socket.connected) {
                                socket.disconnect();
                            }
                        }, 3000);
                        return;
                    }

                    userData = {
                        admin_id: decoded.admin_id,
                        full_name: decoded.full_name || decoded.email || 'Admin',
                        email: decoded.email,
                    };
                    userId = String(decoded.admin_id);
                    console.log('✅ Admin socket authenticated:', userData.full_name);
                    break;

                case 'user':
                    try {
                        let user;
                        if (decoded.id && ["employer", "user"].includes(decoded.type)) {
                            const rows = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [decoded.id]);
                            user = rows[0] ? {
                                ...rows[0],
                                user_id: rows[0]._id,
                                full_name: `${rows[0].firstName || ""} ${rows[0].lastName || ""}`.trim() || rows[0].phoneNumber || "User",
                                profile_image: rows[0].profile,
                            } : null;
                        } else {
                            if (!decoded.user_id) {
                                socket.emit('auth_error', {
                                    message: 'Invalid user token payload',
                                    code: 'INVALID_TOKEN_PAYLOAD'
                                });
                                setTimeout(() => {
                                    if (socket.connected) {
                                        socket.disconnect();
                                    }
                                }, 3000);
                                return;
                            }

                            [user] = await apiModel.fetch_user_by_id(decoded.user_id);
                        }
                        if (!user) {
                            console.log('❌ User not found:', decoded.user_id);
                            socket.emit('auth_error', {
                                message: 'User not found',
                                code: 'USER_NOT_FOUND'
                            });
                            setTimeout(() => {
                                if (socket.connected) {
                                    socket.disconnect();
                                }
                            }, 3000);
                            return;
                        }
                        userData = user;
                        userId = String(user.user_id);

                        if (connectedClients.users[userId]) {
                            const oldSocketId = connectedClients.users[userId];
                            console.log(`⚠️ User ${userId} reconnecting. Disconnecting old socket: ${oldSocketId}`);
                            const oldSocket = io.sockets.sockets.get(oldSocketId);
                            if (oldSocket) {
                                oldSocket.disconnectedAt = null;
                                oldSocket.disconnect(true);
                            }
                        }

                        connectedClients.users[userId] = socket.id;
                        if (!decoded.id) {
                            await apiModel.update_user_socket_id(userId, socket.id);
                        }
                        console.log('✅ User authenticated:', user.full_name);
                        console.log('🔍 User added to connectedClients.users:', userId, '->', socket.id);
                    } catch (error) {
                        console.log('❌ Error fetching user:', error.message);
                        socket.emit('auth_error', {
                            message: 'Error fetching user data',
                            code: 'USER_FETCH_ERROR'
                        });
                        setTimeout(() => {
                            if (socket.connected) {
                                socket.disconnect();
                            }
                        }, 3000);
                        return;
                    }
                    break;

                case 'expert':
                    try {
                        if (!decoded.id) {
                            socket.emit('auth_error', {
                                message: 'Invalid expert token payload',
                                code: 'INVALID_TOKEN_PAYLOAD'
                            });
                            setTimeout(() => {
                                if (socket.connected) {
                                    socket.disconnect();
                                }
                            }, 3000);
                            return;
                        }

                        const rows = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [decoded.id]);
                        const expert = rows[0];
                        if (!expert) {
                            console.log('Yaar not found:', decoded.id);
                            socket.emit('auth_error', {
                                message: 'Yaar not found',
                                code: 'FREELANCER_NOT_FOUND'
                            });
                            setTimeout(() => {
                                if (socket.connected) {
                                    socket.disconnect();
                                }
                            }, 3000);
                            return;
                        }

                        userData = {
                            ...expert,
                            user_id: expert._id,
                            full_name: `${expert.firstName || ""} ${expert.lastName || ""}`.trim() || expert.phoneNumber || "Yaar",
                            profile_image: expert.profile,
                        };
                        userId = String(expert._id);

                        if (connectedClients.users[userId]) {
                            const oldSocketId = connectedClients.users[userId];
                            const oldSocket = io.sockets.sockets.get(oldSocketId);
                            if (oldSocket) {
                                oldSocket.disconnectedAt = null;
                                oldSocket.disconnect(true);
                            }
                        }

                        connectedClients.users[userId] = socket.id;
                        await db.query("UPDATE tbl_yaars SET isOnline = TRUE WHERE _id = ?", [userId]);
                        console.log('Yaar authenticated:', userData.full_name);
                        console.log('Yaar added to connectedClients.users:', userId, '->', socket.id);
                    } catch (error) {
                        console.log('Error fetching expert:', error.message);
                        socket.emit('auth_error', {
                            message: 'Error fetching expert data',
                            code: 'FREELANCER_FETCH_ERROR'
                        });
                        setTimeout(() => {
                            if (socket.connected) {
                                socket.disconnect();
                            }
                        }, 3000);
                        return;
                    }
                    break;

                default:
                    console.log('Invalid user type');
                    return socket.disconnect();
            }

            socket.user = userData;
            socket.userType = userType;
            socket.userId = userId;

            io.emit(`${userType}_status_change`, {
                id: userId,
                name: userData.full_name,
                profile_image: userData.profile_image,
                is_online: true,
                user_type: userType
            });

            console.log(`${userType} connected with id:`, userId);

            handleUserEvents(socket, io);
            handleLegacySupportEvents(socket, io);

            socket.on('disconnect', async (reason) => {
                console.log(`🔌 Socket ${socket.id} disconnected: ${reason}`);

                socket.disconnectedAt = Date.now();

                setTimeout(async () => {
                    if (!socket.connected && socket.disconnectedAt) {
                        console.log(`⏱️ Confirmed disconnect for ${userType} ${userId} after grace period`);
                        await handleDisconnect(socket, io);
                    }
                }, 5000);
            });

            socket.on('reconnect_attempt', (attemptNumber) => {
                console.log(`🔄 Socket ${socket.id} attempting reconnection #${attemptNumber}`);
            });

            socket.on('reconnect', (attemptNumber) => {
                console.log(`✅ Socket ${socket.id} reconnected after ${attemptNumber} attempts`);
            });

        } catch (error) {
            console.error('Socket connection error:', error);

            if (error.code === 'JWT_EXPIRED') {
                socket.emit('auth_error', {
                    message: 'Token expired, please reconnect',
                    code: 'JWT_EXPIRED'
                });
            } else if (error.code === 'INVALID_TOKEN') {
                socket.emit('auth_error', {
                    message: 'Invalid token, please reconnect',
                    code: 'INVALID_TOKEN'
                });
            } else {
                socket.emit('connection_error', {
                    message: 'Connection error occurred',
                    code: 'CONNECTION_ERROR'
                });
            }

            setTimeout(() => {
                if (socket.connected) {
                    socket.disconnect();
                }
            }, 5000);
        }
    });
};

const handleUserEvents = (socket, io) => {
    const normalizeChatRole = (role) => role === 'freelancer' ? 'expert' : role;

    //======================= CHAT EVENTS =======================
    const handleJoinChat = (data) => {
        const conversationId = typeof data === 'object' ? (data?.conversationId || data?.mutual_match_id || data?.chatParticipantId) : data;
        if (!conversationId) return;

        socket.join(String(conversationId));
        socket.emit('chat_joined', { conversationId });
    };

    socket.on('join-chat', handleJoinChat);
    socket.on('joinConversation', handleJoinChat);
    socket.on('join_conversation', handleJoinChat);

    socket.on('sendMessage', async (data = {}) => {
        try {
            let {
                chatParticipantId,
                conversationId,
                mutual_match_id,
                userId,
                freelancerId,
                senderId,
                receiverId,
                sender,
                message,
                messageText,
                messageType = 'text',
                tempId = null,
                booking_id,
                bookingId,
            } = data;

            const effectiveMessage = String(messageText || message || '').trim();
            if (!effectiveMessage) return;

            const role = normalizeChatRole(socket.userType) === 'expert' ? 'expert' : 'user';
            
            // Resolve conversation ID & participants
            let effectiveConvId = chatParticipantId || conversationId || mutual_match_id;
            if (effectiveConvId && (String(effectiveConvId).startsWith('chat_booking_') || String(effectiveConvId).startsWith('booking_'))) {
                const parsed = kdChatModel.parseConversationId(effectiveConvId);
                if (parsed.bookingId) {
                    const bookings = await db.query(
                        "SELECT userId, freelancerId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
                        [parsed.bookingId, parsed.bookingId]
                    );
                    if (bookings && bookings.length > 0) {
                        effectiveUserId = bookings[0].userId;
                        effectiveFreelancerId = bookings[0].freelancerId;
                    }
                }
            } else if (effectiveConvId && String(effectiveConvId).startsWith('chat_')) {
                const parsed = kdChatModel.parseConversationId(effectiveConvId);
                effectiveUserId = effectiveUserId || parsed.userId;
                effectiveFreelancerId = effectiveFreelancerId || parsed.freelancerId;
            } else if (booking_id || bookingId) {
                const bId = booking_id || bookingId;
                effectiveConvId = `chat_booking_${bId}`;
                const bookings = await db.query(
                    "SELECT userId, freelancerId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
                    [bId, bId]
                );
                if (bookings && bookings.length > 0) {
                    effectiveUserId = bookings[0].userId;
                    effectiveFreelancerId = bookings[0].freelancerId;
                }
            }

            if (!effectiveUserId || !effectiveFreelancerId) {
                if (receiverId) {
                    if (role === 'user') {
                        effectiveUserId = socket.userId;
                        effectiveFreelancerId = receiverId;
                    } else {
                        effectiveUserId = receiverId;
                        effectiveFreelancerId = socket.userId;
                    }
                }
                if (!effectiveConvId && effectiveUserId && effectiveFreelancerId) {
                    effectiveConvId = kdChatModel.getConversationId(effectiveUserId, effectiveFreelancerId);
                }
            }

            if (!effectiveConvId || !effectiveUserId || !effectiveFreelancerId) {
                socket.emit('chat_error', { message: 'Missing conversation or participant information' });
                return;
            }

            const savedMessage = await kdChatModel.saveMessage({
                chatParticipantId: effectiveConvId,
                userId: effectiveUserId,
                freelancerId: effectiveFreelancerId,
                sender: role,
                message: effectiveMessage,
                messageType,
                tempId: tempId ? String(tempId) : null,
            });

            // Map formatted message payload for Flutter
            const broadcastPayload = {
                ...savedMessage,
                conversation_id: effectiveConvId,
                mutual_match_id: effectiveConvId,
                booking_id: booking_id || bookingId,
                sender_id: savedMessage.senderId,
                receiver_id: savedMessage.receiverId,
                sender: role,
                senderRole: role,
                message_text: savedMessage.message,
                sent_at: savedMessage.createdAt,
            };

            // Emit to other participants in the conversation room (excluding sender)
            socket.to(effectiveConvId).emit('messageSent', broadcastPayload);
            socket.to(effectiveConvId).emit('newMessage', broadcastPayload);
            socket.to(effectiveConvId).emit('new_message', broadcastPayload);
            socket.to(effectiveConvId).emit('message', broadcastPayload);
            socket.to(effectiveConvId).emit('receiveMessage', broadcastPayload);

            // Direct emission to receiver socket if connected and distinct from sender
            const targetReceiverId = role === 'user' ? effectiveFreelancerId : effectiveUserId;
            if (targetReceiverId && String(targetReceiverId) !== String(socket.userId)) {
                const receiverSocketId = connectedClients.users[String(targetReceiverId)];
                if (receiverSocketId && receiverSocketId !== socket.id) {
                    io.to(receiverSocketId).emit('messageSent', broadcastPayload);
                    io.to(receiverSocketId).emit('newMessage', broadcastPayload);
                    io.to(receiverSocketId).emit('new_message', broadcastPayload);
                    io.to(receiverSocketId).emit('conversationUpdated', { chatParticipantId: effectiveConvId, message: broadcastPayload });
                }

                // Check if receiver is actively in the conversation room
                const isReceiverInRoom = receiverSocketId && Boolean(io.sockets.adapter.rooms.get(effectiveConvId)?.has(receiverSocketId));

                if (!isReceiverInRoom) {
                    const senderName = socket.user?.full_name || socket.user?.firstName || (role === 'user' ? 'Client' : 'Yaar');
                    const recipientUserType = role === 'user' ? 'Yaar' : 'Employer';

                    // Group messages within 15-second windows to prevent push flooding
                    const chatDedupWindow = Math.floor(Date.now() / 15000);
                    const dedupKey = `chat_${effectiveConvId}_${chatDedupWindow}`;

                    UserNotificationService.sendToUser(targetReceiverId, recipientUserType, {
                        type: 'chat_message',
                        title: `💬 New message from ${senderName}`,
                        body: effectiveMessage ? (effectiveMessage.length > 80 ? effectiveMessage.substring(0, 77) + '...' : effectiveMessage) : 'Sent an attachment',
                        data: {
                            type: 'chat_message',
                            conversationId: effectiveConvId,
                            senderId: socket.userId,
                            bookingId: booking_id || bookingId,
                            deduplicationKey: dedupKey,
                            group_key: `chat_${effectiveConvId}`,
                        },
                    }).catch(console.error);
                }
            }

            socket.emit('messageDelivered', { chatParticipantId: effectiveConvId, messageId: savedMessage._id, tempId, message: broadcastPayload });

        } catch (error) {
            console.error('Error sending InstaYaar chat message:', error.message);
            socket.emit('chat_error', { message: error.message || 'Error sending message' });
        }
    });

    socket.on('markAsSeen', async (data = {}) => {
        try {
            const { chatParticipantId } = data;
            const role = socket.userType === 'expert' ? 'expert' : 'user';

            if (!kdChatModel.assertParticipantAccess(chatParticipantId, socket.userId, role)) return;

            await kdChatModel.markConversationSeen(chatParticipantId, role);
            io.to(chatParticipantId).emit('messagesSeen', { chatParticipantId, reader: role });
        } catch (error) {
            console.error('Error marking InstaYaar chat seen:', error.message);
        }
    });

    socket.on('unsendMessage', async (data = {}) => {
        try {
            const { chatParticipantId, messageId } = data;
            const role = socket.userType === 'expert' ? 'expert' : 'user';

            if (!kdChatModel.assertParticipantAccess(chatParticipantId, socket.userId, role)) return;

            const deleted = await kdChatModel.deleteMessage(messageId, role);
            if (deleted) {
                io.to(chatParticipantId).emit('messageUnsent', { chatParticipantId, messageId });
            }
        } catch (error) {
            console.error('Error unsending InstaYaar chat message:', error.message);
        }
    });

    socket.on('join_chat', async (data) => {
        try {
            const { mutual_match_id } = data;
            console.log(`💬 User ${socket.userId} joining chat for mutual match ${mutual_match_id}`);

            const matchModel = (await import('../models/match.js')).default;
            const [mutualMatch] = await matchModel.fetch_mutual_match_by_id(mutual_match_id);

            if (!mutualMatch) {
                socket.emit('chat_error', { message: 'Mutual match not found' });
                return;
            }

            if (mutualMatch.user1_id !== parseInt(socket.userId) && mutualMatch.user2_id !== parseInt(socket.userId)) {
                socket.emit('chat_error', { message: 'You are not part of this match' });
                return;
            }

            if (!mutualMatch.chat_enabled) {
                socket.emit('chat_error', { message: 'Chat is disabled for this match' });
                return;
            }

            socket.join(`chat_${mutual_match_id}`);
            socket.emit('chat_joined', {
                mutual_match_id,
                message: 'Successfully joined chat',
                timestamp: new Date()
            });

            console.log(`✅ User ${socket.userId} joined chat room: chat_${mutual_match_id}`);
        } catch (error) {
            console.error('Error joining chat:', error);
            socket.emit('chat_error', { message: 'Error joining chat' });
        }
    });

    socket.on('joinConversation', async (data) => {
        if (data.conversationId && kdChatModel.assertParticipantAccess(data.conversationId, socket.userId, socket.userType)) {
            socket.join(data.conversationId);
            console.log(`User ${socket.userId} joined InstaYaar chat room: ${data.conversationId}`);
            return;
        }

        const mutual_match_id = data.mutual_match_id;
        if (mutual_match_id) {
            socket.join(`chat_${mutual_match_id}`);
            console.log(`✅ User ${socket.userId} joined chat room (alias): chat_${mutual_match_id}`);
        }
    });

    socket.on('leave_chat', async (data) => {
        try {
            const { mutual_match_id } = data;
            console.log(`💬 User ${socket.userId} leaving chat for mutual match ${mutual_match_id}`);

            socket.leave(`chat_${mutual_match_id}`);
            socket.emit('chat_left', {
                mutual_match_id,
                message: 'Left chat',
                timestamp: new Date()
            });
        } catch (error) {
            console.error('Error leaving chat:', error);
        }
    });

    socket.on('leaveConversation', async (data) => {
        if (data.conversationId) {
            socket.leave(data.conversationId);
            return;
        }

        const mutual_match_id = data.mutual_match_id;
        if (mutual_match_id) {
            socket.leave(`chat_${mutual_match_id}`);
            console.log(`✅ User ${socket.userId} left chat room (alias): chat_${mutual_match_id}`);
        }
    });

    socket.on('send_chat_message', async (data) => {
        try {
            const { mutual_match_id, message_text, message_type = 'text' } = data;
            const sender_id = parseInt(socket.userId);

            const matchModel = (await import('../models/match.js')).default;
            const apiModel = (await import('../models/api.js')).default;
            const { sendNotificationToUserHelper } = (await import('../controller/api/notificationController.js'));

            const [mutualMatch] = await matchModel.fetch_mutual_match_by_id(mutual_match_id);

            if (!mutualMatch) {
                socket.emit('chat_error', { message: 'Mutual match not found' });
                return;
            }

            if (mutualMatch.user1_id !== sender_id && mutualMatch.user2_id !== sender_id) {
                socket.emit('chat_error', { message: 'You are not part of this match' });
                return;
            }

            if (!mutualMatch.chat_enabled) {
                socket.emit('chat_error', { message: 'Chat is disabled for this match' });
                return;
            }

            const receiver_id = mutualMatch.user1_id === sender_id ? mutualMatch.user2_id : mutualMatch.user1_id;

            // Save message to database
            const messageData = {
                mutual_match_id,
                sender_id,
                receiver_id,
                message_type,
                message_text
            };

            const result = await matchModel.send_message(messageData);
            const message_id = result.insertId;

            // Update mutual match chat time
            await matchModel.update_mutual_match_chat_time(mutual_match_id);

            // Log activity
            await apiModel.log_user_activity(sender_id, 'message_sent', { mutual_match_id }, null, null);

            // Get message with sender info
            const [message] = await matchModel.fetch_chat_messages(mutual_match_id, sender_id, 1);
            const savedMessage = message && message.length > 0 ? message[0] : null;

            // Emit to chat room
            const messagePayload = {
                message_id,
                mutual_match_id,
                sender_id,
                receiver_id,
                message_type,
                message_text,
                sent_at: new Date(),
                is_read: 0,
                ...(savedMessage ? {
                    sender_name: savedMessage.sender_name,
                    receiver_name: savedMessage.receiver_name
                } : {})
            };

            io.to(`chat_${mutual_match_id}`).emit('new_message', messagePayload);

            // Send push notification to receiver if not in chat room
            const receiverSocketId = connectedClients.users[String(receiver_id)];
            if (!receiverSocketId || !io.sockets.adapter.rooms.get(`chat_${mutual_match_id}`)?.has(receiverSocketId)) {
                // Receiver is not in chat, send notification
                await sendNotificationToUserHelper(
                    receiver_id,
                    'new_message',
                    'new_message_title',
                    'new_message_body',
                    {
                        mutual_match_id,
                        sender_id,
                        message_id
                    }
                );
            }

            console.log(`✅ Message sent in chat ${mutual_match_id} from user ${sender_id} to user ${receiver_id}`);
        } catch (error) {
            console.error('Error sending chat message:', error);
            socket.emit('chat_error', { message: 'Error sending message' });
        }
    });

    socket.on('typing', async (data) => {
        try {
            const { mutual_match_id, is_typing } = data;
            const sender_id = parseInt(socket.userId);

            const matchModel = (await import('../models/match.js')).default;
            const [mutualMatch] = await matchModel.fetch_mutual_match_by_id(mutual_match_id);

            if (!mutualMatch) return;
            if (mutualMatch.user1_id !== sender_id && mutualMatch.user2_id !== sender_id) return;

            const receiver_id = mutualMatch.user1_id === sender_id ? mutualMatch.user2_id : mutualMatch.user1_id;
            const receiverSocketId = connectedClients.users[String(receiver_id)];

            if (receiverSocketId) {
                io.to(receiverSocketId).emit('user_typing', {
                    mutual_match_id,
                    user_id: sender_id,
                    is_typing,
                    timestamp: new Date()
                });
            }
        } catch (error) {
            console.error('Error handling typing indicator:', error);
        }
    });

    socket.on('mark_message_read', async (data) => {
        try {
            const { message_id } = data;
            const user_id = parseInt(socket.userId);

            const matchModel = (await import('../models/match.js')).default;
            await matchModel.mark_message_as_read(message_id);

            socket.emit('message_read', {
                message_id,
                timestamp: new Date()
            });
        } catch (error) {
            console.error('Error marking message as read:', error);
        }
    });
};

const handleLegacySupportEvents = (socket, io) => {
    socket.on('adminConnect', () => {
        if (socket.userType === 'admin') {
            socket.join('support_admins');
            socket.emit('adminConnected', { ok: true });
        }
    });

    socket.on('markSupportSeen', async ({ chatId, userType }) => {
        try {
            const supportModel = (await import('../models/supportChat.js')).default;
            const readerRole = userType === 'admin' || socket.userType === 'admin' ? 'admin' : 'user';
            await supportModel.markRead(Number(chatId), readerRole);
            io.emit('support-messages-seen', { chatId: String(chatId), userType: readerRole });
        } catch (error) {
            console.error('Error in markSupportSeen:', error.message);
        }
    });
};

const handleDisconnect = async (socket, io) => {
    try {
        const { userType, userId } = socket;

        if (!userType || !userId) return;

        console.log(`${userType} disconnected:`, userId);

        const activeSocketId = connectedClients.users[userId];
        if (activeSocketId && activeSocketId !== socket.id) {
            console.log(`Ignoring stale disconnect for ${userType} ${userId}. Active socket is ${activeSocketId}`);
            return;
        }

        switch (userType) {
            case 'user':
                if (!socket.user?._id) {
                    await apiModel.update_user_socket_id(userId, null);
                }
                delete connectedClients.users[userId];
                break;
            case 'expert':
                delete connectedClients.users[userId];
                await db.query("UPDATE tbl_yaars SET isOnline = FALSE WHERE _id = ?", [userId]);
                break;
        }

        io.emit(`${userType}_status_change`, {
            id: userId,
            name: socket.user.full_name,
            profile_image: socket.user.profile_image,
            is_online: false,
            user_type: userType
        });

    } catch (error) {
        console.error('Error handling disconnect:', error);
    }
};

export const emitToUser = (io, userType, userId, event, data) => {
    const clients = connectedClients[userType + 's'];
    if (clients && clients[userId]) {
        io.to(clients[userId]).emit(event, data);
    }
};

export const getConnectedClientsCount = () => {
    return {
        users: Object.keys(connectedClients.users).length
    };
};

export const debugConnectedClients = () => {
    console.log('🔍 === CONNECTED CLIENTS DEBUG ===');
    console.log('🔍 Users:', Object.keys(connectedClients.users));
    console.log('🔍 === END DEBUG ===');
};

export default configureSocketIO;
