'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from "next/link";
import Image from 'next/image';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { matchService, MutualMatch } from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';
import { Pagination } from '@/components/ui/Pagination';

export default function MutualMatchesPage() {
  const router = useRouter();
  const [matches, setMatches] = useState<MutualMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pagination, setPagination] = useState({
    total: 0,
    limit: 50,
    offset: 0,
  });
  const [statistics, setStatistics] = useState({
    total: 0,
    thisWeek: 0,
    thisMonth: 0,
  });
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'info',
  });

  // Fetch mutual matches
  const fetchMutualMatches = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const filterParams: any = {
        limit: pagination.limit,
        offset: pagination.offset,
      };

      const response = await matchService.getMutualMatches(filterParams);

      if (response.success && response.data) {
        setMatches(response.data.matches);
        setPagination({
          total: response.data.total,
          limit: response.data.limit,
          offset: response.data.offset,
        });

        // Calculate statistics
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        setStatistics({
          total: response.data.total,
          thisWeek: response.data.matches.filter(m => new Date(m.matched_at) >= weekAgo).length,
          thisMonth: response.data.matches.filter(m => new Date(m.matched_at) >= monthAgo).length,
        });
      } else {
        setError(response.message || 'Failed to fetch mutual matches');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching mutual matches');
    } finally {
      setLoading(false);
    }
  }, [pagination.limit, pagination.offset]);

  // Fetch matches when filters or pagination change
  useEffect(() => {
    fetchMutualMatches();
  }, [fetchMutualMatches]);

  // Format date
  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Handle pagination
  const handlePageChange = (newPage: number) => {
    const newOffset = (newPage - 1) * pagination.limit;
    setPagination(prev => ({ ...prev, offset: newOffset }));
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);
  const currentPage = Math.floor(pagination.offset / pagination.limit) + 1;

  // Sync URL with Pagination
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pageFromUrl = params.get('page');
    const expectedPage = (pagination.offset / pagination.limit) + 1;

    if (pageFromUrl && parseInt(pageFromUrl) !== expectedPage && pagination.total === 0) {
      // Initial load from URL
      const targetPage = parseInt(pageFromUrl);
      const newOffset = (targetPage - 1) * pagination.limit;
      setPagination(prev => ({ ...prev, offset: newOffset }));
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const currentPageInState = (pagination.offset / pagination.limit) + 1;
    
    if (currentPageInState > 1) {
      params.set('page', currentPageInState.toString());
    } else {
      params.delete('page');
    }

    const newQueryString = params.toString();
    const currentQueryString = window.location.search.replace(/^\?/, '');

    if (newQueryString !== currentQueryString) {
      const newPath = `/admin/matches/mutual${newQueryString ? `?${newQueryString}` : ''}`;
      window.history.replaceState(null, '', newPath);
    }
  }, [pagination.offset, pagination.limit]);



  return (
    <>
      <Breadcrumb pageName="❤️ Mutual Matches" />

      {/* Statistics Cards */}
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[10px] border border-stroke bg-white p-4 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Total Mutual Matches</p>
              <p className="text-heading-6 font-bold text-dark dark:text-white">{statistics.total}</p>
            </div>
            <div className="text-3xl">❤️</div>
          </div>
        </div>
        <div className="rounded-[10px] border border-stroke bg-white p-4 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">This Week</p>
              <p className="text-heading-6 font-bold text-dark dark:text-white">{statistics.thisWeek}</p>
            </div>
            <div className="text-3xl">📅</div>
          </div>
        </div>
        <div className="rounded-[10px] border border-stroke bg-white p-4 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">This Month</p>
              <p className="text-heading-6 font-bold text-dark dark:text-white">{statistics.thisMonth}</p>
            </div>
            <div className="text-3xl">📊</div>
          </div>
        </div>
      </div>

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="p-4 sm:p-7.5">
          {/* Header with Export Button */}
          <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-heading-6 font-bold text-dark dark:text-white">All Mutual Matches</h2>

          </div>



          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                <p className="mt-4 text-dark-5">Loading mutual matches...</p>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-800 mb-4">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              <button
                onClick={fetchMutualMatches}
                className="mt-2 text-sm text-red-600 dark:text-red-400 hover:underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* Matches Table */}
          {!loading && !error && (
            <div className="max-h-[800px] overflow-y-auto overflow-x-auto rounded-2xl border border-stroke bg-white dark:border-dark-3 dark:bg-gray-dark shadow-sm custom-scrollbar">
              <table className="w-full table-auto border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-gray-2 text-left dark:bg-dark-3 border-b border-stroke dark:border-dark-3">
                    <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">Match ID</th>
                    <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">User 1</th>
                    <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">User 2</th>
                    <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Matched At</th>
                    <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Chat Status</th>
                    <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Last Message</th>
                    <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stroke dark:divide-dark-3">
                  {matches.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-8 text-center text-sm text-dark-4 dark:text-dark-6">
                        No mutual matches found.
                      </td>
                    </tr>
                  ) : (
                    matches.map((match) => (
                      <tr key={match.mutual_match_id} className="group/row hover:bg-primary/[0.02] transition-colors">
                        <td className="px-6 py-5">
                          <span className="text-sm font-black text-primary/70 group-hover/row:text-primary">#{match.mutual_match_id}</span>
                        </td>
                        <td className="px-6 py-5 min-w-[200px]">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gray-2 to-gray-3 text-xs font-black text-dark-4 dark:from-dark-3 dark:to-dark-2 dark:text-white shadow-sm border border-white dark:border-dark-4 overflow-hidden relative">
                              {match.user1_profile_pic ? (
                                <Image
                                  src={match.user1_profile_pic}
                                  alt={match.user1_name}
                                  fill
                                  className="object-cover"
                                  unoptimized
                                />
                              ) : (
                                match.user1_name.charAt(0)
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-black text-dark dark:text-white truncate">
                                {match.user1_name || 'N/A'}
                              </div>
                              <div className="text-[11px] text-dark-5 dark:text-dark-6 truncate">
                                {match.user1_email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5 min-w-[200px]">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gray-2 to-gray-3 text-xs font-black text-dark-4 dark:from-dark-3 dark:to-dark-2 dark:text-white shadow-sm border border-white dark:border-dark-4 overflow-hidden relative">
                              {match.user2_profile_pic ? (
                                <Image
                                  src={match.user2_profile_pic}
                                  alt={match.user2_name}
                                  fill
                                  className="object-cover"
                                  unoptimized
                                />
                              ) : (
                                match.user2_name.charAt(0)
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-black text-dark dark:text-white truncate">
                                {match.user2_name || 'N/A'}
                              </div>
                              <div className="text-[11px] text-dark-5 dark:text-dark-6 truncate">
                                {match.user2_email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5 text-center">
                          <div className="text-[12px] font-bold text-dark dark:text-white">{formatDate(match.matched_at)}</div>
                        </td>
                        <td className="px-6 py-5 text-center">
                          <span className={`inline-flex rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${match.chat_enabled
                            ? 'bg-green-light-7 text-green'
                            : 'bg-gray-2 text-dark-4'
                            }`}>
                            {match.chat_enabled ? 'Active Chat' : 'Disabled'}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-center text-[11px] font-medium text-dark-5">
                          {match.last_message_at ? formatDate(match.last_message_at) : '-'}
                        </td>
                        <td className="px-6 py-5 text-center">
                          <button
                            onClick={() => router.push(`/admin/chats?matchId=${match.mutual_match_id}`)}
                            className="inline-flex items-center gap-2 rounded-lg bg-primary/10 hover:bg-primary/20 px-4 py-2 text-sm font-medium text-primary transition"
                          >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                            </svg>
                            View Chat
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!loading && !error && pagination.total > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              totalItems={pagination.total}
              itemsPerPage={pagination.limit}
            />
          )}
        </div>
      </div>

      {/* Back Link */}
      <div className="mt-4">
        <Link
          href="/admin/matches"
          className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
        >
          ← Back to AI Matches
        </Link>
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
