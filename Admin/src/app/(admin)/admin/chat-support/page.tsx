"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useSupportSocket } from '@/hooks/useSupportSocket';
import { ConversationList } from '@/components/chat/ConversationList';
import { ChatWindow } from '@/components/chat/ChatWindow';
import { NewChatModal } from '@/components/chat/NewChatModal';
import { apiClient } from '@/services/api/client';
import { userService } from '@/services/api/user.service';
import { useToast } from '@/hooks/useToast';
import { ConfirmationModal } from '@/components/chat/ConfirmationModal';

function ChatSupportContent() {
  const searchParams = useSearchParams();
  const convIdFromUrl = searchParams.get('convId');

  const { admin } = useAuth();
  const { showToast } = useToast();
  const [token, setToken] = useState<string | null>(null);
  const [loadingConv, setLoadingConv] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => { },
  });

  // Get token from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('admin_token') || localStorage.getItem('token');
      setToken(storedToken);
    }
  }, []);

  const {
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
  } = useSupportSocket(token);

  const fetchConversations = useCallback(async () => {
    try {
      setLoadingConv(true);
      const response = await apiClient.get('/api/support/admin/conversations');
      if (response.success && response.data) {
        setConversations(response.data.conversations || []);
      }
    } catch (error: any) {
      console.error('Failed to fetch conversations:', error);
      showToast(error.message || 'Failed to fetch conversations', 'error');
    } finally {
      setLoadingConv(false);
    }
  }, [setConversations, showToast]);

  // Fetch conversations list via REST API on mount
  useEffect(() => {
    if (token) {
      fetchConversations();
    }
  }, [token, fetchConversations]);

  // Handle selecting a conversation
  const handleSelectConv = useCallback(async (convId: number) => {
    if (convId === activeConvId) return;

    try {
      setLoadingMessages(true);
      joinConversation(convId);

      // Fetch initial messages via REST for speed, socket will handle new ones
      const response = await apiClient.get(`/api/support/admin/conversations/${convId}/messages`);
      if (response.success && response.data) {
        const fetchedMessages = response.data.messages || [];
        setMessages([...fetchedMessages].reverse());
      }
    } catch (error: any) {
      console.error('Failed to fetch messages:', error);
      showToast(error.message || 'Failed to fetch messages', 'error');
    } finally {
      setLoadingMessages(false);
    }
  }, [activeConvId, joinConversation, setMessages, showToast]);

  // Auto-select from URL
  const autoSelectedRef = useRef(false);
  useEffect(() => {
    if (convIdFromUrl && !autoSelectedRef.current && !loadingConv && conversations.length > 0) {
      const cid = parseInt(convIdFromUrl);
      if (!isNaN(cid)) {
        handleSelectConv(cid);
        autoSelectedRef.current = true;
      }
    }
  }, [convIdFromUrl, loadingConv, conversations, handleSelectConv]);

  const activeConv = Array.isArray(conversations)
    ? conversations.find((c) => c.conversation_id === activeConvId)
    : undefined;

  const handleCloseConversation = () => {
    if (!activeConvId) return;

    setConfirmModal({
      isOpen: true,
      title: 'Close Conversation',
      message: 'Are you sure you want to close this conversation? This will mark it as archived for the user.',
      onConfirm: async () => {
        try {
          const response = await apiClient.post(`/api/support/admin/conversations/${activeConvId}/close`);
          if (response.success) {
            showToast('Conversation closed successfully', 'success');
            // Update status in local state instead of filtering out
            setConversations(prev => prev.map(c =>
              c.conversation_id === activeConvId ? { ...c, status: 'closed' } : c
            ));
          }
        } catch (error: any) {
          showToast(error.message || 'Failed to close conversation', 'error');
        }
      }
    });
  };

  const handleReopenConversation = async () => {
    if (!activeConvId || !activeConv) return;

    try {
      const response = await userService.startSupportConversation(activeConv.user_id);
      if (response.success) {
        showToast('Conversation reopened', 'success');
        setConversations(prev => prev.map(c =>
          c.conversation_id === activeConvId ? { ...c, status: 'open' } : c
        ));
      }
    } catch (error: any) {
      showToast(error.message || 'Failed to reopen conversation', 'error');
    }
  };

  const handleSelectUserForChat = async (userId: number) => {
    try {
      setIsNewChatOpen(false);
      const response = await userService.startSupportConversation(userId);
      if (response.success && response.data?.conversation) {
        // Fetch fresh list first so the new conversation is in state
        await fetchConversations();

        const cid = response.data.conversation.id;
        await handleSelectConv(cid);
      } else {
        showToast(response.message || 'Failed to start chat', 'error');
      }
    } catch (error: any) {
      showToast(error.message || 'An error occurred', 'error');
    }
  };

  const handleDeleteMessage = async (messageId: number) => {
    try {
      const response = await apiClient.delete(`/api/support/admin/messages/${messageId}`);
      if (response.success) {
        showToast('Message deleted successfully', 'success');
        // Remove message from local state
        setMessages(prev => prev.filter(msg => msg.id !== messageId));
      } else {
        showToast(response.message || 'Failed to delete message', 'error');
      }
    } catch (error: any) {
      showToast(error.message || 'Failed to delete message', 'error');
    }
  };

  return (
    <div className="flex h-[calc(100vh-120px)] bg-white dark:bg-gray-dark rounded-2xl overflow-hidden shadow-1 border border-stroke dark:border-dark-3">
      {/* Sidebar - Conversation List */}
      <div className="w-1/3 min-w-[320px] max-w-[400px]">
        {loadingConv ? (
          <div className="flex items-center justify-center h-full">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          </div>
        ) : (
          <ConversationList
            conversations={conversations}
            activeConvId={activeConvId}
            onSelect={handleSelectConv}
            onNewChat={() => setIsNewChatOpen(true)}
            typingUsers={typingUsers}
          />
        )}
      </div>

      {/* Main Content - Chat Window */}
      <div className="flex-1">
        <ChatWindow
          activeConv={activeConv}
          messages={messages}
          onSendMessage={(text) => sendMessage(activeConvId!, text)}
          onTyping={(isTyping) => sendTyping(activeConvId!, isTyping)}
          isLoading={loadingMessages}
          onCloseConversation={activeConv?.status === 'open' ? handleCloseConversation : undefined}
          onReopenConversation={activeConv?.status === 'closed' ? handleReopenConversation : undefined}
          isTyping={activeConvId ? typingUsers[activeConvId] : false}
          onDeleteMessage={handleDeleteMessage}
        />
      </div>

      {/* Connectivity Status Overlay (Subtle) */}
      {!isConnected && token && (
        <div className="absolute bottom-4 left-4 bg-red text-white text-[10px] px-2 py-1 rounded-full animate-pulse shadow-lg z-999">
          Connecting to Real-time Sync...
        </div>
      )}

      {/* New Chat Modal */}
      <NewChatModal
        isOpen={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        onSelectUser={handleSelectUserForChat}
      />

      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        isDanger={true}
      />
    </div>
  );
}

export default function ChatSupportPage() {
  return (
    <Suspense fallback={null}>
      <ChatSupportContent />
    </Suspense>
  );
}
