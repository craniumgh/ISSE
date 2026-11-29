"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";

const SOCKET_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";
const NAMESPACE = "/support";

export interface Message {
  id: number;
  convId: number;
  senderRole: "user" | "admin";
  message: string;
  createdAt: string;
  isRead: boolean;
}

export interface Conversation {
  conversation_id: number;
  user_id: number;
  user_name: string;
  user_avatar: string;
  last_message: string;
  last_sender_role: "user" | "admin";
  last_message_at: string;
  unread_count: number;
  status: "open" | "closed";
}

export const useSupportSocket = (token: string | null) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typingUsers, setTypingUsers] = useState<Record<number, boolean>>({});

  const activeConvIdRef = useRef<number | null>(null);
  useEffect(() => { activeConvIdRef.current = activeConvId; }, [activeConvId]);

  useEffect(() => {
    if (!token) return;

    const newSocket = io(`${SOCKET_URL}${NAMESPACE}`, {
      auth: { token, userType: "admin" },
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: 10,
    });

    newSocket.on("connect", () => {
      setIsConnected(true);
      console.log("Connected to support socket");

      // Auto re-join active conversation room on reconnect
      const currentActive = activeConvIdRef.current;
      if (currentActive) {
        newSocket.emit("support:join", { convId: currentActive });
      }
    });

    newSocket.on("disconnect", () => {
      setIsConnected(false);
      console.log("Disconnected from support socket");
    });

    newSocket.on("support:message", (message: Message) => {
      const currentActive = activeConvIdRef.current;

      // If message is for the currently active conversation, add it to messages
      if (message.convId === currentActive) {
        setMessages((prev) => {
          // Basic deduplication if needed
          if (prev.some(m => m.id === message.id)) return prev;
          return [...prev, message];
        });
        // Also emit read ack if we are looking at it
        newSocket.emit("support:read", { convId: message.convId });
      }

      // Update the conversation in the list
      setConversations((prev) => {
        const index = prev.findIndex((c) => c.conversation_id === message.convId);

        let updated = [...prev];
        if (index !== -1) {
          const incrementUnread = message.senderRole === 'user' && message.convId !== currentActive;
          updated[index] = {
            ...updated[index],
            last_message: message.message,
            last_sender_role: message.senderRole,
            last_message_at: message.createdAt,
            unread_count: message.convId === currentActive
              ? 0
              : ((updated[index].unread_count || 0) + (incrementUnread ? 1 : 0)),
          };
        }
        // Actually, support:conv_update will carry more info if the conversation is new.
        // But for safety, let's sort
        return updated.sort((a, b) => {
          return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
        });
      });
    });

    newSocket.on("support:conv_update", (update: any) => {
      setConversations((prev) => {
        const index = prev.findIndex((c) => c.conversation_id === update.convId);
        const currentActive = activeConvIdRef.current;

        if (index === -1) {
          // NEW CONVERSATION detected — insert it
          const newConv: Conversation = {
            conversation_id: update.convId,
            user_id: update.userId,
            user_name: update.userName || 'Anonymous User',
            user_avatar: update.userAvatar || '',
            last_message: update.lastMessage,
            last_sender_role: update.lastSenderRole,
            last_message_at: update.updatedAt,
            unread_count: update.convId === currentActive ? 0 : (update.lastSenderRole === 'user' ? 1 : 0),
            status: update.status || 'open'
          };
          return [newConv, ...prev];
        }

        const updated = [...prev];
        updated[index] = {
          ...updated[index],
          last_message: update.lastMessage,
          last_sender_role: update.lastSenderRole,
          last_message_at: update.updatedAt,
          unread_count: update.convId === currentActive ? 0 : (updated[index].unread_count || 0) + (update.lastSenderRole === 'user' ? 1 : 0),
        };
        return updated.sort((a, b) => {
          return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
        });
      });
    });

    newSocket.on("support:typing", ({ convId }: { convId: number }) => {
      setTypingUsers((prev) => ({ ...prev, [convId]: true }));
    });

    newSocket.on("support:typing_stop", ({ convId }: { convId: number }) => {
      setTypingUsers((prev) => ({ ...prev, [convId]: false }));
    });

    newSocket.on("support:status_update", ({ convId, status }: { convId: number, status: string }) => {
      setConversations(prev => prev.map(c =>
        c.conversation_id === convId ? { ...c, status: status as any } : c
      ));
      console.log(`Status update for conv ${convId}: ${status}`);
    });

    newSocket.on("support:read_ack", ({ convId, role }: { convId: number, role: string }) => {
      if (role === 'admin' && convId === activeConvId) {
        // My read was acknowledged
      } else if (role === 'user' && convId === activeConvId) {
        // User read my messages
        setMessages(prev => prev.map(m => m.senderRole === 'admin' ? { ...m, isRead: true } : m));
      }
    });

    newSocket.on("support:message_deleted", ({ messageId, convId }: { messageId: number, convId: number }) => {
      const currentActive = activeConvIdRef.current;

      // If message is for the currently active conversation, remove it from messages
      if (convId === currentActive) {
        setMessages((prev) => prev.filter(msg => msg.id !== messageId));
      }
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, [token]);

  const joinConversation = useCallback((convId: number) => {
    if (socket) {
      socket.emit("support:join", { convId });
      setActiveConvId(convId);
      // Reset unread count locally for this conversation
      setConversations(prev => prev.map(c => c.conversation_id === convId ? { ...c, unread_count: 0 } : c));
    }
  }, [socket]);

  const sendMessage = useCallback((convId: number, message: string) => {
    if (socket) {
      socket.emit("support:message", { convId, message });
    }
  }, [socket]);

  const sendTyping = useCallback((convId: number, isStarting: boolean) => {
    if (socket) {
      socket.emit(isStarting ? "support:typing_start" : "support:typing_stop", { convId });
    }
  }, [socket]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const totalUnread = conversations.reduce((sum, conv) => sum + (conv.unread_count || 0), 0);
    window.dispatchEvent(new CustomEvent("support:unread_count_update", {
      detail: { unreadCount: totalUnread },
    }));
  }, [conversations]);

  return {
    socket,
    isConnected,
    conversations,
    setConversations,
    activeConvId,
    messages,
    setMessages,
    typingUsers,
    joinConversation,
    sendMessage,
    sendTyping,
  };
};
