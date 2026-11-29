'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { userActivityService, userService } from '@/services/api/user.service';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/components/Auth/PermissionGate';
import { FiSearch, FiCalendar, FiUser, FiTrendingUp, FiActivity, FiClock, FiEye, FiFilter, FiHeart } from 'react-icons/fi';

// Same buckets as user management for seamless transitions
const TAB_IDS = [
  'all',
  'active',
  'pending_review',
  'pending_approval',
  'rejected_review',
  'pending_subscription',
  'subscription_expired',
  'suspended',
] as const;

type TabType = typeof TAB_IDS[number];

const normalizeTabParam = (tabParam: string | null): TabType => {
  if (TAB_IDS.includes(tabParam as TabType)) return tabParam as TabType;
  return 'all';
};

const ActivityHeatmap = ({ dailyActivities }: { dailyActivities: Record<string, number> }) => {
  const days = [];
  const today = new Date();
  
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateString = d.toISOString().split('T')[0];
    const count = dailyActivities[dateString] || 0;
    days.push({
      date: dateString,
      formattedDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count
    });
  }

  const getColorClass = (count: number) => {
    if (count === 0) return 'bg-gray-100 dark:bg-dark-3 text-dark-5 border border-stroke dark:border-dark-4';
    if (count <= 2) return 'bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 border border-indigo-200 dark:border-indigo-800/30';
    if (count <= 10) return 'bg-indigo-200 dark:bg-indigo-800/40 text-indigo-700 font-medium border border-indigo-300 dark:border-indigo-700/50';
    if (count <= 30) return 'bg-indigo-500 dark:bg-indigo-600 text-white font-medium';
    return 'bg-indigo-700 dark:bg-indigo-500 text-white font-bold';
  };

  return (
    <div className="flex flex-wrap items-center gap-1 min-w-[180px]">
      {days.map((day) => (
        <div
          key={day.date}
          className={`h-5 w-5 rounded-[4px] relative group cursor-pointer transition-all duration-150 hover:scale-110 flex items-center justify-center text-[9px] ${getColorClass(day.count)}`}
        >
          {day.count > 0 && <span className="pointer-events-none select-none">{day.count}</span>}
          {/* Tooltip */}
          <div className="absolute bottom-full mb-1.5 hidden group-hover:block z-[99] pointer-events-none">
            <div className="bg-dark text-white text-[10px] rounded py-1 px-2 whitespace-nowrap shadow-lg font-medium leading-none">
              {day.count} actions on {day.formattedDate}
            </div>
            <div className="w-1.5 h-1.5 bg-dark rotate-45 mx-auto -mt-1" />
          </div>
        </div>
      ))}
    </div>
  );
};

function UserActivityContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showSuccess, showError } = useToast();

  const activeTab = normalizeTabParam(searchParams.get('tab'));
  const currentPage = searchParams.get('page') ? Number(searchParams.get('page')) : 1;
  const genderFilter = searchParams.get('gender') || 'all';
  const engagementFilter = searchParams.get('engagement') || 'all';
  const searchQuery = searchParams.get('q') || '';
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';

  const [users, setUsers] = useState<any[]>([]);
  const [pagination, setPagination] = useState({
    total_items: 0,
    current_page: 1,
    total_pages: 1,
    limit: 10
  });
  const [statistics, setStatistics] = useState({
    highly_active: 0,
    moderately_active: 0,
    low_active: 0,
    inactive: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail Modal State
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [userLogs, setUserLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Update filters in URL
  const updateFilters = useCallback((newParams: Record<string, string | number | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(newParams).forEach(([key, val]) => {
      if (val === null || val === '' || val === 'all') {
        params.delete(key);
      } else {
        params.set(key, String(val));
      }
    });
    // Reset page if a filter other than page changes
    if (!newParams.hasOwnProperty('page')) {
      params.delete('page');
    }
    router.push(`/admin/activity?${params.toString()}`, { scroll: false });
  }, [router, searchParams]);

  const fetchActivityData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await userActivityService.getUsersActivity({
        page: currentPage,
        limit: 10,
        q: searchQuery,
        gender: genderFilter,
        engagement: engagementFilter,
        tab: activeTab,
        startDate,
        endDate
      });

      if (response.success && response.data) {
        setUsers(response.data.users || []);
        setPagination(response.data.pagination || { total_items: 0, current_page: 1, total_pages: 1, limit: 10 });
        setStatistics(response.data.statistics || { highly_active: 0, moderately_active: 0, low_active: 0, inactive: 0 });
      } else {
        setError(response.message || 'Failed to fetch user activity metrics');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching user activity metrics');
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchQuery, genderFilter, engagementFilter, activeTab, startDate, endDate]);

  useEffect(() => {
    fetchActivityData();
  }, [fetchActivityData]);

  // Open Log Modal & Fetch detailed logs
  const openLogsModal = async (user: any) => {
    setSelectedUser(user);
    setUserLogs([]);
    setLogsLoading(true);
    try {
      const response = await userService.getUserActivity(user.user_id, 100);
      if (response.success && response.data) {
        setUserLogs(response.data);
      } else {
        showError(response.message || 'Failed to fetch detailed activity logs');
      }
    } catch (err: any) {
      showError(err.message || 'An error occurred while fetching logs');
    } finally {
      setLogsLoading(false);
    }
  };

  const getBucketColorClass = (bucket: string) => {
    switch (bucket) {
      case 'active':
        return 'bg-green-light-5 text-green border border-green/10';
      case 'pending_profile':
      case 'pending_photos':
        return 'bg-warning-light-5 text-warning border border-warning/10';
      case 'pending_approval':
        return 'bg-indigo-light-5 text-indigo border border-indigo/10';
      case 'rejected':
      case 'rejected_photos':
        return 'bg-red-light-5 text-red border border-red/10';
      case 'suspended':
        return 'bg-red-light-5 text-red border border-red/10';
      default:
        return 'bg-gray-100 text-dark-5 dark:bg-dark-3 dark:text-dark-6';
    }
  };

  const formatActivityType = (type: string) => {
    return type
      .replace(/_/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());
  };

  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return 'Never Active';
    const date = new Date(dateStr);
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);

    let interval = Math.floor(seconds / 31536000);
    if (interval >= 1) return `${interval}y ago`;
    interval = Math.floor(seconds / 2592000);
    if (interval >= 1) return `${interval}mo ago`;
    interval = Math.floor(seconds / 86400);
    if (interval >= 1) return `${interval}d ago`;
    interval = Math.floor(seconds / 3600);
    if (interval >= 1) return `${interval}h ago`;
    interval = Math.floor(seconds / 60);
    if (interval >= 1) return `${interval}m ago`;
    return 'Just now';
  };

  return (
    <div className="mx-auto max-w-270">
      <Breadcrumb pageName="User Activity Monitoring" />

      {/* KPI stats Grid */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        {/* Highly Active */}
        <div className="relative rounded-xl border border-stroke bg-white p-6 shadow-default dark:border-dark-3 dark:bg-dark-2 transition-all duration-300 hover:shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold text-dark-5 dark:text-dark-6">Highly Active</span>
              <h4 className="mt-2 text-2xl font-bold text-dark dark:text-white">{statistics.highly_active}</h4>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red/10 text-red">
              <FiTrendingUp className="text-xl animate-bounce" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-xs text-dark-4 dark:text-dark-6">Active engagement (50+ actions)</span>
          </div>
        </div>

        {/* Moderately Active */}
        <div className="relative rounded-xl border border-stroke bg-white p-6 shadow-default dark:border-dark-3 dark:bg-dark-2 transition-all duration-300 hover:shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold text-dark-5 dark:text-dark-6">Moderately Active</span>
              <h4 className="mt-2 text-2xl font-bold text-dark dark:text-white">{statistics.moderately_active}</h4>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo/10 text-indigo">
              <FiActivity className="text-xl" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-xs text-dark-4 dark:text-dark-6">Consistent engagement (10-49 actions)</span>
          </div>
        </div>

        {/* Low Activity */}
        <div className="relative rounded-xl border border-stroke bg-white p-6 shadow-default dark:border-dark-3 dark:bg-dark-2 transition-all duration-300 hover:shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold text-dark-5 dark:text-dark-6">Low Activity</span>
              <h4 className="mt-2 text-2xl font-bold text-dark dark:text-white">{statistics.low_active}</h4>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning/10 text-warning">
              <FiClock className="text-xl" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-xs text-dark-4 dark:text-dark-6">Minimal engagement (1-9 actions)</span>
          </div>
        </div>

        {/* Inactive */}
        <div className="relative rounded-xl border border-stroke bg-white p-6 shadow-default dark:border-dark-3 dark:bg-dark-2 transition-all duration-300 hover:shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold text-dark-5 dark:text-dark-6">Inactive</span>
              <h4 className="mt-2 text-2xl font-bold text-dark dark:text-white">{statistics.inactive}</h4>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6">
              <FiUser className="text-xl opacity-60" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-xs text-dark-4 dark:text-dark-6">No active engagement (0 actions)</span>
          </div>
        </div>
      </div>

      {/* Main Filter & Content Section */}
      <div className="rounded-xl border border-stroke bg-white shadow-default dark:border-dark-3 dark:bg-dark-2">
        {/* Navigation Tabs */}
        <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
          <div className="flex flex-wrap items-center gap-3">
            {TAB_IDS.map((tab) => (
              <button
                key={tab}
                onClick={() => updateFilters({ tab })}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  activeTab === tab
                    ? 'bg-primary text-white shadow-md'
                    : 'text-dark-5 hover:bg-gray-2 dark:text-dark-6 dark:hover:bg-dark-3'
                }`}
              >
                {formatActivityType(tab)}
              </button>
            ))}
          </div>
        </div>

        {/* Filters Panel */}
        <div className="p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4 lg:grid-cols-5 items-end">
            {/* Search Input */}
            <div className="relative">
              <label className="mb-2.5 block text-xs font-bold text-dark-5 dark:text-dark-6 uppercase tracking-wider">Search User</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Name, email, mobile..."
                  value={searchQuery}
                  onChange={(e) => updateFilters({ q: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-2.5 pl-10 pr-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-3 dark:text-white"
                />
                <span className="absolute left-3.5 top-3 text-dark-5 dark:text-dark-6">
                  <FiSearch />
                </span>
              </div>
            </div>

            {/* Engagement Filter */}
            <div>
              <label className="mb-2.5 block text-xs font-bold text-dark-5 dark:text-dark-6 uppercase tracking-wider">Engagement Level</label>
              <select
                value={engagementFilter}
                onChange={(e) => updateFilters({ engagement: e.target.value })}
                className="w-full rounded-lg border border-stroke bg-transparent px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-3 dark:text-white"
              >
                <option value="all">All Levels</option>
                <option value="highly_active">Highly Active</option>
                <option value="moderately_active">Moderately Active</option>
                <option value="low_active">Low Activity</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            {/* Gender Filter */}
            <div>
              <label className="mb-2.5 block text-xs font-bold text-dark-5 dark:text-dark-6 uppercase tracking-wider">Gender</label>
              <select
                value={genderFilter}
                onChange={(e) => updateFilters({ gender: e.target.value })}
                className="w-full rounded-lg border border-stroke bg-transparent px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-3 dark:text-white"
              >
                <option value="all">All Genders</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Start Date */}
            <div>
              <label className="mb-2.5 block text-xs font-bold text-dark-5 dark:text-dark-6 uppercase tracking-wider">Start Date</label>
              <div className="relative">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => updateFilters({ startDate: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-2 px-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-3 dark:text-white"
                />
              </div>
            </div>

            {/* End Date */}
            <div>
              <label className="mb-2.5 block text-xs font-bold text-dark-5 dark:text-dark-6 uppercase tracking-wider">End Date</label>
              <div className="relative">
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => updateFilters({ endDate: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-2 px-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-3 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Active Filter Badges */}
          {(genderFilter !== 'all' || engagementFilter !== 'all' || startDate || endDate || searchQuery) && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-dark-5 dark:text-dark-6 flex items-center gap-1 font-semibold">
                <FiFilter /> Active Filters:
              </span>
              <button
                onClick={() => {
                  router.push(`/admin/activity?tab=${activeTab}`, { scroll: false });
                }}
                className="text-xs font-bold text-red hover:underline"
              >
                Clear All
              </button>
            </div>
          )}

          {/* Table list */}
          <div className="mt-6 overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <div className="text-center">
                  <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                  <p className="mt-4 text-dark-5 dark:text-dark-6">Loading activity analytics...</p>
                </div>
              </div>
            ) : error ? (
              <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-6 border border-red-200 dark:border-red-800 text-center">
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                <button
                  onClick={fetchActivityData}
                  className="mt-3 rounded-lg bg-red-600 text-white px-4 py-2 text-xs font-semibold hover:bg-red-700 transition"
                >
                  Retry Fetch
                </button>
              </div>
            ) : users.length === 0 ? (
              <div className="py-20 text-center text-dark-5 dark:text-dark-6">
                No active users found matching your filters.
              </div>
            ) : (
              <table className="w-full table-auto">
                <thead>
                  <tr className="border-b border-stroke dark:border-dark-3 bg-gray-2 dark:bg-dark-3 text-left">
                    <th className="px-4 py-3 text-sm font-semibold text-dark dark:text-white">User</th>
                    <th className="px-4 py-3 text-sm font-semibold text-dark dark:text-white">Status</th>
                    <th className="px-4 py-3 text-sm font-semibold text-dark dark:text-white">Hit Chart (Last 30 Days)</th>
                    <th className="px-4 py-3 text-sm font-semibold text-dark dark:text-white">Score</th>
                    <th className="px-4 py-3 text-sm font-semibold text-dark dark:text-white">Last Active</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-dark dark:text-white">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.user_id} className="border-b border-stroke dark:border-dark-3 hover:bg-gray-2 dark:hover:bg-dark-3/30 transition duration-150">
                      <td className="px-4 py-4.5">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 flex-shrink-0 relative rounded-full overflow-hidden bg-gray-2 dark:bg-dark-3 flex items-center justify-center">
                            {user.photo_url ? (
                              <img
                                src={user.photo_url}
                                alt={user.full_name || 'User'}
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.full_name || user.email || 'User')}&background=dbebff&color=0066cc&bold=true`;
                                }}
                              />
                            ) : (
                              <img
                                src={`https://ui-avatars.com/api/?name=${encodeURIComponent(user.full_name || user.email || 'User')}&background=dbebff&color=0066cc&bold=true`}
                                alt={user.full_name || 'User'}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-dark dark:text-white leading-tight">
                              {user.full_name || 'Anonymous User'}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              {user.gender && (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase leading-none ${
                                  user.gender.toLowerCase() === 'male'
                                    ? 'bg-blue/10 text-blue border border-blue/20'
                                    : 'bg-red/10 text-red border border-red/20'
                                }`}>
                                  {user.gender}
                                </span>
                              )}
                              <span className="text-xs text-dark-5 dark:text-dark-6">
                                {user.city || 'No Location'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4.5">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getBucketColorClass(user.bucket)}`}>
                          {user.bucket.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-4.5">
                        <ActivityHeatmap dailyActivities={user.daily_activities} />
                      </td>
                      <td className="px-4 py-4.5">
                        <div className="flex flex-col">
                          <span className={`text-sm font-bold ${
                            user.engagement_level === 'highly_active'
                              ? 'text-red'
                              : user.engagement_level === 'moderately_active'
                              ? 'text-indigo'
                              : user.engagement_level === 'low_active'
                              ? 'text-warning'
                              : 'text-dark-5'
                          }`}>
                            {user.total_activities}
                          </span>
                          <span className="text-[10px] text-dark-5 dark:text-dark-6 uppercase font-medium mt-0.5">
                            {user.engagement_level.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4.5 text-sm text-dark-5 dark:text-dark-6">
                        {formatTimeAgo(user.last_active_at)}
                      </td>
                      <td className="px-4 py-4.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openLogsModal(user)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-stroke dark:border-dark-4 bg-white dark:bg-dark-2 px-3 py-1.5 text-xs font-semibold text-dark dark:text-white hover:bg-gray-2 dark:hover:bg-dark-3 transition shadow-sm"
                          >
                            <FiEye /> View Logs
                          </button>
                          <Link
                            href={`/admin/matches/manual/manage/${user.user_id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark transition shadow-sm"
                          >
                            <FiHeart /> Matchmaker
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Controls */}
          {!loading && !error && pagination.total_pages > 1 && (
            <div className="mt-6 flex justify-end">
              <Pagination
                currentPage={pagination.current_page}
                totalPages={pagination.total_pages}
                onPageChange={(page) => updateFilters({ page })}
              />
            </div>
          )}
        </div>
      </div>

      {/* Detailed Logs Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto bg-black/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-dark-2 border border-stroke dark:border-dark-3 max-h-[85vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-stroke dark:border-dark-3">
              <div>
                <h3 className="text-lg font-bold text-dark dark:text-white">
                  Activity Logs: {selectedUser.full_name || 'Anonymous User'}
                </h3>
                <p className="text-xs text-dark-5 dark:text-dark-6 mt-1">
                  Showing latest activities for user ID {selectedUser.user_id}
                </p>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-1.5 text-dark-5 hover:bg-gray-2 dark:text-dark-6 dark:hover:bg-dark-3 transition"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto py-4">
              {logsLoading ? (
                <div className="flex items-center justify-center py-20">
                  <div className="inline-block h-8 w-8 animate-spin rounded-full border-3 border-solid border-primary border-r-transparent"></div>
                </div>
              ) : userLogs.length === 0 ? (
                <div className="py-20 text-center text-dark-5 dark:text-dark-6">
                  No activity logs found for this user.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full table-auto">
                    <thead>
                      <tr className="border-b border-stroke dark:border-dark-3 bg-gray-2 dark:bg-dark-3 text-left">
                        <th className="px-4 py-2.5 text-xs font-bold text-dark-5 dark:text-dark-6 uppercase">Activity</th>
                        <th className="px-4 py-2.5 text-xs font-bold text-dark-5 dark:text-dark-6 uppercase">Details</th>
                        <th className="px-4 py-2.5 text-xs font-bold text-dark-5 dark:text-dark-6 uppercase">IP & Device</th>
                        <th className="px-4 py-2.5 text-xs font-bold text-dark-5 dark:text-dark-6 uppercase">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userLogs.map((log) => (
                        <tr key={log.id} className="border-b border-stroke dark:border-dark-3 hover:bg-gray-2/50 dark:hover:bg-dark-3/20 transition text-sm">
                          <td className="px-4 py-3 font-semibold text-dark dark:text-white">
                            <span className="rounded bg-indigo-50 dark:bg-indigo-950/20 px-2 py-0.5 text-xs text-indigo">
                              {formatActivityType(log.activity_type || log.action || 'Unknown')}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-dark-5 dark:text-dark-6">
                            {log.details || 'No additional details.'}
                          </td>
                          <td className="px-4 py-3 text-xs text-dark-5 dark:text-dark-6">
                            <div>IP: {log.ip_address || 'Unknown'}</div>
                            <div className="max-w-[180px] truncate mt-0.5" title={log.user_agent}>
                              Agent: {log.user_agent || 'Unknown'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-dark-5 dark:text-dark-6 whitespace-nowrap">
                            {new Date(log.created_at || log.timestamp).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-stroke dark:border-dark-3 flex justify-end">
              <button
                onClick={() => setSelectedUser(null)}
                className="rounded-lg bg-gray-2 dark:bg-dark-3 hover:bg-gray-3 dark:hover:bg-dark-4 px-4 py-2 text-sm font-semibold text-dark dark:text-white transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function UserActivityPage() {
  return (
    <PermissionGate permission="view_user_activity">
      <Suspense fallback={
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
        </div>
      }>
        <UserActivityContent />
      </Suspense>
    </PermissionGate>
  );
}
