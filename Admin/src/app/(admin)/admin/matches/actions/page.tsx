'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import {
    matchService,
    MatchAction,
    UserManualMatchAction,
    SearchAction,
    MatchActionsFilters,
    UserManualMatchActionsFilters,
    SearchActionsFilters,
    MatchStatistics,
    StatisticsFilters
} from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';
import { Pagination } from '@/components/ui/Pagination';
import { FiTrendingUp, FiThumbsUp, FiThumbsDown, FiTarget, FiActivity, FiArrowRight } from 'react-icons/fi';

type TabType = 'ai' | 'bonus' | 'manual';

export default function MatchActionsPage() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<TabType>('manual');
    const [aiActions, setAiActions] = useState<MatchAction[]>([]);
    const [bonusActions, setBonusActions] = useState<UserManualMatchAction[]>([]);
    const [manualSearchActions, setManualSearchActions] = useState<SearchAction[]>([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [filters, setFilters] = useState<MatchActionsFilters | UserManualMatchActionsFilters>({
        limit: 20,
        offset: 0,
    });
    const [actionTypeFilter, setActionTypeFilter] = useState<string>('all');
    const [batchFilter, setBatchFilter] = useState<number | 'all'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [stats, setStats] = useState<MatchStatistics | null>(null);
    const [statsLoading, setStatsLoading] = useState(true);

    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'info',
    });

    // Fetch AI match actions
    const fetchAiMatchActions = useCallback(async () => {
        try {
            setLoading(true);

            const params: MatchActionsFilters = {
                limit: filters.limit,
                offset: filters.offset,
                start_date: '2026-04-23'
            };

            if (actionTypeFilter !== 'all') {
                params.action_type = actionTypeFilter;
            }

            if (batchFilter !== 'all') {
                params.batch_number = batchFilter;
            }

            const response = await matchService.getMatchActions(params);

            if (response.success && response.data) {
                setAiActions(response.data.actions);
                setTotal(response.data.total);
            } else {
                setToast({
                    open: true,
                    message: response.message || 'Failed to fetch AI match actions',
                    type: 'error',
                });
            }
        } catch (err: any) {
            setToast({
                open: true,
                message: err.message || 'An error occurred while fetching AI match actions',
                type: 'error',
            });
        } finally {
            setLoading(false);
        }
    }, [filters, actionTypeFilter, batchFilter]);

    // Fetch Matchmaker Picks actions (manual matches table)
    const fetchBonusMatchActions = useCallback(async () => {
        try {
            setLoading(true);

            const params: UserManualMatchActionsFilters = {
                limit: filters.limit,
                offset: filters.offset,
                start_date: '2026-04-23'
            };

            if (actionTypeFilter !== 'all') {
                params.action_type = actionTypeFilter;
            }

            if (batchFilter !== 'all') {
                params.batch_number = batchFilter;
            }

            const response = await matchService.getUserManualMatchActions(params);

            if (response.success && response.data) {
                setBonusActions(response.data.actions);
                setTotal(response.data.total);
            } else {
                setToast({
                    open: true,
                    message: response.message || 'Failed to fetch Matchmaker Picks actions',
                    type: 'error',
                });
            }
        } catch (err: any) {
            setToast({
                open: true,
                message: err.message || 'An error occurred while fetching Matchmaker Picks actions',
                type: 'error',
            });
        } finally {
            setLoading(false);
        }
    }, [filters, actionTypeFilter, batchFilter]);

    // Fetch manual search actions (search actions table)
    const fetchManualSearchActions = useCallback(async () => {
        try {
            setLoading(true);

            const params: SearchActionsFilters = {
                limit: filters.limit,
                offset: filters.offset,
                start_date: '2026-04-23'
            };

            if (actionTypeFilter !== 'all') {
                params.action_type = actionTypeFilter;
            }

            if (batchFilter !== 'all') {
                params.batch_number = batchFilter;
            }

            const response = await matchService.getSearchActions(params);

            if (response.success && response.data) {
                setManualSearchActions(response.data.actions);
                setTotal(response.data.total);
            } else {
                setToast({
                    open: true,
                    message: response.message || 'Failed to fetch manual search actions',
                    type: 'error',
                });
            }
        } catch (err: any) {
            setToast({
                open: true,
                message: err.message || 'An error occurred while fetching manual search actions',
                type: 'error',
            });
        } finally {
            setLoading(false);
        }
    }, [filters, actionTypeFilter, batchFilter]);

    // Fetch match statistics
    const fetchStats = useCallback(async () => {
        try {
            setStatsLoading(true);
            const params: StatisticsFilters = {
                start_date: '2026-04-23'
            };

            if (batchFilter !== 'all') {
                params.batch_number = batchFilter;
            }

            const response = await matchService.getMatchStatistics(params);
            if (response.success && response.data) {
                setStats(response.data);
            }
        } catch (err) {
            console.error("Failed to fetch match statistics", err);
        } finally {
            setStatsLoading(false);
        }
    }, [batchFilter]);

    // Fetch data based on active tab
    useEffect(() => {
        if (activeTab === 'ai') {
            fetchAiMatchActions();
        } else if (activeTab === 'bonus') {
            fetchBonusMatchActions();
        } else {
            fetchManualSearchActions();
        }
        fetchStats();
    }, [activeTab, fetchAiMatchActions, fetchBonusMatchActions, fetchManualSearchActions, fetchStats, batchFilter]);

    // Handle tab change
    const handleTabChange = (tab: TabType) => {
        setActiveTab(tab);
        setFilters({ limit: 20, offset: 0 });
        setActionTypeFilter('all');
        setBatchFilter('all');
        setSearchQuery('');
    };

    // Handle pagination
    const handlePageChange = (page: number) => {
        setFilters(prev => ({
            ...prev,
            offset: (page - 1) * (prev.limit || 20),
        }));
    };

    // Format date
    const formatDate = (dateString: string) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    // Get current actions based on active tab
    const currentActions: Array<MatchAction | UserManualMatchAction | SearchAction> =
        activeTab === 'ai'
            ? aiActions
            : activeTab === 'bonus'
                ? bonusActions
                : manualSearchActions;

    // Filter actions by search
    const filteredActions = currentActions.filter(action =>
        (action.action_taker_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
        (action.recipient_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
        (action.action_taker_email?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
        (action.recipient_email?.toLowerCase() || '').includes(searchQuery.toLowerCase())
    );

    const currentPage = Math.floor((filters.offset || 0) / (filters.limit || 20)) + 1;
    const totalPages = Math.ceil(total / (filters.limit || 20));

    // Render action card (works for both AI and Manual actions)
    const renderActionCard = (action: MatchAction | UserManualMatchAction | SearchAction) => {
        const isAiAction = 'match_id' in action;
        const isBonusAction = 'manual_match_id' in action;

        const actionIdLabel = isAiAction
            ? `AI Match #${(action as MatchAction).match_id}`
            : isBonusAction
                ? `Legacy Matchmaker Pick #${(action as UserManualMatchAction).manual_match_id}`
                : `Matchmaker Picker Action #${action.action_id}`;

        const compatibilityScore = isAiAction ? `${(action as MatchAction).compatibility_score}%` : 'N/A';
        const combinedScore = isAiAction ? `${(action as MatchAction).combined_score}%` : 'N/A';

        return (
            <div
                key={action.action_id}
                className="group rounded-2xl border border-stroke dark:border-dark-3 bg-white dark:bg-gray-dark hover:border-primary/30 hover:shadow-lg transition-all duration-300 p-6"
            >
                <div className="flex flex-col lg:flex-row items-center gap-6">
                    {/* Action Taker */}
                    <div className="flex items-center gap-4 flex-1 w-full lg:w-auto">
                        <div className="h-16 w-16 rounded-2xl overflow-hidden bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center flex-shrink-0 ring-4 ring-gray-2 dark:ring-dark-2 shadow-sm relative group-hover:scale-105 transition-transform">
                            {action.action_taker_photo ? (
                                <Image src={action.action_taker_photo} alt={action.action_taker_name} fill className="object-cover" unoptimized />
                            ) : (
                                <span className="text-xl font-black text-primary">
                                    {action.action_taker_name?.charAt(0) || '?'}
                                </span>
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-black text-base text-dark dark:text-white truncate">
                                    {action.action_taker_name}
                                </h4>
                                <span className="px-2 py-0.5 rounded-md bg-gray-2 dark:bg-dark-2 text-[10px] font-bold text-dark-5 uppercase">Taker</span>
                            </div>
                            <p className="text-xs text-dark-4 dark:text-dark-6 truncate font-medium mb-1">
                                {action.action_taker_email}
                            </p>
                            <div className="flex items-center gap-2 text-[10px] text-dark-5 dark:text-dark-7 font-bold">
                                <span>📍 {action.action_taker_city}</span>
                                <span className="h-1 w-1 rounded-full bg-stroke dark:bg-dark-3"></span>
                                <span>🎂 {action.action_taker_age} yrs</span>
                            </div>
                        </div>
                    </div>

                    {/* Action Flow Visualizer */}
                    <div className="flex flex-col items-center justify-center px-4 py-2 bg-gray-2/50 dark:bg-dark-2/50 rounded-2xl min-w-[140px]">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-full mb-2 ${action.action_type === 'accept'
                            ? 'bg-green text-white shadow-lg shadow-green/20'
                            : 'bg-red text-white shadow-lg shadow-red/20'
                            }`}>
                            {action.action_type === 'accept' ? <FiThumbsUp /> : <FiThumbsDown />}
                        </div>
                        <div className={`text-[10px] font-black uppercase tracking-widest ${action.action_type === 'accept' ? 'text-green' : 'text-red'}`}>
                            {action.action_type === 'accept' ? 'LIKED' : 'DISLIKED'}
                        </div>
                        <div className="text-[10px] text-dark-5 dark:text-dark-6 mt-1 font-bold">
                            {formatDate(action.action_date)}
                        </div>
                    </div>

                    {/* Recipient */}
                    <div className="flex items-center gap-4 flex-1 w-full lg:w-auto text-right flex-row-reverse">
                        <div className="h-16 w-16 rounded-2xl overflow-hidden bg-gradient-to-br from-blue-500/20 to-blue-400/10 flex items-center justify-center flex-shrink-0 ring-4 ring-gray-2 dark:ring-dark-2 shadow-sm relative group-hover:scale-105 transition-transform">
                            {action.recipient_photo ? (
                                <Image src={action.recipient_photo} alt={action.recipient_name} fill className="object-cover" unoptimized />
                            ) : (
                                <span className="text-xl font-black text-blue-600">
                                    {action.recipient_name?.charAt(0) || '?'}
                                </span>
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 justify-end mb-1">
                                <span className="px-2 py-0.5 rounded-md bg-gray-2 dark:bg-dark-2 text-[10px] font-bold text-dark-5 uppercase">Recipient</span>
                                <h4 className="font-black text-base text-dark dark:text-white truncate">
                                    {action.recipient_name}
                                </h4>
                            </div>
                            <p className="text-xs text-dark-4 dark:text-dark-6 truncate font-medium mb-1">
                                {action.recipient_email}
                            </p>
                            <div className="flex items-center gap-2 justify-end text-[10px] text-dark-5 dark:text-dark-7 font-bold">
                                <span>🎂 {action.recipient_age} yrs</span>
                                <span className="h-1 w-1 rounded-full bg-stroke dark:bg-dark-3"></span>
                                <span>📍 {action.recipient_city}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Status Bar */}
                <div className="mt-6 pt-4 border-t border-stroke dark:border-dark-3 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="px-3 py-1 rounded-lg bg-gray-2 dark:bg-dark-2 border border-stroke dark:border-strokedark">
                            <span className="text-[10px] font-bold text-dark-5 dark:text-dark-6 uppercase mr-2 tracking-wider">Source:</span>
                            <span className="text-[10px] font-black text-dark dark:text-white uppercase">{actionIdLabel}</span>
                        </div>
                        {isAiAction && (
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-1.5">
                                    <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse"></div>
                                    <span className="text-[10px] font-bold text-dark-5 dark:text-dark-6 uppercase">Comp:</span>
                                    <span className="text-[10px] font-black text-primary">{compatibilityScore}</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Response Interaction */}
                    <div className="flex items-center gap-2">
                        {action.recipient_response ? (
                            <div className="flex items-center gap-2">
                                <div className={`flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-black uppercase tracking-widest shadow-sm ${action.recipient_response === 'accept'
                                    ? 'bg-green/10 text-green border border-green/20'
                                    : 'bg-orange/10 text-orange border border-orange/20'
                                    }`}>
                                    {action.recipient_response === 'accept' ? '💖 Liked back' : '○ Responded'}
                                </div>
                                {action.mutual_match_id && (
                                    <div className="flex items-center gap-2 rounded-xl bg-primary text-white px-4 py-1.5 text-xs font-black uppercase tracking-widest shadow-lg shadow-primary/20 animate-bounce">
                                        💖 Mutual Match #{action.mutual_match_id}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 rounded-xl bg-gray-2 dark:bg-dark-2 text-dark-4 dark:text-dark-6 px-4 py-1.5 text-xs font-black uppercase tracking-widest border border-stroke dark:border-dark-3 opacity-60">
                                ⏳ Awaiting Response
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <>
            <Breadcrumb pageName="🎯 User Likes / Dislikes" />

            {/* Analytics Header Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                {/* Total Activity Stat */}
                <div className="bg-white dark:bg-gray-dark p-6 rounded-2xl border border-stroke dark:border-dark-3 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-4">
                        <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary text-xl">
                            <FiActivity />
                        </div>
                        <span className="text-[10px] font-bold text-primary uppercase tracking-widest bg-primary/5 px-2 py-1 rounded">Live</span>
                    </div>
                    <p className="text-sm font-medium text-dark-5 dark:text-dark-6 mb-1">Total Interactions</p>
                    <h3 className="text-2xl font-black text-dark dark:text-white">
                        {statsLoading ? '...' : ((stats?.total_likes || 0) + (stats?.total_dislikes || 0)).toLocaleString()}
                    </h3>
                    <div className="mt-4 flex items-center gap-1 text-xs text-green font-bold">
                        <FiTrendingUp />
                        <span>High Volume</span>
                    </div>
                </div>

                {/* Total Likes Card */}
                <div className="bg-white dark:bg-gray-dark p-6 rounded-2xl border border-stroke dark:border-dark-3 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-4">
                        <div className="h-12 w-12 rounded-xl bg-green/10 flex items-center justify-center text-green text-xl">
                            <FiThumbsUp />
                        </div>
                    </div>
                    <p className="text-sm font-medium text-dark-5 dark:text-dark-6 mb-1">Total Likes</p>
                    <h3 className="text-2xl font-black text-dark dark:text-white">
                        {statsLoading ? '...' : (stats?.total_likes || 0).toLocaleString()}
                    </h3>
                    <div className="mt-4 h-1.5 w-full bg-gray-2 dark:bg-dark-2 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-green rounded-full transition-all duration-500"
                            style={{ width: `${stats ? (stats.total_likes / ((stats.total_likes + stats.total_dislikes) || 1)) * 100 : 0}%` }}
                        ></div>
                    </div>
                </div>

                {/* Total Dislikes Card */}
                <div className="bg-white dark:bg-gray-dark p-6 rounded-2xl border border-stroke dark:border-dark-3 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-4">
                        <div className="h-12 w-12 rounded-xl bg-red/10 flex items-center justify-center text-red text-xl">
                            <FiThumbsDown />
                        </div>
                    </div>
                    <p className="text-sm font-medium text-dark-5 dark:text-dark-6 mb-1">Total Dislikes</p>
                    <h3 className="text-2xl font-black text-dark dark:text-white">
                        {statsLoading ? '...' : (stats?.total_dislikes || 0).toLocaleString()}
                    </h3>
                    <div className="mt-4 h-1.5 w-full bg-gray-2 dark:bg-dark-2 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-red rounded-full transition-all duration-500"
                            style={{ width: `${stats ? (stats.total_dislikes / ((stats.total_likes + stats.total_dislikes) || 1)) * 100 : 0}%` }}
                        ></div>
                    </div>
                </div>

                {/* Conversion Rate Stat */}
                <div className="bg-white dark:bg-gray-dark p-6 rounded-2xl border border-stroke dark:border-dark-3 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-4">
                        <div className="h-12 w-12 rounded-xl bg-orange/10 flex items-center justify-center text-orange text-xl">
                            <FiTarget />
                        </div>
                    </div>
                    <p className="text-sm font-medium text-dark-5 dark:text-dark-6 mb-1">Match Success Rate</p>
                    <h3 className="text-2xl font-black text-dark dark:text-white">
                        {statsLoading ? '...' : `${stats ? ((stats.total_mutual_matches / (stats.total_matches || 1)) * 100).toFixed(1) : '0.0'}%`}
                    </h3>
                    <p className="mt-4 text-xs text-dark-4 dark:text-dark-6">
                        <span className="font-bold text-orange">{stats?.total_mutual_matches || 0}</span> Mutual Matches Created
                    </p>
                </div>
            </div>

            {/* Guru Insight / Tip */}
            {!statsLoading && (
                <div className="mb-8 p-5 rounded-2xl bg-gradient-to-r from-primary/10 to-blue-500/10 border border-primary/20 flex items-start gap-4">
                    <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-white flex-shrink-0 text-xl">
                        🧙‍♂️
                    </div>
                    <div>
                        <h4 className="font-bold text-sm text-dark dark:text-white mb-1">Matching Analytics Guru Insight</h4>
                        <p className="text-xs text-dark-5 dark:text-dark-6 leading-relaxed">
                            Current data shows a <span className="font-bold text-primary">{(stats ? ((stats.total_mutual_matches / (stats.total_matches || 1)) * 100).toFixed(1) : '0.0')}%</span> conversion from AI matches to mutual connections.
                            {(stats?.total_mutual_matches || 0) > 10 ? " The algorithm is performing above average. " : " Volume is building up. "}
                            Recommendation: Focus on users with high 'Dislike' counts to investigate profile quality issues.
                        </p>
                    </div>
                </div>
            )}

            <div className="rounded-2xl border border-stroke bg-white shadow-lg dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                {/* Header with Tabs */}
                <div className="border-b border-stroke dark:border-dark-3 bg-gradient-to-br from-primary/5 via-primary/3 to-transparent dark:from-primary/10 dark:via-primary/5 p-6">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-dark dark:text-white mb-1">User Likes / Dislikes History</h2>
                            <p className="text-sm text-dark-4 dark:text-dark-6">
                                Track all user actions on matches - likes, dislikes, and mutual matches
                            </p>
                        </div>
                        <div className="text-right">
                            <div className="text-3xl font-bold text-primary">{total}</div>
                            <div className="text-xs text-dark-4 dark:text-dark-6 font-medium">Total Actions</div>
                        </div>
                    </div>

                    {/* Tabs - Hidden as per requirement */}
                    {/* <div className="flex gap-2 mb-6">
                        <button
                            onClick={() => handleTabChange('ai')}
                            className={`px-6 py-3 rounded-xl font-semibold text-sm transition-all ${activeTab === 'ai'
                                ? 'bg-primary text-white shadow-md'
                                : 'bg-white dark:bg-dark-2 text-dark-4 dark:text-dark-6 hover:bg-primary/10'
                                }`}
                        >
                            🤖 AI Matches
                        </button>
                        <button
                            onClick={() => handleTabChange('manual')}
                            className={`px-6 py-3 rounded-xl font-semibold text-sm transition-all ${activeTab === 'manual'
                                ? 'bg-primary text-white shadow-md'
                                : 'bg-white dark:bg-dark-2 text-dark-4 dark:text-dark-6 hover:bg-primary/10'
                                }`}
                        >
                            🎁 Matchmaker Picker
                        </button>
                    </div> */}

                    {/* Filters */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        {/* Search */}
                        <div className="flex-1 relative">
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
                                placeholder="Search by name or email..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full rounded-xl border border-stroke bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-dark-3 dark:bg-dark-2 dark:text-white transition-all"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-4">
                            {/* Batch Filter */}
                            {(activeTab === 'ai' || activeTab === 'manual') && (
                                <div className="min-w-[180px]">
                                    <select
                                        value={batchFilter}
                                        onChange={(e) => setBatchFilter(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
                                        className="w-full h-11 rounded-xl border border-stroke dark:border-dark-3 bg-white dark:bg-gray-dark px-4 font-bold text-dark dark:text-white outline-none focus:border-primary transition-all shadow-sm cursor-pointer"
                                    >
                                        <option value="all">📅 All Batches</option>
                                        {Array.isArray(stats?.recent_batches) && stats?.recent_batches?.map(batch => (
                                            <option key={batch.batch_number} value={batch.batch_number}>
                                                Batch {batch.batch_number} ({batch.count} matches)
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="min-w-[180px]">
                                <select
                                    value={actionTypeFilter}
                                    onChange={(e) => setActionTypeFilter(e.target.value)}
                                    className="w-full h-11 rounded-xl border border-stroke dark:border-dark-3 bg-white dark:bg-gray-dark px-4 font-bold text-dark dark:text-white outline-none focus:border-primary transition-all shadow-sm cursor-pointer"
                                >
                                    <option value="all">⚡ All Actions</option>
                                    <option value="accept">👍 Likes Only</option>
                                    <option value="reject">👎 Dislikes Only</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="text-center">
                                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                                <p className="mt-4 text-sm font-medium text-dark-4 dark:text-dark-6">Loading actions...</p>
                            </div>
                        </div>
                    ) : filteredActions.length === 0 ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="text-center">
                                <div className="text-6xl mb-4">🎯</div>
                                <p className="text-base font-semibold text-dark dark:text-white mb-2">No match actions found</p>
                                <p className="text-sm text-dark-4 dark:text-dark-6">Try adjusting your filters</p>
                            </div>
                        </div>
                    ) : (
                        <div className="p-4 space-y-3">
                            {filteredActions.map((action) => renderActionCard(action))}
                        </div>
                    )}
                </div>

                {/* Pagination */}
                {!loading && filteredActions.length > 0 && (
                    <div className="border-t border-stroke dark:border-dark-3 p-6">
                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={handlePageChange}
                        />
                    </div>
                )}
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
