'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { matchService, MatchHistoryItem } from '@/services/api/match.service';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { Toast } from '@/components/ui/Toast';

export default function MatchHistoryPage() {
    const router = useRouter();
    const params = useParams();
    const userId = params?.id ? parseInt(params.id as string) : null;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [history, setHistory] = useState<MatchHistoryItem[]>([]);
    const [userProfile, setUserProfile] = useState<{
        user_id: number;
        email: string;
        mobile_number: string;
        full_name: string;
        city: string;
        gender: string;
        religion?: string;
        community?: string;
        primary_photo: string | null;
    } | null>(null);

    // Filter states
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<'all' | 'ai' | 'manual'>('all');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [batchFilter, setBatchFilter] = useState<string>('all');

    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'info',
    });

    const fetchHistory = useCallback(async () => {
        if (!userId) return;
        try {
            setLoading(true);
            setError(null);
            const response = await matchService.getUserMatchHistory(userId);
            if (response.success && response.data) {
                setUserProfile(response.data.user);
                setHistory(response.data.matches || []);
            } else {
                setError(response.message || 'Failed to fetch match history');
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred while fetching match history');
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    // Compute status counts for overview metrics
    const stats = useMemo(() => {
        const counts = {
            total: history.length,
            ai: 0,
            manual: 0,
            pending: 0,
            accepted: 0,
            declined: 0,
            unmatched: 0
        };

        history.forEach(item => {
            if (item.type === 'ai') counts.ai++;
            if (item.type === 'manual') counts.manual++;
            
            const status = (item.current_status || 'pending').toLowerCase();
            if (status === 'accepted') counts.accepted++;
            else if (status === 'declined' || status === 'rejected') counts.declined++;
            else if (status === 'unmatched') counts.unmatched++;
            else counts.pending++;
        });

        return counts;
    }, [history]);

    // Get unique list of batches from history, filtered by typeFilter
    const uniqueBatches = useMemo(() => {
        const batches = new Set<string>();
        history.forEach(item => {
            if (typeFilter !== 'all' && item.type !== typeFilter) return;

            if (item.type === 'ai') {
                const bId = item.batch_id || (item.batch_number ? `Batch #${item.batch_number}` : 'Automated Batch');
                batches.add(bId);
            } else {
                batches.add('Manual Picks');
            }
        });
        return Array.from(batches).sort();
    }, [history, typeFilter]);

    // Reset batch filter if it's no longer in the list of unique batches
    useEffect(() => {
        if (batchFilter !== 'all' && !uniqueBatches.includes(batchFilter)) {
            setBatchFilter('all');
        }
    }, [typeFilter, uniqueBatches, batchFilter]);

    // Filtered matches list
    const filteredHistory = useMemo(() => {
        return history.filter(item => {
            const matchesSearch = 
                item.matched_user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.matched_user_city?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.matched_user_id?.toString().includes(searchQuery);

            const matchesType = typeFilter === 'all' || item.type === typeFilter;
            
            const matchesStatus = 
                statusFilter === 'all' || 
                (item.current_status || 'pending').toLowerCase() === statusFilter.toLowerCase();

            const itemBatch = item.type === 'ai'
                ? (item.batch_id || (item.batch_number ? `Batch #${item.batch_number}` : 'Automated Batch'))
                : 'Manual Picks';
            const matchesBatch = batchFilter === 'all' || itemBatch === batchFilter;

            return matchesSearch && matchesType && matchesStatus && matchesBatch;
        });
    }, [history, searchQuery, typeFilter, statusFilter, batchFilter]);

    if (!userId) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px]">
                <p className="text-rose-600 font-bold">Invalid User ID</p>
                <Link href="/admin/matches/manual" className="mt-4 text-primary underline font-medium">
                    Back to Match Maker
                </Link>
            </div>
        );
    }

    return (
        <>
            <Breadcrumb pageName="Match History Details" />

            {/* Back to Match Maker */}
            <div className="mb-6 flex items-center justify-between">
                <Link
                    href="/admin/matches/manual"
                    className="rounded-lg border border-stroke bg-white px-4 py-2 font-semibold text-dark hover:bg-gray-50 dark:border-dark-3 dark:bg-dark-2 dark:text-white transition shadow-sm hover:shadow flex items-center gap-2"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    Back to Match Maker
                </Link>
                {userProfile && (
                    <Link
                        href={`/admin/matches/manual/manage/${userProfile.user_id}`}
                        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark transition shadow-md hover:shadow-lg flex items-center gap-2"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        Manage Manual Matches
                    </Link>
                )}
            </div>

            {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6 text-center dark:border-rose-950/20 dark:bg-rose-950/5 mb-6">
                    <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
                    <button
                        onClick={fetchHistory}
                        className="mt-3 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition"
                    >
                        Retry Loading
                    </button>
                </div>
            )}

            {/* Profile Overview Header Card */}
            {userProfile && !loading && (
                <div className="rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card mb-6">
                    <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
                        <div className="flex flex-col md:flex-row items-center gap-5 text-center md:text-left">
                            <div className="h-20 w-20 rounded-2xl bg-primary/10 flex items-center justify-center text-3xl shadow-inner overflow-hidden relative border border-stroke dark:border-dark-3">
                                {userProfile.primary_photo ? (
                                    <Image
                                        src={userProfile.primary_photo}
                                        alt={userProfile.full_name}
                                        fill
                                        className="object-cover"
                                        unoptimized
                                    />
                                ) : (
                                    "👤"
                                )}
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-dark dark:text-white flex items-center gap-2 justify-center md:justify-start">
                                    {userProfile.full_name}
                                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/15 text-primary">ID: {userProfile.user_id}</span>
                                </h2>
                                <p className="text-sm font-medium text-dark-5 mt-0.5">{userProfile.email}</p>
                                <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-3 gap-y-1 mt-2 text-xs text-dark-6">
                                    <span className="bg-gray-100 dark:bg-dark-2 px-2 py-1 rounded font-bold uppercase">{userProfile.gender}</span>
                                    {userProfile.city && (
                                        <>
                                            <span className="h-1 w-1 rounded-full bg-dark-6"></span>
                                            <span className="font-semibold text-primary">{userProfile.city}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Quick Stats Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full md:w-auto shrink-0">
                            <StatBox label="Total Matches" value={stats.total} className="border-primary/20 bg-primary/5 text-primary" />
                            <StatBox label="AI Matches" value={stats.ai} className="border-indigo-200 bg-indigo-50/50 dark:border-indigo-950/20 dark:bg-indigo-950/5 text-indigo-600 dark:text-indigo-400" />
                            <StatBox label="Manual Picks" value={stats.manual} className="border-emerald-200 bg-emerald-50/50 dark:border-emerald-950/20 dark:bg-emerald-950/5 text-emerald-600 dark:text-emerald-400" />
                            <StatBox label="Accepted Matches" value={stats.accepted} className="border-green/20 bg-green/5 text-green" />
                        </div>
                    </div>
                </div>
            )}

            {/* Matches List & Filters */}
            <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                <div className="p-4 sm:p-7.5">
                    {/* Filter bar */}
                    <div className="flex flex-col md:flex-row gap-4 justify-between items-center mb-6">
                        <div className="relative w-full md:w-80">
                            <input
                                type="text"
                                placeholder="Search by match name, city..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full rounded-lg border border-stroke bg-white px-4 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                            />
                            <svg className="absolute right-3 top-2.5 h-4 w-4 text-dark-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>

                        {/* Segmented control for Match Type */}
                        <div className="flex flex-wrap gap-2 w-full md:w-auto">
                            <FilterButton active={typeFilter === 'all'} onClick={() => setTypeFilter('all')} label="All Types" count={stats.total} />
                            <FilterButton active={typeFilter === 'ai'} onClick={() => setTypeFilter('ai')} label="AI Matches" count={stats.ai} />
                            <FilterButton active={typeFilter === 'manual'} onClick={() => setTypeFilter('manual')} label="Manual Picks" count={stats.manual} />
                        </div>

                        {/* Dropdowns Group */}
                        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto justify-end">
                            {/* Batch Select dropdown */}
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-dark-5 whitespace-nowrap">Batch:</span>
                                <select
                                    value={batchFilter}
                                    onChange={(e) => setBatchFilter(e.target.value)}
                                    className="rounded-lg border border-stroke bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white min-w-[120px]"
                                >
                                    <option value="all">ALL BATCHES ({typeFilter === 'all' ? history.length : uniqueBatches.reduce((acc, curr) => acc + history.filter(item => (item.type === 'ai' ? (item.batch_id || (item.batch_number ? `Batch #${item.batch_number}` : 'Automated Batch')) : 'Manual Picks') === curr).length, 0)})</option>
                                    {uniqueBatches.map(batchName => {
                                        const count = history.filter(item => {
                                            const bId = item.type === 'ai' 
                                                ? (item.batch_id || (item.batch_number ? `Batch #${item.batch_number}` : 'Automated Batch'))
                                                : 'Manual Picks';
                                            return bId === batchName;
                                        }).length;
                                        return (
                                            <option key={batchName} value={batchName}>
                                                {batchName.toUpperCase()} ({count})
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>

                            {/* Status Select dropdown */}
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-dark-5 whitespace-nowrap">Status:</span>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="rounded-lg border border-stroke bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                >
                                    <option value="all">ALL STATUSES ({stats.total})</option>
                                    <option value="pending">PENDING ({stats.pending})</option>
                                    <option value="accepted">ACCEPTED ({stats.accepted})</option>
                                    <option value="declined">DECLINED ({stats.declined})</option>
                                    <option value="unmatched">UNMATCHED ({stats.unmatched})</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Table Container */}
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                        </div>
                    ) : filteredHistory.length === 0 ? (
                        <div className="text-center py-16 border border-dashed border-stroke rounded-2xl dark:border-dark-3">
                            <p className="text-sm text-dark-5">No match records found matching your filters.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-2xl border border-stroke bg-white dark:border-dark-3 dark:bg-gray-dark shadow-sm">
                            <table className="w-full table-auto border-collapse">
                                <thead>
                                    <tr className="bg-gray-2 text-left dark:bg-dark-3 border-b border-stroke dark:border-dark-3">
                                        <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">Profile</th>
                                        <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">Type</th>
                                        <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">Batch / Source</th>
                                        <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Match Date</th>
                                        <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Status</th>
                                        <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredHistory.map((item, index) => (
                                        <tr
                                            key={item.id}
                                            className={`border-b border-stroke dark:border-dark-3 hover:bg-gray-2/20 dark:hover:bg-dark-3/10 transition-colors ${
                                                index === filteredHistory.length - 1 ? 'border-b-0' : ''
                                            }`}
                                        >
                                            {/* Profile Info */}
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-4">
                                                    <div className="h-11 w-11 rounded-xl overflow-hidden shrink-0 relative border border-gray-100 shadow-sm">
                                                        {item.matched_user_profile_pic ? (
                                                            <Image
                                                                src={item.matched_user_profile_pic}
                                                                alt={item.matched_user_name}
                                                                fill
                                                                className="object-cover"
                                                                unoptimized
                                                            />
                                                        ) : (
                                                            <div className="h-full w-full bg-gray-100 dark:bg-dark-3 flex items-center justify-center font-bold text-primary">
                                                                {item.matched_user_name?.charAt(0)}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="font-bold text-dark dark:text-white truncate text-sm">
                                                            {item.matched_user_name}
                                                        </h4>
                                                        <p className="text-xs text-dark-5 mt-0.5 truncate">
                                                            {item.matched_user_age || 'N/A'} yrs • {item.matched_user_gender}
                                                        </p>
                                                        <p className="text-[10px] text-dark-6 mt-0.5 truncate">
                                                            {item.matched_user_city} • {item.matched_user_religion}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Type Badge */}
                                            <td className="px-6 py-4">
                                                {item.type === 'ai' ? (
                                                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-indigo-50 border border-indigo-200/50 text-indigo-600 rounded-md dark:bg-indigo-950/20 dark:border-indigo-900/30 dark:text-indigo-400">
                                                        🤖 AI
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-emerald-50 border border-emerald-200/50 text-emerald-600 rounded-md dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400">
                                                        👔 MANUAL
                                                    </span>
                                                )}
                                            </td>

                                            {/* Source / Batch info */}
                                            <td className="px-6 py-4">
                                                {item.type === 'ai' ? (
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-semibold text-dark dark:text-white">
                                                            {item.batch_id || (item.batch_number ? `Batch #${item.batch_number}` : 'Automated Batch')}
                                                        </span>
                                                        <span className="text-[10px] text-dark-6">AI recommendations engine</span>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-semibold text-dark dark:text-white">
                                                            Matchmaker Picks
                                                        </span>
                                                        <span className="text-[10px] text-dark-6">Hand-picked by administrator</span>
                                                    </div>
                                                )}
                                            </td>

                                            {/* Match Date */}
                                            <td className="px-6 py-4 text-center text-xs font-medium text-dark-5">
                                                {item.match_date ? new Date(item.match_date).toLocaleDateString('en-US', {
                                                    year: 'numeric',
                                                    month: 'short',
                                                    day: 'numeric'
                                                }) : 'N/A'}
                                            </td>

                                            {/* Status Badge */}
                                            <td className="px-6 py-4 text-center">
                                                {renderStatusBadge(item.current_status || 'pending')}
                                            </td>

                                            {/* Actions */}
                                            <td className="px-6 py-4 text-right">
                                                <Link
                                                    href={`/admin/users/${item.matched_user_id}`}
                                                    target="_blank"
                                                    className="px-3 py-1.5 text-xs font-bold text-primary border border-primary/20 rounded-lg hover:bg-primary hover:text-white hover:border-primary transition-all inline-block shadow-sm"
                                                >
                                                    View User Profile
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            <Toast open={toast.open} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, open: false })} />
        </>
    );
}

// Helpers
function StatBox({ label, value, className = '' }: { label: string; value: number; className?: string }) {
    return (
        <div className={`p-4 rounded-xl border flex flex-col items-center justify-center text-center shadow-sm min-w-[100px] ${className}`}>
            <p className="text-[9px] uppercase font-black tracking-wider opacity-85 mb-0.5">{label}</p>
            <p className="text-xl font-black">{value}</p>
        </div>
    );
}

function FilterButton({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
    return (
        <button
            onClick={onClick}
            className={`px-3 py-1.5 rounded-full text-[10px] font-black border transition-all ${
                active
                    ? 'bg-primary border-primary text-white shadow-md'
                    : 'bg-white border-stroke text-dark-5 hover:bg-gray-50 dark:bg-dark-2 dark:border-dark-3 dark:text-white'
            }`}
        >
            {label.toUpperCase()} ({count})
        </button>
    );
}

function renderStatusBadge(status: string) {
    const s = status.toLowerCase();
    let classes = 'bg-yellow-50 text-yellow-600 border-yellow-200/50 dark:bg-yellow-950/20 dark:text-yellow-400 dark:border-yellow-900/30';
    let label = 'PENDING';

    if (s === 'accepted') {
        classes = 'bg-green-50 text-green-600 border-green-200/50 dark:bg-green-950/20 dark:text-green-400 dark:border-green-900/30';
        label = 'ACCEPTED';
    } else if (s === 'declined' || s === 'rejected') {
        classes = 'bg-red-50 text-red-600 border-red-200/50 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30';
        label = 'DECLINED';
    } else if (s === 'unmatched') {
        classes = 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-dark-3 dark:text-dark-6 dark:border-dark-4';
        label = 'UNMATCHED';
    }

    return (
        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider ${classes}`}>
            {label}
        </span>
    );
}
