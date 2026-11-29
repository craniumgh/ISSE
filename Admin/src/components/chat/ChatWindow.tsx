import React, { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import dayjs from 'dayjs';
import { Message, MessageBubble } from './MessageBubble';
import { DateSeparator } from './DateSeparator';
import { Conversation } from '@/hooks/useSupportSocket';

interface ChatWindowProps {
  activeConv?: Conversation;
  messages: Message[];
  onSendMessage: (text: string) => void;
  onTyping: (isTyping: boolean) => void;
  isLoading: boolean;
  onCloseConversation?: () => void;
  onReopenConversation?: () => void;
  isTyping?: boolean;
  onDeleteMessage?: (messageId: number) => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  activeConv,
  messages,
  onSendMessage,
  onTyping,
  isLoading,
  onCloseConversation,
  onReopenConversation,
  isTyping = false,
  onDeleteMessage,
}) => {
  const router = useRouter();
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleProfileClick = (userId: number) => {
    router.push(`/admin/users/${userId}`);
  };

  // Group messages by date for date separators
  const groupMessagesByDate = (messages: Message[]) => {
    const groups: Array<{ date: string; messages: Message[] }> = [];

    messages.forEach((message) => {
      const messageDate = dayjs(message.createdAt).startOf('day').format('YYYY-MM-DD');

      // Find if we already have a group for this date
      let existingGroup = groups.find(group => group.date === messageDate);

      if (!existingGroup) {
        existingGroup = { date: messageDate, messages: [] };
        groups.push(existingGroup);
      }

      existingGroup.messages.push(message);
    });

    return groups;
  };

  // Auto scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSend = () => {
    if (inputText.trim()) {
      onSendMessage(inputText.trim());
      setInputText('');
      onTyping(false);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);

    // Handle typing state
    onTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 2000);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!activeConv) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-gray-1 dark:bg-dark-2">
        <div className="text-6xl mb-4 grayscale opacity-30">💬</div>
        <h3 className="text-lg font-bold text-dark-4 dark:text-dark-6">
          Select a conversation to start chatting
        </h3>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-1 dark:bg-dark-2">
      {/* Chat Header */}
      <div className="flex items-center justify-between p-4 bg-white dark:bg-gray-dark border-b border-stroke dark:border-dark-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div
            className="h-10 w-10 rounded-full overflow-hidden bg-gray-2 dark:bg-dark-2 flex items-center justify-center border border-stroke dark:border-dark-3 relative cursor-pointer hover:opacity-80 transition"
            onClick={() => handleProfileClick(activeConv.user_id)}
          >
            {activeConv.user_avatar ? (
              <Image src={activeConv.user_avatar} alt={activeConv.user_name} fill className="object-cover" unoptimized />
            ) : (
              <span className="text-lg font-bold text-dark-4 dark:text-dark-6">
                {activeConv.user_name.charAt(0)}
              </span>
            )}
          </div>
          <div>
            <h3
              className="font-bold text-dark dark:text-white leading-none cursor-pointer hover:text-primary transition"
              onClick={() => handleProfileClick(activeConv.user_id)}
            >
              {activeConv.user_name}
            </h3>
            <span className={`text-[10px] ${isTyping ? 'text-green font-semibold italic animate-pulse' : 'text-dark-4 dark:text-dark-6'}`}>
              {isTyping ? 'typing...' : (activeConv.status === 'open' ? 'Active' : 'Archived')}
            </span>
          </div>
        </div>

        {onCloseConversation && activeConv.status === 'open' && (
          <button
            onClick={onCloseConversation}
            className="text-xs text-red hover:text-white border border-red hover:bg-red px-3 py-1.5 rounded-lg transition-colors font-medium"
          >
            Close Conversation
          </button>
        )}

        {onReopenConversation && activeConv.status === 'closed' && (
          <button
            onClick={onReopenConversation}
            className="text-xs text-primary hover:text-white border border-primary hover:bg-primary px-3 py-1.5 rounded-lg transition-colors font-medium"
          >
            Reopen Conversation
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-dark-4 dark:text-dark-6 text-sm">
            No messages yet. Send a message to start help.
          </div>
        ) : (
          groupMessagesByDate(messages).map((group, groupIndex) => (
            <React.Fragment key={group.date}>
              {/* Date Separator */}
              <DateSeparator date={group.date} />

              {/* Messages for this date */}
              {group.messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg.message}
                  senderRole={msg.senderRole}
                  createdAt={msg.createdAt}
                  isRead={msg.isRead}
                  userAvatar={activeConv.user_avatar}
                  userName={activeConv.user_name}
                  messageId={msg.id}
                  onDeleteMessage={onDeleteMessage}
                />
              ))}
            </React.Fragment>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-white dark:bg-gray-dark border-t border-stroke dark:border-dark-3">
        {activeConv.status === 'closed' ? (
          <div className="flex flex-col items-center justify-center p-4 bg-gray-1 dark:bg-dark-2 rounded-2xl border border-dashed border-stroke dark:border-dark-3">
            <span className="text-sm text-dark-4 dark:text-dark-6 mb-3 italic">
              This conversation is archived and read-only.
            </span>
            {onReopenConversation && (
              <button
                onClick={onReopenConversation}
                className="px-6 py-2 bg-primary text-white text-sm font-bold rounded-xl hover:bg-opacity-90 transition shadow-lg"
              >
                Re-open to Chat
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-end gap-2 bg-gray-1 dark:bg-dark-2 rounded-2xl p-2 border border-stroke dark:border-dark-3 focus-within:ring-1 focus-within:ring-primary transition">
            <textarea
              placeholder="Type your message..."
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={handleKeyPress}
              rows={1}
              className="flex-1 bg-transparent border-none py-1.5 px-3 text-sm focus:ring-0 outline-none resize-none max-h-32 custom-scrollbar text-dark dark:text-white"
            />
            <button
              onClick={handleSend}
              disabled={!inputText.trim()}
              className="flex items-center justify-center h-9 w-9 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50 disabled:grayscale transition"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
