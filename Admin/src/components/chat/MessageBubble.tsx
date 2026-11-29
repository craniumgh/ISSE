import React from 'react';
import Image from 'next/image';
import dayjs from 'dayjs';

export interface Message {
  id: number;
  convId: number;
  senderRole: "user" | "admin";
  message: string;
  createdAt: string;
  isRead: boolean;
}

interface MessageBubbleProps {
  message: string;
  senderRole: 'user' | 'admin';
  createdAt: string;
  isRead: boolean;
  userAvatar?: string;
  userName?: string;
  messageId?: number;
  onDeleteMessage?: (messageId: number) => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  senderRole,
  createdAt,
  isRead,
  userAvatar,
  userName,
  messageId,
  onDeleteMessage,
}) => {
  const isAdmin = senderRole === 'admin';

  return (
    <div className={`flex w-full mb-4 ${isAdmin ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[70%] ${isAdmin ? 'flex-row-reverse' : 'flex-row'} items-end gap-2`}>
        {!isAdmin && (
          <div className="flex-shrink-0 mb-1">
            <div className="h-8 w-8 rounded-full overflow-hidden bg-gray-2 dark:bg-dark-2 flex items-center justify-center border border-stroke dark:border-dark-3 relative">
              {userAvatar ? (
                <Image src={userAvatar} alt={userName || 'User'} fill className="object-cover" unoptimized />
              ) : (
                <span className="text-xs font-bold text-dark-4 dark:text-dark-6">
                  {userName?.charAt(0) || 'U'}
                </span>
              )}
            </div>
          </div>
        )}

        <div className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}>
          <div className="flex items-end gap-1">
            <div
              className={`px-4 py-2 rounded-2xl text-sm break-words shadow-sm ${isAdmin
                ? 'bg-primary text-white rounded-br-none'
                : 'bg-white dark:bg-gray-dark border border-stroke dark:border-dark-3 text-dark dark:text-white rounded-bl-none'
                }`}
            >
              {message.split('\n').map((line, index) => (
                <React.Fragment key={index}>
                  {line}
                  {index < message.split('\n').length - 1 && <br />}
                </React.Fragment>
              ))}
            </div>
            {isAdmin && messageId && onDeleteMessage && (
              <button
                onClick={() => onDeleteMessage(messageId)}
                className="flex-shrink-0 h-6 w-6 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-colors opacity-70 hover:opacity-100"
                title="Delete message"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1 mt-1 px-1">
            <span className="text-[10px] text-dark-4 dark:text-dark-6">
              {dayjs(createdAt).format('hh:mm A')}
            </span>
            {isAdmin && (
              <span className={`text-[10px] font-bold ${isRead ? 'text-blue-500' : 'text-dark-4'}`}>
                {isRead ? '✓✓' : '✓'}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
