'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { matchService, MatchLog } from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';
import { Pagination } from '@/components/ui/Pagination';

export default function MatchLogsPage() {
  const [logs, setLogs] = useState<MatchLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    batch_number: '',
    match_date: '',
  });
  const [pagination, setPagination] = useState({
    total: 0,
    limit: 10, // Reduction for better usability with grouped batches
    offset: 0,
  });
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'info',
  });

  // Fetch match logs
  const fetchMatchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const filterParams: any = {
        limit: pagination.limit,
        offset: pagination.offset,
      };

      if (filters.batch_number) filterParams.batch_number = parseInt(filters.batch_number);
      if (filters.match_date) filterParams.match_date = filters.match_date;

      const response = await matchService.getMatchLogs(filterParams);

      if (response.success && response.data) {
        setLogs(response.data.logs);
        setPagination(prev => ({
          ...prev,
          total: response.data!.total,
        }));
      } else {
        setError(response.message || 'Failed to fetch match logs');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching match logs');
    } finally {
      setLoading(false);
    }
  }, [pagination.limit, pagination.offset, filters.batch_number, filters.match_date]);

  // Fetch logs when filters or pagination change
  useEffect(() => {
    fetchMatchLogs();
  }, [fetchMatchLogs]);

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

  // Format day
  const formatDay = (day: string) => {
    return day.charAt(0).toUpperCase() + day.slice(1);
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { label: string; className: string }> = {
      'pending': { label: '⏳ Pending', className: 'bg-yellow-light-4 text-yellow-dark' },
      'accepted': { label: '✅ Accepted', className: 'bg-green-light-7 text-green' },
      'rejected': { label: '❌ Rejected', className: 'bg-red-light-5 text-red' },
      'delivered': { label: '📨 Delivered', className: 'bg-blue-light-5 text-blue' },
    };

    const statusInfo = statusMap[status] || { label: status, className: 'bg-gray-2 text-dark-4' };

    return (
      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusInfo.className}`}>
        {statusInfo.label}
      </span>
    );
  };

  // Get delivery day info
  const getDeliveryDayInfo = (day: string) => {
    const dayMap: Record<string, { label: string; emoji: string }> = {
      'monday': { label: 'Monday', emoji: '📅' },
      'wednesday': { label: 'Wednesday', emoji: '📅' },
      'friday': { label: 'Friday', emoji: '📅' },
    };
    return dayMap[day.toLowerCase()] || { label: day, emoji: '📅' };
  };

  // Group logs by batch
  const groupedLogs = logs.reduce((acc, log) => {
    const batch = log.batch_number.toString();
    if (!acc[batch]) {
      acc[batch] = [];
    }
    acc[batch].push(log);
    return acc;
  }, {} as Record<string, MatchLog[]>);

  return (
    <>
      <Breadcrumb pageName="📋 Match Logs" />

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="p-4 sm:p-7.5">
          {/* Filters */}
          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
                Batch Number
              </label>
              <input
                type="number"
                placeholder="Enter batch number"
                value={filters.batch_number}
                onChange={(e) => setFilters({ ...filters, batch_number: e.target.value })}
                className="w-full rounded-lg border border-stroke bg-white px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
                Match Date
              </label>
              <input
                type="date"
                value={filters.match_date}
                onChange={(e) => setFilters({ ...filters, match_date: e.target.value })}
                className="w-full rounded-lg border border-stroke bg-white px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
          </div>

          {/* Clear Filters */}
          {(filters.batch_number || filters.match_date) && (
            <button
              onClick={() => {
                setFilters({ batch_number: '', match_date: '' });
                setPagination(prev => ({ ...prev, offset: 0 }));
              }}
              className="mb-4 text-sm text-primary hover:underline"
            >
              Clear Filters
            </button>
          )}

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                <p className="mt-4 text-dark-5">Loading match logs...</p>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-800 mb-4">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              <button
                onClick={fetchMatchLogs}
                className="mt-2 text-sm text-red-600 dark:text-red-400 hover:underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* Logs by Batch */}
          {!loading && !error && (
            <div className="space-y-6">
              {Object.keys(groupedLogs).length === 0 ? (
                <div className="py-8 text-center text-body-sm text-dark-4 dark:text-dark-6">
                  No match logs found.
                </div>
              ) : (
                Object.entries(groupedLogs).map(([batchNumber, batchLogs]) => {
                  const firstLog = batchLogs[0];
                  const deliveryInfo = getDeliveryDayInfo(firstLog.match_day);

                  return (
                    <div key={batchNumber} className="rounded-lg border border-stroke dark:border-dark-3 p-4">
                      {/* Batch Header */}
                      <div className="mb-4 flex items-center justify-between border-b border-stroke dark:border-dark-3 pb-3">
                        <div>
                          <h3 className="font-semibold text-dark dark:text-white">
                            Batch #{batchNumber}
                          </h3>
                          <p className="text-sm text-dark-4 dark:text-dark-6">
                            {deliveryInfo.emoji} {deliveryInfo.label} Delivery • {formatDate(firstLog.match_date)} • {batchLogs.length} matches
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-medium text-dark dark:text-white">
                            {batchLogs.filter(l => l.match_status === 'accepted').length} Accepted
                          </div>
                          <div className="text-xs text-dark-4 dark:text-dark-6">
                            {batchLogs.filter(l => l.match_status === 'rejected').length} Rejected
                          </div>
                        </div>
                      </div>

                      {/* Batch Logs Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-stroke dark:border-dark-3">
                              <th className="px-3 py-2 text-left text-xs font-medium text-dark dark:text-white">
                                Match ID
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-dark dark:text-white">
                                User 1
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-dark dark:text-white">
                                User 2
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-dark dark:text-white">
                                Score
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-dark dark:text-white">
                                Status
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-dark dark:text-white">
                                Created
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {batchLogs.map((log) => (
                              <tr key={log.match_id} className="border-b border-stroke dark:border-dark-3 hover:bg-gray-2 dark:hover:bg-dark-2">
                                <td className="px-3 py-2 text-xs text-dark dark:text-white">
                                  #{log.match_id}
                                </td>
                                <td className="px-3 py-2 text-xs">
                                  <div className="font-medium text-dark dark:text-white">
                                    {log.user_name || 'N/A'}
                                  </div>
                                  <div className="text-xs text-dark-4 dark:text-dark-6">
                                    {log.user_email}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-xs">
                                  <div className="font-medium text-dark dark:text-white">
                                    {log.matched_user_name || 'N/A'}
                                  </div>
                                  <div className="text-xs text-dark-4 dark:text-dark-6">
                                    {log.matched_user_email}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-xs text-dark dark:text-white">
                                  {log.compatibility_score}%
                                </td>
                                <td className="px-3 py-2">
                                  {getStatusBadge(log.match_status)}
                                </td>
                                <td className="px-3 py-2 text-xs text-dark-4 dark:text-dark-6">
                                  {formatDate(log.created_at)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Pagination */}
          {!loading && !error && pagination.total > 0 && (
            <Pagination
              currentPage={Math.floor(pagination.offset / pagination.limit) + 1}
              totalPages={Math.ceil(pagination.total / pagination.limit)}
              onPageChange={(page) => setPagination(prev => ({ ...prev, offset: (page - 1) * prev.limit }))}
              totalItems={pagination.total}
              itemsPerPage={pagination.limit}
            />
          )}

          {/* Summary */}
          {!loading && !error && logs.length > 0 && (
            <div className="mt-10 rounded-lg bg-gray-2 dark:bg-dark-2 p-4">
              <h4 className="mb-2 font-semibold text-dark dark:text-white">Summary (This Page)</h4>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Total Logs</p>
                  <p className="text-lg font-bold text-dark dark:text-white">{pagination.total}</p>
                </div>
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Accepted</p>
                  <p className="text-lg font-bold text-green">{logs.filter(l => l.match_status === 'accepted').length}</p>
                </div>
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Rejected</p>
                  <p className="text-lg font-bold text-red">{logs.filter(l => l.match_status === 'rejected').length}</p>
                </div>
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Pending</p>
                  <p className="text-lg font-bold text-yellow-dark">{logs.filter(l => l.match_status === 'pending').length}</p>
                </div>
              </div>
            </div>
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
