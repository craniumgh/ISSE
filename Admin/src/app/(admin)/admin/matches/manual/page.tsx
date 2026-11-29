'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from "next/link";
import Image from 'next/image';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { matchService, UserManualMatch, UserForMatch } from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';

export default function ManualMatchesPage() {
    const router = useRouter();
    const [allUsers, setAllUsers] = useState<UserForMatch[]>([]);
    const [users, setUsers] = useState<UserForMatch[]>([]);
    const [manualMatches, setManualMatches] = useState<UserManualMatch[]>([]);
    const [loading, setLoading] = useState(true);
    const [matchesLoading, setMatchesLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [communityFilter, setCommunityFilter] = useState<string>('all');
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [unmatchedOnly, setUnmatchedOnly] = useState<boolean>(false);
    const [sortByMatches, setSortByMatches] = useState<'default' | 'lowest' | 'highest'>('default');
    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'info',
    });

    // Fetch users for matching
    const fetchUsers = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await matchService.getUsersForMatches();

            if (response.success && response.data) {
                const eligibleUsers = response.data.filter((u: UserForMatch) => 
                    u.profile?.bonus_matches === 1 || 
                    u.profile?.bonus_matches === true
                );
                
                setAllUsers(eligibleUsers);
                setUsers(eligibleUsers);
                
                // Restore selection from sessionStorage
                const savedUser = sessionStorage.getItem('last_selected_manual_match_user');
                if (savedUser && eligibleUsers.some(u => u.user_id === Number(savedUser))) {
                    setSelectedUserId(Number(savedUser));
                } else if (eligibleUsers.length > 0) {
                    setSelectedUserId(prev => prev || eligibleUsers[0].user_id);
                }
            } else {
                setError(response.message || 'Failed to fetch users');
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred while fetching users');
        } finally {
            setLoading(false);
        }
    }, []); // Decoupled from selectedUserId

    // Fetch manual matches for selected user
    const fetchManualMatches = useCallback(async (userId: number) => {
        try {
            setMatchesLoading(true);
            const response = await matchService.getUserManualMatchesByUser(userId);

            if (response.success && response.data) {
                setManualMatches(response.data);
            } else {
                setManualMatches([]);
            }
        } catch (err: any) {
            setManualMatches([]);
        } finally {
            setMatchesLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    useEffect(() => {
        if (selectedUserId) {
            sessionStorage.setItem('last_selected_manual_match_user', selectedUserId.toString());
            fetchManualMatches(selectedUserId);
        }
    }, [selectedUserId, fetchManualMatches]);

    // Scroll Persistence Logic
    const scrollContainerRef = useCallback((node: HTMLDivElement) => {
        if (node !== null) {
            const savedScroll = sessionStorage.getItem('manual_matches_list_scroll');
            if (savedScroll) {
                setTimeout(() => {
                    node.scrollTop = Number(savedScroll);
                }, 100);
            }
        }
    }, []);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        sessionStorage.setItem('manual_matches_list_scroll', e.currentTarget.scrollTop.toString());
    };

    // Auto-scroll to active user
    useEffect(() => {
        if (!loading && selectedUserId && users.length > 0) {
            const timer = setTimeout(() => {
                const element = document.getElementById(`user-item-${selectedUserId}`);
                if (element) {
                    element.scrollIntoView({ behavior: 'auto', block: 'nearest' });
                }
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [loading, selectedUserId, users.length]);

    useEffect(() => {
        let filtered = [...allUsers];

        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(user =>
                user.full_name?.toLowerCase().includes(query) ||
                user.email?.toLowerCase().includes(query) ||
                user.mobile_number?.includes(query) ||
                user.user_id.toString().includes(query)
            );
        }

        if (communityFilter !== 'all') {
            filtered = filtered.filter(user => 
                (user.profile as any)?.community?.toLowerCase() === communityFilter.toLowerCase()
            );
        }

        if (unmatchedOnly) {
            filtered = filtered.filter(user => (user.total_matches ?? 0) === 0);
        }

        if (sortByMatches === 'lowest') {
            filtered.sort((a, b) => (a.total_matches ?? 0) - (b.total_matches ?? 0));
        } else if (sortByMatches === 'highest') {
            filtered.sort((a, b) => (b.total_matches ?? 0) - (a.total_matches ?? 0));
        }

        setUsers(filtered);
    }, [searchQuery, communityFilter, unmatchedOnly, sortByMatches, allUsers]);

    const selectedUser = useMemo(() =>
        selectedUserId ? users.find(u => u.user_id === selectedUserId) : null
        , [selectedUserId, users]);

    // Get status badge
    const getStatusBadge = (status: string) => {
        const statusMap: Record<string, { label: string; className: string }> = {
            'pending': { label: '⏳ Pending', className: 'bg-yellow-light-4 text-yellow-dark' },
            'accepted': { label: '✅ Accepted', className: 'bg-green-light-7 text-green' },
            'rejected': { label: '❌ Rejected', className: 'bg-red-light-5 text-red' },
        };

        const statusInfo = statusMap[status] || { label: status, className: 'bg-gray-2 text-dark-4' };

        return (
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusInfo.className}`}>
                {statusInfo.label}
            </span>
        );
    };

    // Format date
    const formatDate = (dateString: string) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    return (
        <>
            <Breadcrumb pageName="👔 Admin Match Maker" />

            <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">

                <div className="p-4 sm:p-7.5">
                    {/* Filters and Search */}
                    <div className="mb-6 space-y-4">
                        {/* Search */}
                        <div>
                            <input
                                type="search"
                                placeholder="Search by user names, emails, mobile, or user ID..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full rounded-lg border border-stroke bg-white px-4 py-3 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                            />
                        </div>

                        {/* Advanced Filters */}
                        <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-b border-stroke pb-2 dark:border-dark-3">
                            <div className="flex items-center gap-2">
                                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-dark dark:text-white select-none">
                                    <input
                                        type="checkbox"
                                        checked={unmatchedOnly}
                                        onChange={(e) => setUnmatchedOnly(e.target.checked)}
                                        className="h-4 w-4 rounded border-stroke text-primary focus:ring-primary dark:border-dark-3"
                                    />
                                    Show Unmatched Users Only
                                </label>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-dark-5 dark:text-dark-6">Sort by Matches:</span>
                                <select
                                    value={sortByMatches}
                                    onChange={(e: any) => setSortByMatches(e.target.value)}
                                    className="rounded-lg border border-stroke bg-white px-3 py-1.5 text-xs outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                >
                                    <option value="default">Default Order</option>
                                    <option value="lowest">Matches: Lowest to Highest</option>
                                    <option value="highest">Matches: Highest to Lowest</option>
                                </select>
                            </div>
                        </div>

                        {/* Community Filter */}
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={() => setCommunityFilter('all')}
                                className={`px-4 py-1.5 rounded-full text-[10px] font-black transition-all border ${
                                    communityFilter === 'all' 
                                        ? 'bg-primary border-primary text-white shadow-md' 
                                        : 'bg-white border-stroke text-dark-5 hover:bg-gray-50 dark:bg-dark-2 dark:border-dark-3'
                                }`}
                            >
                                ALL COMMUNITIES
                            </button>
                            {Array.from(new Set(allUsers.map(u => (u.profile as any)?.community).filter(Boolean))).map((comm: any) => (
                                <button
                                    key={comm}
                                    onClick={() => setCommunityFilter(comm)}
                                    className={`px-4 py-1.5 rounded-full text-[10px] font-black transition-all border ${
                                        communityFilter === comm
                                            ? 'bg-primary border-primary text-white shadow-md'
                                            : 'bg-white border-stroke text-dark-5 hover:bg-gray-50 dark:bg-dark-2 dark:border-dark-3'
                                    }`}
                                >
                                    {comm.toUpperCase()}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Grid Layout (Always Rendered for Zero-Loading Experience) */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        {/* Left Column: Users */}
                        <div className="lg:col-span-12 xl:col-span-4 border-r border-stroke pr-6 dark:border-dark-3">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-bold text-dark dark:text-white">Active Users</h3>
                                <span className="text-xs font-medium text-dark-5 bg-gray-2 dark:bg-dark-3 px-2 py-1 rounded-md">
                                    {loading ? '...' : users.length} Profiles
                                </span>
                            </div>

                            <div 
                                ref={scrollContainerRef}
                                onScroll={handleScroll}
                                className="max-h-[800px] overflow-y-auto space-y-3 pr-2 custom-scrollbar min-h-[400px]"
                            >
                                {error && (
                                    <div className="rounded-lg bg-red-50 p-4 border border-red-200 text-center">
                                        <p className="text-xs text-red-600">{error}</p>
                                        <button onClick={fetchUsers} className="mt-2 text-[10px] font-bold text-red-600 underline">RETRY</button>
                                    </div>
                                )}

                                {loading && users.length === 0 ? (
                                    // Skeletons for Zero-Loading
                                    Array.from({ length: 6 }).map((_, i) => (
                                        <div key={i} className="animate-pulse rounded-2xl border border-stroke p-4 dark:border-dark-3">
                                            <div className="flex items-center gap-4">
                                                <div className="h-12 w-12 rounded-xl bg-gray-2 dark:bg-dark-3"></div>
                                                <div className="flex-1 space-y-2">
                                                    <div className="h-4 w-3/4 bg-gray-2 dark:bg-dark-3 rounded"></div>
                                                    <div className="h-3 w-1/2 bg-gray-2 dark:bg-dark-3 rounded"></div>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                ) : users.length === 0 && !loading ? (
                                    <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-stroke dark:border-dark-3">
                                        <p className="text-sm text-dark-4 dark:text-dark-6">No users match your criteria</p>
                                    </div>
                                ) : (
                                    users.map((user) => (
                                        <div
                                            key={user.user_id}
                                            id={`user-item-${user.user_id}`}
                                            onClick={() => setSelectedUserId(user.user_id)}
                                            className={`group cursor-pointer rounded-2xl border p-4 transition-all duration-300 ${selectedUserId === user.user_id
                                                ? 'border-primary bg-primary/[0.03] ring-1 ring-primary/20 shadow-lg translate-x-1'
                                                : 'border-stroke bg-white hover:border-primary/40 hover:bg-gray-2/50 dark:border-dark-3 dark:bg-dark-2 dark:hover:bg-dark-3/30'
                                                }`}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-bold text-lg transition-colors overflow-hidden ${selectedUserId === user.user_id
                                                    ? 'bg-primary text-white shadow-sm'
                                                    : 'bg-primary/10 text-primary'
                                                    }`}>
                                                    {user.photos && user.photos.length > 0 && user.photos[0].photo_url ? (
                                                        <Image
                                                            src={user.photos[0].photo_url}
                                                            alt={user.full_name}
                                                            fill
                                                            className="object-cover"
                                                            unoptimized
                                                        />
                                                    ) : (
                                                        user.full_name?.charAt(0) || 'U'
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <h4 className={`font-bold transition-colors truncate ${selectedUserId === user.user_id ? 'text-primary' : 'text-dark dark:text-white'}`}>
                                                        {user.full_name}
                                                    </h4>
                                                    <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                                                        <p className="text-xs text-dark-5 dark:text-dark-6 truncate flex-1" style={{ minWidth: 0 }}>
                                                            {user.email}
                                                        </p>
                                                        <span className="h-1 w-1 rounded-full bg-dark-6 shrink-0"></span>
                                                        <span className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md shrink-0 ${
                                                            (user.manual_matches_count ?? 0) === 0 
                                                                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400' 
                                                                : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/20 dark:text-indigo-400'
                                                        }`}>
                                                            {user.manual_matches_count ?? 0} MATCHES
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="flex flex-col items-end gap-1">
                                                    <span className="text-[9px] font-bold uppercase tracking-wider text-dark-6">{user.city}</span>
                                                    <span className="text-[9px] font-bold text-green uppercase tracking-tighter">{(user.profile as any)?.community || user.profile?.religion}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Right Column: Manual Matches for Selected User */}
                        <div className="lg:col-span-12 xl:col-span-8">
                                {selectedUser ? (
                                    <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                                        <div className="mb-6 flex items-center justify-between bg-white dark:bg-gray-dark border border-stroke dark:border-dark-3 p-5 rounded-2xl shadow-sm">
                                            <div className="flex items-center gap-4">
                                                <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center text-2xl shadow-inner overflow-hidden relative">
                                                    {selectedUser.photos && selectedUser.photos.length > 0 && selectedUser.photos[0].photo_url ? (
                                                        <Image
                                                            src={selectedUser.photos[0].photo_url}
                                                            alt={selectedUser.full_name}
                                                            fill
                                                            className="object-cover"
                                                            unoptimized
                                                        />
                                                    ) : (
                                                        "👤"
                                                    )}
                                                </div>
                                                <div>
                                                    <h3 className="text-xl font-black text-dark dark:text-white">
                                                        {selectedUser.full_name}&apos;s Manual Matches
                                                    </h3>
                                                    <div className="flex items-center gap-2 mt-0.5">
                                                        <span className="text-sm font-medium text-dark-5">{selectedUser.email}</span>
                                                        <span className="h-1 w-1 rounded-full bg-dark-6"></span>
                                                        <span className="text-xs font-bold text-primary px-2 py-0.5 bg-primary/10 rounded-full">
                                                            {manualMatches.length} matches found
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <Link
                                                    href={`/admin/matches/history/${selectedUser.user_id}`}
                                                    className="rounded-lg border border-stroke bg-white px-4 py-2 text-sm font-semibold text-dark hover:bg-gray-50 dark:border-dark-3 dark:bg-dark-2 dark:text-white transition shadow-sm hover:shadow flex items-center gap-2"
                                                >
                                                    <svg className="w-4 h-4 text-dark dark:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                    </svg>
                                                    Match History
                                                </Link>
                                                <Link
                                                    href={`/admin/matches/manual/manage/${selectedUser.user_id}`}
                                                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark transition shadow-md hover:shadow-lg flex items-center gap-2"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                                    </svg>
                                                    Manage Matches
                                                </Link>
                                            </div>
                                        </div>

                                        {matchesLoading ? (
                                            <div className="flex items-center justify-center py-12">
                                                <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                                            </div>
                                        ) : (
                                            <div className="max-h-[800px] overflow-y-auto overflow-x-auto rounded-2xl border border-stroke bg-white dark:border-dark-3 dark:bg-gray-dark shadow-sm custom-scrollbar">
                                                <table className="w-full table-auto border-collapse">
                                                    <thead className="sticky top-0 z-10">
                                                        <tr className="bg-gray-2 text-left dark:bg-dark-3 border-b border-stroke dark:border-dark-3">
                                                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">ID</th>
                                                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">Matched Profile</th>
                                                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Match Date</th>
                                                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Status</th>
                                                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-right whitespace-nowrap">Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-stroke dark:divide-dark-3">
                                                        {manualMatches.length === 0 ? (
                                                            <tr>
                                                                <td colSpan={5} className="px-6 py-12 text-center text-dark-5">
                                                                    No manual matches found for this user
                                                                </td>
                                                            </tr>
                                                        ) : (
                                                            manualMatches.map((match) => (
                                                                <tr key={match.manual_match_id} className="group/row hover:bg-primary/[0.02] transition-colors">
                                                                    <td className="px-6 py-5">
                                                                        <span className="text-sm font-black text-primary/70 group-hover/row:text-primary">#{match.manual_match_id}</span>
                                                                    </td>
                                                                    <td className="px-6 py-5 min-w-[240px]">
                                                                        <div className="flex items-center gap-3">
                                                                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gray-2 to-gray-3 text-sm font-black text-dark-4 dark:from-dark-3 dark:to-dark-2 dark:text-white shadow-sm border border-white dark:border-dark-4 overflow-hidden relative">
                                                                                {match.primary_photo ? (
                                                                                    <Image
                                                                                        src={match.primary_photo}
                                                                                        alt={match.full_name}
                                                                                        fill
                                                                                        className="object-cover"
                                                                                        unoptimized
                                                                                    />
                                                                                ) : (
                                                                                    match.full_name?.charAt(0) || 'N'
                                                                                )}
                                                                            </div>
                                                                            <div className="min-w-0">
                                                                                <div className="text-sm font-black text-dark dark:text-white truncate">
                                                                                    {match.full_name || 'N/A'}
                                                                                </div>
                                                                                <div className="text-[11px] text-dark-5 dark:text-dark-6 truncate">
                                                                                    {match.city} • {(match as any).community || match.religion} • {match.profession}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                    <td className="px-6 py-5 text-center">
                                                                        <div className="text-[12px] font-bold text-dark dark:text-white">{formatDate(match.match_date)}</div>
                                                                    </td>
                                                                    <td className="px-6 py-5 text-center">
                                                                        {getStatusBadge(match.status)}
                                                                    </td>
                                                                    <td className="px-6 py-5 text-right whitespace-nowrap">
                                                                        <button
                                                                            onClick={() => router.push(`/admin/users/${match.matched_user_id}`)}
                                                                            className="inline-flex h-9 items-center justify-center rounded-xl border-2 border-primary/20 bg-white px-5 text-xs font-black text-primary hover:bg-primary hover:text-white hover:border-primary transition-all duration-300 shadow-sm active:scale-95"
                                                                        >
                                                                            VIEW PROFILE
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            ))
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="flex h-full min-h-[500px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-stroke p-12 text-center dark:border-dark-3 bg-gray-2/20">
                                        <div className="mb-6 relative flex items-center justify-center h-24 w-24 rounded-full bg-white dark:bg-dark-2 shadow-xl border border-stroke dark:border-dark-3">
                                            <span className="text-5xl animate-bounce">👉</span>
                                            <div className="absolute -inset-2 border border-primary/20 rounded-full animate-ping opacity-20"></div>
                                        </div>
                                        <h3 className="mb-3 text-2xl font-black text-dark dark:text-white tracking-tight">Select a User</h3>
                                        <p className="max-w-xs text-dark-5 text-sm leading-relaxed">
                                            To manage manual matches, pick a user from the left panel. You&apos;ll see all their manual matches here.
                                        </p>
                                    </div>
                                )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Toast */}
            <Toast
                open={toast.open}
                message={toast.message}
                type={toast.type}
                onClose={() => setToast({ ...toast, open: false })}
            />
        </>
    );
}
