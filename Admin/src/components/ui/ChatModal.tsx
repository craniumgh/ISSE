import { useEffect, useState, useRef, useCallback } from 'react';
import Image from 'next/image';
import { matchService, ChatMessage, ChatData } from '@/services/api/match.service';
import { BaseModal } from './BaseModal';

interface ChatModalProps {
    isOpen: boolean;
    onClose: () => void;
    mutualMatchId: number;
    user1Name: string;
    user2Name: string;
    user1Photo?: string | null;
    user2Photo?: string | null;
}

export function ChatModal({
    isOpen,
    onClose,
    mutualMatchId,
    user1Name,
    user2Name,
    user1Photo,
    user2Photo,
}: ChatModalProps) {
    const [chatData, setChatData] = useState<ChatData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pagination, setPagination] = useState({
        limit: 50,
        offset: 0,
    });
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);

    // Fetch chat messages
    const fetchChatMessages = useCallback(async (append = false) => {
        try {
            if (append) {
                setLoadingMore(true);
            } else {
                setLoading(true);
            }
            setError(null);

            const response = await matchService.getMutualMatchChats(mutualMatchId, {
                limit: pagination.limit,
                offset: append ? pagination.offset : 0,
            });

            if (response.success && response.data) {
                if (append && chatData) {
                    // Append older messages
                    setChatData({
                        ...response.data,
                        messages: [...chatData.messages, ...response.data.messages],
                    });
                } else {
                    setChatData(response.data);
                    // Scroll to bottom on initial load
                    setTimeout(() => {
                        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                }

                // Check if there are more messages
                setHasMore(response.data.messages.length === pagination.limit);
            } else {
                setError(response.message || 'Failed to fetch chat messages');
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred while fetching chat messages');
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [mutualMatchId, pagination, chatData]);

    // Load initial messages when modal opens
    useEffect(() => {
        if (isOpen) {
            fetchChatMessages();
        } else {
            // Reset state when modal closes
            setChatData(null);
            setPagination({ limit: 50, offset: 0 });
            setHasMore(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, mutualMatchId]);

    // Load more messages
    const handleLoadMore = () => {
        if (!loadingMore && hasMore && chatData) {
            setPagination((prev) => ({
                ...prev,
                offset: prev.offset + prev.limit,
            }));
            fetchChatMessages(true);
        }
    };

    // Format date for messages
    const formatMessageDate = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffInHours = Math.abs(now.getTime() - date.getTime()) / 36e5;

        if (diffInHours < 24) {
            return date.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
            });
        } else if (diffInHours < 48) {
            return `Yesterday ${date.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
            })}`;
        } else {
            return date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        }
    };

    return (
        <BaseModal
            isOpen={isOpen}
            onClose={onClose}
            showCloseButton={false}
            containerClassName="max-w-4xl h-[90vh] flex flex-col p-0"
        >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-stroke dark:border-dark-3 bg-gradient-to-r from-primary/5 to-primary/10 dark:from-primary/10 dark:to-primary/20 px-6 py-4">
                <div className="flex items-center gap-4">
                    <div className="flex items-center -space-x-3">
                        <div className="h-12 w-12 rounded-full border-2 border-white dark:border-gray-dark overflow-hidden bg-gray-2 dark:bg-dark-2 flex items-center justify-center relative">
                            {user1Photo ? (
                                <Image src={user1Photo} alt={user1Name} fill className="object-cover" unoptimized />
                            ) : (
                                <span className="text-lg font-bold text-dark-4 dark:text-dark-6">
                                    {user1Name.charAt(0)}
                                </span>
                            )}
                        </div>
                        <div className="h-12 w-12 rounded-full border-2 border-white dark:border-gray-dark overflow-hidden bg-gray-2 dark:bg-dark-2 flex items-center justify-center relative">
                            {user2Photo ? (
                                <Image src={user2Photo} alt={user2Name} fill className="object-cover" unoptimized />
                            ) : (
                                <span className="text-lg font-bold text-dark-4 dark:text-dark-6">
                                    {user2Name.charAt(0)}
                                </span>
                            )}
                        </div>
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-dark dark:text-white">
                            💬 Chat Conversation
                        </h3>
                        <p className="text-sm text-dark-4 dark:text-dark-6">
                            {user1Name} & {user2Name}
                        </p>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="rounded-full p-2 hover:bg-gray-2 dark:hover:bg-dark-2 transition"
                >
                    <svg
                        className="h-6 w-6 text-dark-4 dark:text-dark-6"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>

            {/* Chat Info */}
            {chatData?.mutual_match && (
                <div className="border-b border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-2 px-6 py-3">
                    <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-4">
                            <span className="text-dark-4 dark:text-dark-6">
                                Total Messages: <span className="font-bold text-dark dark:text-white">{chatData.total}</span>
                            </span>
                            <span className="text-dark-4 dark:text-dark-6">
                                Chat Status:{' '}
                                <span className={`font-bold ${chatData.mutual_match.chat_started ? 'text-green' : 'text-orange'}`}>
                                    {chatData.mutual_match.chat_started ? 'Active' : 'Not Started'}
                                </span>
                            </span>
                        </div>
                        <span className="text-dark-4 dark:text-dark-6">
                            Match ID: <span className="font-bold text-primary">#{mutualMatchId}</span>
                        </span>
                    </div>
                </div>
            )}

            {/* Messages Container */}
            <div
                ref={messagesContainerRef}
                className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-1/50 dark:bg-dark-2/50 custom-scrollbar"
            >
                {loading && !chatData ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="text-center">
                            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                            <p className="mt-4 text-dark-4 dark:text-dark-6">Loading messages...</p>
                        </div>
                    </div>
                ) : error ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="text-center">
                            <p className="text-red mb-4">{error}</p>
                            <button
                                onClick={() => fetchChatMessages()}
                                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark transition"
                            >
                                Retry
                            </button>
                        </div>
                    </div>
                ) : chatData && chatData.messages.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="text-center">
                            <div className="text-6xl mb-4">💬</div>
                            <p className="text-dark-4 dark:text-dark-6">No messages yet</p>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Load More Button */}
                        {hasMore && chatData && chatData.messages.length > 0 && (
                            <div className="text-center">
                                <button
                                    onClick={handleLoadMore}
                                    disabled={loadingMore}
                                    className="rounded-lg bg-gray-2 dark:bg-dark-3 px-4 py-2 text-xs font-medium text-dark dark:text-white hover:bg-gray-3 dark:hover:bg-dark-4 transition disabled:opacity-50"
                                >
                                    {loadingMore ? 'Loading...' : 'Load Older Messages'}
                                </button>
                            </div>
                        )}

                        {/* Messages List (Reversed to show newest at bottom) */}
                        {chatData?.messages.slice().reverse().map((message) => {
                            const isSender1 = message.sender_id === chatData.mutual_match.user1_id;
                            const senderPhoto = isSender1 ? user1Photo : user2Photo;
                            const senderName = message.sender_name;

                            return (
                                <div key={message.message_id} className="flex gap-3">
                                    {/* Avatar */}
                                    <div className="flex-shrink-0">
                                        <div className="h-10 w-10 rounded-full overflow-hidden bg-gray-2 dark:bg-dark-2 flex items-center justify-center border-2 border-white dark:border-gray-dark relative">
                                            {senderPhoto ? (
                                                <Image src={senderPhoto} alt={senderName} fill className="object-cover" unoptimized />
                                            ) : (
                                                <span className="text-sm font-bold text-dark-4 dark:text-dark-6">
                                                    {senderName.charAt(0)}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Message Content */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-baseline gap-2 mb-1">
                                            <span className="font-bold text-sm text-dark dark:text-white">
                                                {senderName}
                                            </span>
                                            <span className="text-xs text-dark-4 dark:text-dark-6">
                                                {formatMessageDate(message.sent_at)}
                                            </span>
                                            {message.is_read === 1 && (
                                                <span className="text-xs text-green">✓✓</span>
                                            )}
                                        </div>

                                        {/* Message Bubble */}
                                        <div className={`inline-block rounded-2xl px-4 py-2.5 ${isSender1
                                            ? 'bg-primary/10 text-dark dark:text-white'
                                            : 'bg-white dark:bg-gray-dark text-dark dark:text-white border border-stroke dark:border-dark-3'
                                            }`}>
                                            {message.message_type === 'text' ? (
                                                <p className="text-sm break-words">{message.message_text}</p>
                                            ) : message.media_url ? (
                                                <Image
                                                    src={message.media_url}
                                                    alt="Media"
                                                    width={320}
                                                    height={320}
                                                    className="rounded-lg"
                                                    unoptimized
                                                />
                                            ) : (
                                                <p className="text-sm text-dark-4 dark:text-dark-6 italic">
                                                    [Unsupported message type]
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        <div ref={messagesEndRef} />
                    </>
                )}
            </div>

            {/* Footer with Stats */}
            <div className="border-t border-stroke dark:border-dark-3 bg-white dark:bg-gray-dark px-6 py-4">
                <div className="flex items-center justify-between text-sm">
                    <div className="text-dark-4 dark:text-dark-6">
                        Showing {chatData?.messages.length || 0} of {chatData?.total || 0} messages
                    </div>
                    <button
                        onClick={onClose}
                        className="rounded-lg bg-gray-2 dark:bg-dark-2 px-4 py-2 text-sm font-medium text-dark dark:text-white hover:bg-gray-3 dark:hover:bg-dark-3 transition"
                    >
                        Close
                    </button>
                </div>
            </div>
        </BaseModal>
    );

}
