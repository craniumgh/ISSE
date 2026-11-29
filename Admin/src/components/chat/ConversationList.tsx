import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Conversation } from '@/hooks/useSupportSocket';

dayjs.extend(relativeTime);

interface ConversationListProps {
  conversations: Conversation[];
  activeConvId: number | null;
  onSelect: (convId: number) => void;
  onNewChat: () => void;
  typingUsers: Record<number, boolean>;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  activeConvId,
  onSelect,
  onNewChat,
  typingUsers,
}) => {
  const router = useRouter();
  const [search, setSearch] = useState('');

  const handleProfileClick = (e: React.MouseEvent, userId: number) => {
    e.stopPropagation(); // Prevent triggering conversation selection
    router.push(`/admin/users/${userId}`);
  };

  const filtered = conversations.filter((c) =>
    c.user_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full border-r border-stroke dark:border-dark-3 bg-white dark:bg-gray-dark">
      {/* Search Header */}
      <div className="p-4 border-b border-stroke dark:border-dark-3">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-dark dark:text-white">Chat Support</h2>
          <button
            onClick={onNewChat}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white text-xs font-bold rounded-lg hover:bg-opacity-90 transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            New Chat
          </button>
        </div>
        <div className="relative">
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-2 dark:bg-dark-2 border-none rounded-xl py-2 px-4 text-sm focus:ring-1 focus:ring-primary outline-none transition"
          />
          <svg
            className="absolute right-3 top-2.5 h-4 w-4 text-dark-4 dark:text-dark-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-dark-4 dark:text-dark-6 text-sm">
            No conversations found
          </div>
        ) : (
          filtered.map((conv) => {
            const isActive = activeConvId === conv.conversation_id;
            const isTyping = typingUsers[conv.conversation_id];

            return (
              <div
                key={conv.conversation_id}
                onClick={() => onSelect(conv.conversation_id)}
                className={`flex items-center gap-4 p-4 cursor-pointer hover:bg-gray-2 dark:hover:bg-dark-2 transition border-b border-stroke/50 dark:border-dark-3/50 ${isActive ? 'bg-primary/5 dark:bg-primary/10 border-l-4 border-l-primary' : ''
                  }`}
              >
                {/* Avatar */}
                <div
                  className="flex-shrink-0 relative"
                >
                  <div className="h-12 w-12 rounded-full overflow-hidden bg-gray-2 dark:bg-dark-2 flex items-center justify-center border border-stroke dark:border-dark-3 relative">
                    {conv.user_avatar ? (
                      <Image src={conv.user_avatar} alt={conv.user_name} fill className="object-cover" unoptimized />
                    ) : (
                      <span className="text-xl font-bold text-dark-4 dark:text-dark-6">
                        {conv.user_name.charAt(0)}
                      </span>
                    )}
                  </div>
                  {/* Status dot could go here */}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3
                      className="font-bold text-sm text-dark dark:text-white truncate"
                    >
                      {conv.user_name}
                    </h3>
                    <span className="text-[10px] text-dark-4 dark:text-dark-6 whitespace-nowrap">
                      {dayjs(conv.last_message_at).fromNow(true)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className={`text-xs truncate ${conv.unread_count > 0 ? 'text-dark dark:text-white font-semibold' : 'text-dark-4 dark:text-dark-6'}`}>
                      {isTyping ? (
                        <span className="text-green font-semibold italic">typing...</span>
                      ) : (
                        <>
                          {conv.last_sender_role === 'admin' ? 'You: ' : ''}
                          {conv.last_message}
                        </>
                      )}
                    </p>
                    {conv.unread_count > 0 && (
                      <span className="flex-shrink-0 h-4 w-4 bg-primary text-white text-[10px] flex items-center justify-center rounded-full ml-2">
                        {conv.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
