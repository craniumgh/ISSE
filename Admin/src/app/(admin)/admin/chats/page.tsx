'use client';

import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { matchService, MutualMatch, ChatData, ChatMessage } from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';

export default function ChatsPage() {
    return (
        <Suspense fallback={
            <div className="flex h-screen items-center justify-center">
                <div className="h-16 w-16 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            </div>
        }>
            <ChatsPageContent />
        </Suspense>
    );
}

function ChatsPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [matches, setMatches] = useState<MutualMatch[]>([]);
    const [selectedMatch, setSelectedMatch] = useState<MutualMatch | null>(null);
    const [chatData, setChatData] = useState<ChatData | null>(null);
    const [matchesLoading, setMatchesLoading] = useState(true);
    const [chatLoading, setChatLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [pagination, setPagination] = useState({
        limit: 50,
        offset: 0,
    });
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'info',
    });

    // Fetch all mutual matches
    const fetchMutualMatches = useCallback(async () => {
        try {
            setMatchesLoading(true);
            setError(null);

            const response = await matchService.getMutualMatches({ limit: 200, offset: 0 });

            if (response.success && response.data) {
                const fetchedMatches = response.data.matches || [];
                setMatches(fetchedMatches);

                // Auto-select match if matchId is in URL params
                const matchId = searchParams.get('matchId');
                if (matchId) {
                    const match = fetchedMatches.find((m: MutualMatch) => m.mutual_match_id === parseInt(matchId));
                    if (match) {
                        setSelectedMatch(match);
                    } else if (fetchedMatches.length > 0 && !selectedMatch) {
                        setSelectedMatch(fetchedMatches[0]);
                    }
                } else if (fetchedMatches.length > 0 && !selectedMatch) {
                    setSelectedMatch(fetchedMatches[0]);
                }
            } else {
                setError(response.message || 'Failed to fetch mutual matches');
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred while fetching mutual matches');
        } finally {
            setMatchesLoading(false);
        }
    }, [searchParams, selectedMatch]);

    // Fetch chat messages for selected match
    const fetchChatMessages = useCallback(async (append = false) => {
        if (!selectedMatch) return;

        try {
            if (append) {
                setLoadingMore(true);
            } else {
                setChatLoading(true);
            }

            const response = await matchService.getMutualMatchChats(selectedMatch.mutual_match_id, {
                limit: pagination.limit,
                offset: append ? pagination.offset : 0,
            });

            if (response.success && response.data) {
                if (append && chatData) {
                    setChatData({
                        ...response.data,
                        messages: [...chatData.messages, ...response.data.messages],
                    });
                } else {
                    setChatData(response.data);
                    setTimeout(() => {
                        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                }

                setHasMore(response.data.messages.length === pagination.limit);
            }
        } catch (err: any) {
            setToast({
                open: true,
                message: err.message || 'Failed to fetch chat messages',
                type: 'error',
            });
        } finally {
            setChatLoading(false);
            setLoadingMore(false);
        }
    }, [selectedMatch, pagination, chatData]);

    // Load matches on mount
    useEffect(() => {
        fetchMutualMatches();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Load chat when match is selected
    useEffect(() => {
        if (selectedMatch) {
            setPagination({ limit: 50, offset: 0 });
            setHasMore(true);
            setChatData(null);
            fetchChatMessages();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedMatch]);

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

    // Format date
    const formatDate = (dateString: string | null | undefined) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';
        
        const now = new Date();
        const diffInHours = Math.abs(now.getTime() - date.getTime()) / 36e5;

        if (diffInHours < 24) {
            return date.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
            });
        } else if (diffInHours < 48) {
            return `Yesterday`;
        } else {
            return date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
            });
        }
    };

    const formatMessageDate = (dateString: string | null | undefined) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';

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

    // Filter matches by search
    const filteredMatches = (matches || []).filter(match => {
        const query = searchQuery.toLowerCase();
        const name1 = (match.user1_name || '').toLowerCase();
        const name2 = (match.user2_name || '').toLowerCase();
        return name1.includes(query) || name2.includes(query);
    });

    return (
        <>
            <Breadcrumb pageName="💬 Chat Management" />

            <div className="rounded-2xl border border-stroke bg-white shadow-lg dark:border-dark-3 dark:bg-gray-dark overflow-hidden">
                <div className="flex h-[calc(100vh-180px)] min-h-[700px]">
                    {/* Left Panel - Matches List */}
                    <div className="w-full md:w-[380px] border-r border-stroke dark:border-dark-3 flex flex-col">
                        {/* Header */}
                        <div className="p-6 border-b border-stroke dark:border-dark-3 bg-gradient-to-br from-primary/5 via-primary/3 to-transparent dark:from-primary/10 dark:via-primary/5">
                            <h2 className="text-xl font-bold text-dark dark:text-white mb-1">
                                Mutual Matches
                            </h2>
                            <p className="text-sm text-dark-4 dark:text-dark-6 mb-4">
                                {filteredMatches.length} active conversation{filteredMatches.length !== 1 ? 's' : ''}
                            </p>

                            {/* Search */}
                            <div className="relative">
                                <svg
                                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-dark-4 dark:text-dark-6"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input
                                    type="search"
                                    placeholder="Search conversations..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full rounded-xl border border-stroke bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-dark-3 dark:bg-dark-2 dark:text-white transition-all"
                                />
                            </div>
                        </div>

                        {/* Matches List */}
                        <div className="flex-1 overflow-y-auto bg-gray-1 dark:bg-dark-2">
                            {matchesLoading ? (
                                <div className="flex items-center justify-center h-full">
                                    <div className="text-center">
                                        <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                                        <p className="mt-3 text-sm font-medium text-dark-4 dark:text-dark-6">Loading conversations...</p>
                                    </div>
                                </div>
                            ) : error ? (
                                <div className="p-6 text-center">
                                    <div className="text-4xl mb-3">⚠️</div>
                                    <p className="text-sm text-red font-medium mb-3">{error}</p>
                                    <button
                                        onClick={fetchMutualMatches}
                                        className="text-sm text-primary font-medium hover:underline"
                                    >
                                        Try Again
                                    </button>
                                </div>
                            ) : filteredMatches.length === 0 ? (
                                <div className="flex items-center justify-center h-full">
                                    <div className="text-center px-6">
                                        <div className="text-5xl mb-3">💬</div>
                                        <p className="text-base font-semibold text-dark dark:text-white mb-1">No conversations found</p>
                                        <p className="text-sm text-dark-4 dark:text-dark-6">Try adjusting your search</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="p-2">
                                    {filteredMatches.map((match) => (
                                        <button
                                            key={match.mutual_match_id}
                                            onClick={() => setSelectedMatch(match)}
                                            className={`w-full p-4 rounded-xl mb-2 hover:bg-white dark:hover:bg-gray-dark transition-all text-left group ${selectedMatch?.mutual_match_id === match.mutual_match_id
                                                ? 'bg-white dark:bg-gray-dark shadow-md ring-2 ring-primary/20'
                                                : 'bg-transparent'
                                                }`}
                                        >
                                            <div className="flex items-start gap-3">
                                                {/* Avatars */}
                                                <div className="flex items-center -space-x-2 flex-shrink-0">
                                                    <div className="h-11 w-11 rounded-full border-2 border-white dark:border-gray-dark overflow-hidden bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center shadow-sm relative">
                                                        {match.user1_profile_pic ? (
                                                            <Image src={match.user1_profile_pic} alt={match.user1_name || 'User'} fill className="object-cover" unoptimized />
                                                        ) : (
                                                            <span className="text-sm font-bold text-primary">
                                                                {(match.user1_name || 'U').charAt(0)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="h-11 w-11 rounded-full border-2 border-white dark:border-gray-dark overflow-hidden bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center shadow-sm relative">
                                                        {match.user2_profile_pic ? (
                                                            <Image src={match.user2_profile_pic} alt={match.user2_name || 'User'} fill className="object-cover" unoptimized />
                                                        ) : (
                                                            <span className="text-sm font-bold text-primary">
                                                                {(match.user2_name || 'U').charAt(0)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Info */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-baseline justify-between gap-2 mb-1.5">
                                                        <h4 className="font-bold text-sm text-dark dark:text-white truncate group-hover:text-primary transition-colors">
                                                            {match.user1_name} & {match.user2_name}
                                                        </h4>
                                                        {match.last_message_at && (
                                                            <span className="text-xs text-dark-4 dark:text-dark-6 flex-shrink-0 font-medium">
                                                                {formatDate(match.last_message_at)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2">
                                                            <span className={`inline-flex items-center gap-1 text-xs font-medium ${match.chat_enabled ? 'text-green' : 'text-dark-4 dark:text-dark-6'
                                                                }`}>
                                                                <span className={`h-1.5 w-1.5 rounded-full ${match.chat_enabled ? 'bg-green' : 'bg-dark-4'}`}></span>
                                                                {match.chat_enabled ? 'Active' : 'Inactive'}
                                                            </span>
                                                        </div>
                                                        <span className="text-xs text-dark-4 dark:text-dark-6 font-mono">
                                                            #{match.mutual_match_id}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Panel - Chat Messages */}
                    <div className="flex-1 flex flex-col min-w-0">
                        {!selectedMatch ? (
                            <div className="flex items-center justify-center h-full bg-gradient-to-br from-gray-1/50 to-transparent dark:from-dark-2/50">
                                <div className="text-center px-6">
                                    <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-br from-primary/10 to-primary/5 mb-6">
                                        <svg className="w-12 h-12 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                        </svg>
                                    </div>
                                    <h3 className="text-2xl font-bold text-dark dark:text-white mb-2">
                                        Select a Conversation
                                    </h3>
                                    <p className="text-sm text-dark-4 dark:text-dark-6 max-w-sm">
                                        Choose a match from the left panel to view their complete chat history
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Chat Header */}
                                <div className="border-b border-stroke dark:border-dark-3 bg-white dark:bg-gray-dark px-6 py-5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className="flex items-center -space-x-3">
                                                <div className="h-12 w-12 rounded-full border-3 border-white dark:border-gray-dark overflow-hidden bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center shadow-lg ring-2 ring-primary/10 relative">
                                                    {selectedMatch.user1_profile_pic ? (
                                                        <Image src={selectedMatch.user1_profile_pic} alt={selectedMatch.user1_name || 'User'} fill className="object-cover" unoptimized />
                                                    ) : (
                                                        <span className="text-lg font-bold text-primary">
                                                            {(selectedMatch.user1_name || 'U').charAt(0)}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="h-12 w-12 rounded-full border-3 border-white dark:border-gray-dark overflow-hidden bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center shadow-lg ring-2 ring-primary/10 relative">
                                                    {selectedMatch.user2_profile_pic ? (
                                                        <Image src={selectedMatch.user2_profile_pic} alt={selectedMatch.user2_name || 'User'} fill className="object-cover" unoptimized />
                                                    ) : (
                                                        <span className="text-lg font-bold text-primary">
                                                            {(selectedMatch.user2_name || 'U').charAt(0)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-bold text-dark dark:text-white">
                                                    {selectedMatch.user1_name || 'User 1'} <span className="text-dark-4 dark:text-dark-6">&</span> {selectedMatch.user2_name || 'User 2'}
                                                </h3>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-dark-4 dark:text-dark-6">
                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                                                        </svg>
                                                        Match ID: #{selectedMatch.mutual_match_id}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        {chatData && (
                                            <div className="text-right">
                                                <div className="text-lg font-bold text-dark dark:text-white">
                                                    {chatData.total}
                                                </div>
                                                <div className="text-xs text-dark-4 dark:text-dark-6 font-medium">
                                                    {chatData.total === 1 ? 'Message' : 'Messages'}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Messages Area */}
                                <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-gradient-to-b from-gray-1/30 to-transparent dark:from-dark-2/30">
                                    {chatLoading ? (
                                        <div className="flex items-center justify-center h-full">
                                            <div className="text-center">
                                                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                                                <p className="mt-4 text-sm font-medium text-dark-4 dark:text-dark-6">Loading messages...</p>
                                            </div>
                                        </div>
                                    ) : chatData && chatData.messages.length === 0 ? (
                                        <div className="flex items-center justify-center h-full">
                                            <div className="text-center">
                                                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gray-2 dark:bg-dark-2 mb-4">
                                                    <svg className="w-10 h-10 text-dark-4 dark:text-dark-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                                    </svg>
                                                </div>
                                                <p className="text-base font-semibold text-dark dark:text-white mb-1">No messages yet</p>
                                                <p className="text-sm text-dark-4 dark:text-dark-6">
                                                    This conversation hasn&apos;t started
                                                </p>
                                            </div>
                                        </div>
                                    ) : chatData ? (
                                        <>
                                            {/* Load More Button */}
                                            {hasMore && (
                                                <div className="text-center pb-2">
                                                    <button
                                                        onClick={handleLoadMore}
                                                        disabled={loadingMore}
                                                        className="rounded-xl bg-white dark:bg-gray-dark border border-stroke dark:border-dark-3 px-5 py-2.5 text-sm font-medium text-dark dark:text-white hover:bg-gray-1 dark:hover:bg-dark-2 transition-all shadow-sm disabled:opacity-50"
                                                    >
                                                        {loadingMore ? (
                                                            <span className="flex items-center gap-2">
                                                                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-solid border-primary border-r-transparent"></span>
                                                                Loading...
                                                            </span>
                                                        ) : (
                                                            'Load Older Messages'
                                                        )}
                                                    </button>
                                                </div>
                                            )}

                                            {/* Messages */}
                                            {chatData.messages.slice().reverse().map((message, index, arr) => {
                                                const isSender1 = message.sender_id === selectedMatch.user1_id;
                                                const senderPhoto = isSender1 ? selectedMatch.user1_profile_pic : selectedMatch.user2_profile_pic;
                                                const senderName = message.sender_name || (isSender1 ? (selectedMatch.user1_name || 'User 1') : (selectedMatch.user2_name || 'User 2'));
                                                const prevMessage = arr[index - 1];
                                                const showAvatar = !prevMessage || prevMessage.sender_id !== message.sender_id;

                                                return (
                                                    <div key={message.message_id} className={`flex items-end gap-2 mb-3 ${isSender1 ? 'justify-start' : 'justify-end'}`}>
                                                        {/* Left Side - User 1 */}
                                                        {isSender1 ? (
                                                            <>
                                                                {/* Avatar */}
                                                                <div className="flex-shrink-0 w-8">
                                                                    {showAvatar && (
                                                                        <div className="h-8 w-8 rounded-full overflow-hidden bg-gradient-to-br from-blue-500/20 to-blue-400/10 flex items-center justify-center shadow-sm relative">
                                                                            {senderPhoto ? (
                                                                                <Image src={senderPhoto} alt={senderName} fill className="object-cover" unoptimized />
                                                                            ) : (
                                                                                <span className="text-xs font-bold text-blue-600">
                                                                                    {senderName.charAt(0)}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Message Content */}
                                                                <div className="flex flex-col items-start max-w-[70%]">
                                                                    {showAvatar && (
                                                                        <span className="text-xs font-medium text-dark-4 dark:text-dark-6 mb-1 px-1">
                                                                            {senderName}
                                                                        </span>
                                                                    )}

                                                                    <div className="bg-white dark:bg-gray-dark border border-stroke dark:border-dark-3 rounded-2xl rounded-bl-md px-3.5 py-2.5 shadow-sm">
                                                                        {message.message_type === 'text' ? (
                                                                            <p className="text-sm leading-relaxed text-dark dark:text-white break-words">
                                                                                {message.message_text}
                                                                            </p>
                                                                        ) : message.media_url ? (
                                                                            <Image src={message.media_url} alt="Media" width={300} height={300} className="rounded-lg" unoptimized />
                                                                        ) : (
                                                                            <p className="text-sm text-dark-4 dark:text-dark-6 italic">[Unsupported]</p>
                                                                        )}
                                                                        <div className="flex items-center gap-1.5 mt-1">
                                                                            <span className="text-[10px] text-dark-4 dark:text-dark-6">
                                                                                {formatMessageDate(message.sent_at)}
                                                                            </span>
                                                                            {message.is_read === 1 && (
                                                                                <span className="text-[10px] text-green">✓✓</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <>
                                                                {/* Message Content - Right Side */}
                                                                <div className="flex flex-col items-end max-w-[70%]">
                                                                    {showAvatar && (
                                                                        <span className="text-xs font-medium text-dark-4 dark:text-dark-6 mb-1 px-1">
                                                                            {senderName}
                                                                        </span>
                                                                    )}

                                                                    <div className="bg-gradient-to-br from-primary to-primary-dark rounded-2xl rounded-br-md px-3.5 py-2.5 shadow-md">
                                                                        {message.message_type === 'text' ? (
                                                                            <p className="text-sm leading-relaxed text-white break-words">
                                                                                {message.message_text}
                                                                            </p>
                                                                        ) : message.media_url ? (
                                                                            <Image src={message.media_url} alt="Media" width={300} height={300} className="rounded-lg" unoptimized />
                                                                        ) : (
                                                                            <p className="text-sm text-white/90 italic">[Unsupported]</p>
                                                                        )}
                                                                        <div className="flex items-center justify-end gap-1.5 mt-1">
                                                                            <span className="text-[10px] text-white/90">
                                                                                {formatMessageDate(message.sent_at)}
                                                                            </span>
                                                                            {message.is_read === 1 && (
                                                                                <span className="text-[10px] text-white/90">✓✓</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {/* Avatar - Right Side */}
                                                                <div className="flex-shrink-0 w-8">
                                                                    {showAvatar && (
                                                                        <div className="h-8 w-8 rounded-full overflow-hidden bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center shadow-sm relative">
                                                                            {senderPhoto ? (
                                                                                <Image src={senderPhoto} alt={senderName} fill className="object-cover" unoptimized />
                                                                            ) : (
                                                                                <span className="text-xs font-bold text-primary">
                                                                                    {senderName.charAt(0)}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>
                                                );
                                            })}

                                            <div ref={messagesEndRef} />
                                        </>
                                    ) : null}
                                </div>

                                {/* Footer Stats */}
                                {chatData && (
                                    <div className="border-t border-stroke dark:border-dark-3 bg-white dark:bg-gray-dark px-6 py-3">
                                        <div className="flex items-center justify-between text-sm">
                                            <div className="text-dark-4 dark:text-dark-6">
                                                Showing <span className="font-semibold text-dark dark:text-white">{chatData.messages.length}</span> of <span className="font-semibold text-dark dark:text-white">{chatData.total}</span> messages
                                            </div>
                                            {chatData.mutual_match.chat_started === 1 && (
                                                <div className="flex items-center gap-1.5 text-green">
                                                    <span className="h-2 w-2 rounded-full bg-green animate-pulse"></span>
                                                    <span className="text-xs font-medium">Chat Active</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>

            <Toast
                open={toast.open}
                message={toast.message}
                type={toast.type}
                onClose={() => setToast({ ...toast, open: false })}
            />
        </>
    );
}
