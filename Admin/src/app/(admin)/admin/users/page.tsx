'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { userService, User, UserStatistics, UserSubscription } from '@/services/api/user.service';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Toast } from '@/components/ui/Toast';
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal';
import { Pagination } from '@/components/ui/Pagination';
import { BaseModal } from '@/components/ui/BaseModal';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/components/Auth/PermissionGate';
import { useAuth } from '@/contexts/AuthContext';

const TAB_IDS = [
  'all',
  'active',
  'paid',
  'pending_review',
  'pending_approval',
  'rejected_review',
  'pending_subscription',
  'subscription_expiring',
  'subscription_expired',
  'suspended',
  'same_gender_preference',
  'deleted',
] as const;

type TabType = typeof TAB_IDS[number];

const LEGACY_TAB_ALIASES: Record<string, TabType> = {
  pending_photos: 'pending_approval',
  pending_profile: 'pending_review',
  rejected_photos: 'rejected_review',
  rejected: 'rejected_review',
};

const TAB_STATUS_FILTERS: Partial<Record<TabType, readonly string[]>> = {
  pending_review: ['pending_profile'],
  pending_approval: ['pending_approval', 'pending_photos'],
  rejected_review: ['rejected_photos', 'rejected'],
};

const normalizeTabParam = (tabParam: string | null): TabType => {
  if (TAB_IDS.includes(tabParam as TabType)) return tabParam as TabType;
  return tabParam ? (LEGACY_TAB_ALIASES[tabParam] ?? 'all') : 'all';
};

const normalizeUserStats = (stats: UserStatistics): UserStatistics => ({
  all_users: Number(stats.all_users || 0),
  active: Number(stats.active || 0),
  pending_approval: Number(stats.pending_approval || 0),
  rejected: Number(stats.rejected || 0),
  suspended: Number(stats.suspended || 0),
  pending_profile: Number(stats.pending_profile || 0),
  pending_subscription: Number(stats.pending_subscription || 0),
  subscription_expiring: Number(stats.subscription_expiring || 0),
  subscription_expired: Number(stats.subscription_expired || 0),
  pending_photos: Number(stats.pending_photos || 0),
  rejected_photos: Number(stats.rejected_photos || 0),
  deleted: Number(stats.deleted || 0),
  paid_users: Number(stats.paid_users || 0),
  reported: Number(stats.reported || 0),
});

type SortField = 'payment_date' | 'created_at';
type SortDirection = 'asc' | 'desc';

interface SortConfig {
  field: SortField;
  direction: SortDirection;
}

const getTimestamp = (dateString: string | null | undefined): number | null => {
  if (!dateString) return null;
  const timestamp = new Date(dateString).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
};

const getLatestPaymentDate = (user: User): string | null => {
  if (!user.subscriptions?.length) return null;

  return user.subscriptions.reduce<string | null>((latestDate, subscription) => {
    const paymentDate = subscription.payment_completed_at;
    const paymentTimestamp = getTimestamp(paymentDate);

    if (paymentTimestamp === null) return latestDate;

    const latestTimestamp = getTimestamp(latestDate);
    return latestTimestamp === null || paymentTimestamp > latestTimestamp ? paymentDate || null : latestDate;
  }, null);
};

const getSortTimestamp = (user: User, field: SortField): number | null => {
  if (field === 'payment_date') return getTimestamp(getLatestPaymentDate(user));
  return getTimestamp(user.created_at);
};

const isPaidSubscription = (subscription: UserSubscription): boolean => (
  subscription.status === 'active' ||
  subscription.status === 'expired' ||
  subscription.payment_status === 'success'
);

const hasPaidSubscription = (user: User): boolean => (
  user.subscriptions?.some(isPaidSubscription) ?? false
);

const getLatestPaidSubscription = (user: User): UserSubscription | null => {
  const paidSubscriptions = user.subscriptions?.filter(isPaidSubscription) ?? [];

  return paidSubscriptions.reduce<UserSubscription | null>((latestSubscription, subscription) => {
    if (!latestSubscription) return subscription;

    const subscriptionTimestamp = getTimestamp(subscription.payment_completed_at || subscription.created_at) ?? 0;
    const latestTimestamp = getTimestamp(latestSubscription.payment_completed_at || latestSubscription.created_at) ?? 0;
    return subscriptionTimestamp > latestTimestamp ? subscription : latestSubscription;
  }, null);
};

const escapeCsvCell = (value: string | number | null | undefined): string => {
  const normalizedValue = String(value ?? '').replace(/\r?\n/g, ' ');
  // Prevent Excel/Sheets from interpreting user-controlled values as formulas.
  const safeValue = /^[=+\-@]/.test(normalizedValue) ? `'${normalizedValue}` : normalizedValue;
  return `"${safeValue.replace(/"/g, '""')}"`;
};

const SUBSCRIPTION_EXPIRING_DAYS = 15;

const isSubscriptionExpiringWithinDays = (user: User, days = SUBSCRIPTION_EXPIRING_DAYS): boolean => {
  if (!user.subscriptions?.length) return false;

  const now = Date.now();
  const windowEnd = now + days * 24 * 60 * 60 * 1000;

  return user.subscriptions.some((subscription) => {
    if (subscription.status !== 'active') return false;

    const endTimestamp = getTimestamp(subscription.end_date);
    return endTimestamp !== null && endTimestamp >= now && endTimestamp <= windowEnd;
  });
};

const getExpiringSubscriptionEndDate = (user: User): string | null => {
  if (!user.subscriptions?.length) return null;

  return user.subscriptions
    .filter((subscription) => subscription.status === 'active' && getTimestamp(subscription.end_date) !== null)
    .sort((firstSubscription, secondSubscription) => (
      getTimestamp(firstSubscription.end_date)! - getTimestamp(secondSubscription.end_date)!
    ))[0]?.end_date ?? null;
};

const sortUsersByDate = (users: User[], sortConfig: SortConfig): User[] => {
  const directionMultiplier = sortConfig.direction === 'asc' ? 1 : -1;

  return [...users].sort((firstUser, secondUser) => {
    const firstTimestamp = getSortTimestamp(firstUser, sortConfig.field);
    const secondTimestamp = getSortTimestamp(secondUser, sortConfig.field);

    if (firstTimestamp === null && secondTimestamp === null) return 0;
    if (firstTimestamp === null) return 1;
    if (secondTimestamp === null) return -1;

    return (firstTimestamp - secondTimestamp) * directionMultiplier;
  });
};

const normalizeGenderValue = (value: string | null | undefined): string => {
  if (!value) return '';

  return value.trim().toLowerCase();
};

const hasSameGenderPreference = (user: User): boolean => {
  const gender = normalizeGenderValue(user.gender);
  const preferredGender = normalizeGenderValue(user.preferences?.preferred_gender);

  return gender !== '' && preferredGender !== '' && gender === preferredGender;
};

function UsersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const stageFilter = searchParams.get('stage');
  const { hasPermission, admin } = useAuth();
  const isPrimaryAdmin = admin?.email === 'amitcarpenter198@gmail.com';

  const { toast, showSuccess, showError, hideToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const tabParam = searchParams.get('tab');
  const activeTab = normalizeTabParam(tabParam);

  const handleTabChange = useCallback((tab: TabType) => {
    setSelectedUsers([]);
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'all') {
      params.delete('tab');
    } else {
      params.set('tab', tab);
    }
    router.push(`/admin/users?${params.toString()}`, { scroll: false });
  }, [router, searchParams]);
  const [deletedUsers, setDeletedUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>(searchParams.get('q') || '');
  const [genderFilter, setGenderFilter] = useState<string>(searchParams.get('gender') || 'all');
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({
    start: searchParams.get('start') || '',
    end: searchParams.get('end') || '',
  });
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    field: 'created_at',
    direction: 'desc',
  });
  // Pagination state
  const [currentPage, setCurrentPage] = useState(
    searchParams.get('page') ? Number(searchParams.get('page')) : 1
  );
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [stats, setStats] = useState<UserStatistics>({
    all_users: 0,
    active: 0,
    pending_approval: 0,
    rejected: 0,
    suspended: 0,
    pending_profile: 0,
    pending_subscription: 0,
    subscription_expiring: 0,
    subscription_expired: 0,
    pending_photos: 0,
    rejected_photos: 0,
    deleted: 0,
    paid_users: 0,
    reported: 0,
  });
  const [photoRejectModal, setPhotoRejectModal] = useState<{ open: boolean; userId: number | null; reason: string }>({
    open: false,
    userId: null,
    reason: '',
  });
  const [rejectModal, setRejectModal] = useState<{ open: boolean; userId: number | null; reason: string }>({
    open: false,
    userId: null,
    reason: '',
  });
  const [confirmationModal, setConfirmationModal] = useState<{
    open: boolean;
    title: string;
    message: string;
    type: 'danger' | 'warning' | 'info';
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    type: 'warning',
    onConfirm: () => { },
  });

  // Pagination state
  const [selectedUsers, setSelectedUsers] = useState<number[]>([]);
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    userIds: number[];
    deleteType: 'soft' | 'hard';
    reason: string;
    confirmText: string;
  }>({
    open: false,
    userIds: [],
    deleteType: 'soft',
    reason: '',
    confirmText: '',
  });

  const itemsPerPage = 10;

  // The expiry tab is server-filtered so the badge count and its rows use the same database rule.
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await userService.getUsers(
        activeTab === 'subscription_expiring' || activeTab === 'paid'
          ? { filter: activeTab }
          : undefined
      );

      if (response.success && response.data) {
        setAllUsers(response.data);
      } else {
        setError(response.message || 'Failed to fetch users');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching users');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  // Fetch statistics
  const fetchStats = useCallback(async () => {
    try {
      const response = await userService.getUsersStatistics();
      if (response.success && response.data) {
        setStats(normalizeUserStats(response.data));
      }
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, []);

  // Fetch deleted users
  const fetchDeletedUsersAction = useCallback(async () => {
    try {
      const response = await userService.getDeletedUsers();
      if (response.success && response.data) {
        setDeletedUsers(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch deleted users:', err);
    }
  }, []);

  // Get computed journey status for display logic.
  // Priority order MUST mirror the backend CASE statement in fetch_user_filter_counts:
  // 1. suspended/blocked  → 'suspended'
  // 2. rejected           → 'rejected'
  // 3. expired sub, no active sub → 'subscription_expired'
  // 3a. approved + photos pending → 'pending_photos'
  // 4. approved           → 'active'
  // 5. no active sub      → 'pending_subscription'
  // 6. active sub but profile/photos incomplete or docs pending → 'pending_profile'
  // 7. default            → 'pending_approval'
  const getJourneyStatus = (user: User): string => {
    // Priority: Use pre-calculated backend bucket if available
    if (user.bucket) return user.bucket;

    // Fallback logic for client-side only updates (matching backend logic)
    // 1. Suspended / Blocked
    if (user.account_status === 'suspended' || user.account_status === 'blocked') return 'suspended';

    // 2. Admin-Rejected
    if (user.account_status === 'rejected') return 'rejected';

    const hasActiveSub = user.subscription_status === 'active' ||
      (user.subscriptions?.some(s => s.status === 'active') ?? false);
    const hasExpiredSub = user.subscription_status === 'expired' ||
      (user.subscriptions?.some(s => s.status === 'expired') ?? false);

    if (isSubscriptionExpiringWithinDays(user)) return 'subscription_expiring';

    // 3. Subscription expired, no active subscription
    if (hasExpiredSub && !hasActiveSub) return 'subscription_expired';

    // 4. Approved but Photos Rejected
    if ((user.account_status === 'approved' || user.account_status === 'active') &&
        user.photo_review_status === 'rejected') {
      return 'rejected_photos';
    }

    // 5. Approved but Photos Pending
    if ((user.account_status === 'approved' || user.account_status === 'active') && 
        user.photo_review_status === 'pending') {
      return 'pending_photos';
    }

    // 6. Fully Approved / Active
    if (user.account_status === 'approved' || user.account_status === 'active') return 'active';

    // 7. No active subscription yet
    if (!hasActiveSub && !hasExpiredSub) return 'pending_subscription';

    // 8. Onboarding Blockers
    if (user.profile_completed === 0) return 'pending_profile';
    
    // Check photo count
    const photoCount = user.photo_count || user.photos?.length || 0;
    if (photoCount < 1) return 'pending_profile';
    if (user.photo_review_status === 'rejected') return 'rejected_photos';

    // Remaining Onboarding (Preferences, ID, MCQ, Selfie, Name)
    if (user.onboarding_status) {
      const { preferences_completed, id_verified, mcq_completed, selfie_verified, aadhaar_verified } = user.onboarding_status;
      const hasName = (user.full_name && user.full_name !== 'N/A') || !!user.profile?.nickname || !!user.nickname;
      
      if (!preferences_completed || !id_verified || !mcq_completed || !selfie_verified || !aadhaar_verified || !hasName) {
        return 'pending_profile';
      }
    }

    // 10. Default: ready for admin approval (Paid + Complete)
    return 'pending_approval';
  };

  // Apply filters based on active tab and search
  const applyFilters = useCallback((usersToFilter: User[] = allUsers) => {
    let filteredUsers = usersToFilter;

    // Filter by status tab based on linear journey logic
    if (activeTab !== 'all') {
      if (activeTab === 'deleted') {
        filteredUsers = deletedUsers;
      } else if (activeTab === 'same_gender_preference') {
        filteredUsers = filteredUsers.filter(hasSameGenderPreference);
      } else if (activeTab === 'paid') {
        filteredUsers = filteredUsers.filter(hasPaidSubscription);
      } else if (activeTab === 'subscription_expiring') {
        filteredUsers = filteredUsers.filter(isSubscriptionExpiringWithinDays);
      } else {
        const allowedStatuses = TAB_STATUS_FILTERS[activeTab] ?? [activeTab];
        filteredUsers = filteredUsers.filter(u => allowedStatuses.includes(getJourneyStatus(u)));
      }
    }

    // Filter by stage query param (from funnel)
    if (stageFilter && stageFilter !== 'all') {
      if (stageFilter.startsWith('reached_')) {
        const flag = stageFilter.replace('reached_', '');
        filteredUsers = filteredUsers.filter(u => {
          if (!u.onboarding_status) return false;
          switch (flag) {
            case 'profile': return u.onboarding_status.profile_completed;
            case 'photos': return u.onboarding_status.photos_uploaded;
            case 'preferences': return u.onboarding_status.preferences_completed;
            case 'id': return u.onboarding_status.id_verified;
            case 'mcq': return u.onboarding_status.mcq_completed;
            case 'kundli': return u.onboarding_status.kundli_completed;
            case 'selfie': return u.onboarding_status.selfie_verified;
            case 'aadhaar': return u.onboarding_status.aadhaar_verified;
            case 'fully_approved': return u.account_status === 'approved' || u.account_status === 'active';
            default: return true;
          }
        });
      } else {
        // Exact match for "Stuck At" stages
        filteredUsers = filteredUsers.filter(u => u.onboarding_status?.current_stage === stageFilter);
      }
    }

    // Client-side search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filteredUsers = filteredUsers.filter(user =>
        (user.full_name?.toLowerCase().includes(query)) ||
        user.email.toLowerCase().includes(query) ||
        user.mobile_number?.includes(query) ||
        (activeTab === 'deleted' && user.deletion_reason?.toLowerCase().includes(query))
      );
    }

    // Gender filter
    if (genderFilter !== 'all') {
      filteredUsers = filteredUsers.filter(u => u.gender?.toLowerCase() === genderFilter.toLowerCase());
    }

    // Date range filter
    if (dateRange.start) {
      const start = new Date(dateRange.start);
      start.setHours(0, 0, 0, 0);
      filteredUsers = filteredUsers.filter(u => new Date(u.created_at) >= start);
    }
    if (dateRange.end) {
      const end = new Date(dateRange.end);
      end.setHours(23, 59, 59, 999);
      filteredUsers = filteredUsers.filter(u => new Date(u.created_at) <= end);
    }

    setUsers(sortUsersByDate(filteredUsers, sortConfig));
  }, [activeTab, searchQuery, genderFilter, dateRange, allUsers, deletedUsers, stageFilter, sortConfig]);

  const handleSort = (field: SortField) => {
    setSortConfig(prev => ({
      field,
      direction: prev.field === field && prev.direction === 'desc' ? 'asc' : 'desc',
    }));
    setCurrentPage(1);
  };

  const handleDownloadCsv = () => {
    if (users.length === 0) {
      showError('There are no users matching the current filters.');
      return;
    }

    const headers = ['Name', 'Email', 'Phone', 'Payment Date At', 'Created At', 'Gender', 'Plan Amount', 'Plan Type', 'Status'];
    const rows = users.map((user) => {
      const subscription = getLatestPaidSubscription(user);
      const paymentDate = subscription?.payment_completed_at || subscription?.created_at || null;

      return [
        user.full_name,
        user.email,
        user.mobile_number,
        paymentDate ? formatDate(paymentDate) : null,
        user.created_at ? formatDate(user.created_at) : null,
        user.gender,
        subscription?.amount_paid ?? null,
        subscription?.plan_name ?? null,
        user.account_status,
      ].map(escapeCsvCell).join(',');
    });

    const csvContent = `\uFEFF${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}`;
    const downloadUrl = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `users-${activeTab}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(downloadUrl);
    showSuccess(`Downloaded ${users.length} user record${users.length === 1 ? '' : 's'} as CSV.`);
  };

  const renderSortableDateHeader = (field: SortField, label: string) => {
    const isActive = sortConfig.field === field;
    const sortIcon = !isActive ? 'Sort' : sortConfig.direction === 'desc' ? 'Desc' : 'Asc';
    const sortLabel = isActive
      ? `${label}, sorted ${sortConfig.direction === 'desc' ? 'newest first' : 'oldest first'}`
      : `Sort by ${label}`;

    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="inline-flex items-center gap-1 text-left text-sm font-medium text-dark transition hover:text-primary dark:text-white"
        aria-label={sortLabel}
        title={sortLabel}
      >
        <span>{label}</span>
        <span className={`text-[10px] uppercase ${isActive ? 'text-primary' : 'text-dark-4 dark:text-dark-6'}`} aria-hidden="true">
          {sortIcon}
        </span>
      </button>
    );
  };

  // Update URL search params when filters change (with debounce for search)
  useEffect(() => {
    const handler = setTimeout(() => {
      const params = new URLSearchParams();
      
      if (searchQuery) params.set('q', searchQuery);
      if (genderFilter !== 'all') params.set('gender', genderFilter);
      if (dateRange.start) params.set('start', dateRange.start);
      if (dateRange.end) params.set('end', dateRange.end);
      if (currentPage > 1) params.set('page', currentPage.toString());
      if (activeTab !== 'all') params.set('tab', activeTab);

      const newQueryString = params.toString();
      const currentQueryString = window.location.search.replace(/^\?/, '');

      if (newQueryString !== currentQueryString) {
        const newPath = `/admin/users?${newQueryString}`;
        window.history.replaceState(null, '', newPath);
      }
    }, 300);

    return () => clearTimeout(handler);
  }, [searchQuery, genderFilter, dateRange, currentPage, activeTab]);

  // Update users when tab or search changes
  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  // Paginated users for display
  const paginatedUsers = users.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalPages = Math.ceil(users.length / itemsPerPage);
  const canApproveUsers = hasPermission('approve_users');
  const canRejectUsers = hasPermission('reject_users');
  const canSuspendUsers = hasPermission('suspend_users');
  const canEditUsers = hasPermission('edit_users');
  const canRestoreUsers = hasPermission('restore_users');
  const canApprovePhotos = hasPermission('approve_photos');
  const canRejectPhotos = hasPermission('reject_photos');

  // Refresh the server-backed list when the selected tab changes.
  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchStats();
    fetchDeletedUsersAction();
  }, [fetchStats, fetchDeletedUsersAction]);


  // Handle approve
  const handleApprove = (userId: number) => {
    setConfirmationModal({
      open: true,
      title: 'Approve User',
      message: 'Are you sure you want to approve this user?',
      type: 'info',
      onConfirm: async () => {
        setConfirmationModal({ ...confirmationModal, open: false });
        try {
          setActionLoading(userId);
          const response = await userService.approveUser(userId);

          if (response.success) {
            showSuccess(`User approved successfully! ${response.data?.message || ''}`);
            fetchUsers(); // Refresh list
          } else {
            showError(response.message || 'Failed to approve user');
          }
        } catch (err: any) {
          showError(err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  // Handle reject
  const handleReject = async () => {
    if (!rejectModal.userId) return;
    if (!rejectModal.reason.trim()) {
      showError('Please provide a rejection reason');
      return;
    }

    try {
      setActionLoading(rejectModal.userId);
      const response = await userService.rejectUser(rejectModal.userId, rejectModal.reason);

      if (response.success) {
        showSuccess('User rejected successfully');
        setRejectModal({ open: false, userId: null, reason: '' });
        fetchUsers(); // Refresh list
      } else {
        showError(response.message || 'Failed to reject user');
      }
    } catch (err: any) {
      showError(err);
    } finally {
      setActionLoading(null);
    }
  };

  // Handle approve photos
  const handleApprovePhotos = (userId: number) => {
    setConfirmationModal({
      open: true,
      title: 'Approve Photos',
      message: 'Are you sure you want to approve the new photos for this user?',
      type: 'info',
      onConfirm: async () => {
        setConfirmationModal({ ...confirmationModal, open: false });
        try {
          setActionLoading(userId);
          const response = await userService.approveUserPhotos(userId);

          if (response.success) {
            showSuccess('Photos approved successfully!');
            fetchUsers();
            fetchStats();
          } else {
            showError(response.message || 'Failed to approve photos');
          }
        } catch (err: any) {
          showError(err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  // Handle reject photos
  const handleRejectPhotos = async () => {
    if (!photoRejectModal.userId) return;
    if (!photoRejectModal.reason.trim()) {
      showError('Please provide a rejection reason');
      return;
    }

    try {
      setActionLoading(photoRejectModal.userId);
      const response = await userService.rejectUserPhotos(photoRejectModal.userId, photoRejectModal.reason);

      if (response.success) {
        showSuccess('Photos rejected successfully');
        setPhotoRejectModal({ open: false, userId: null, reason: '' });
        fetchUsers();
        fetchStats();
      } else {
        showError(response.message || 'Failed to reject photos');
      }
    } catch (err: any) {
      showError(err);
    } finally {
      setActionLoading(null);
    }
  };

  // Handle suspend
  const handleSuspend = (userId: number) => {
    setConfirmationModal({
      open: true,
      title: 'Suspend User',
      message: 'Are you sure you want to suspend this user?',
      type: 'warning',
      onConfirm: async () => {
        setConfirmationModal({ ...confirmationModal, open: false });
        try {
          setActionLoading(userId);
          const response = await userService.suspendUser(userId);

          if (response.success) {
            showSuccess('User suspended successfully');
            fetchUsers(); // Refresh list
          } else {
            showError(response.message || 'Failed to suspend user');
          }
        } catch (err: any) {
          showError(err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };



  // Handle activate (unsuspend/unblock a suspended user)
  const handleActivate = (userId: number) => {
    setConfirmationModal({
      open: true,
      title: 'Activate User',
      message: 'Are you sure you want to activate this user? Their account will be restored to active status.',
      type: 'info',
      onConfirm: async () => {
        setConfirmationModal({ ...confirmationModal, open: false });
        try {
          setActionLoading(userId);
          const response = await userService.unblockUser(userId);

          if (response.success) {
            showSuccess('User account activated successfully');
            // Optimistically update the user in state
            setAllUsers(prev =>
              prev.map(u =>
                u.user_id === userId ? { ...u, account_status: 'approved' } : u
              )
            );
            fetchStats(); // Refresh counts
          } else {
            showError(response.message || 'Failed to activate user');
          }
        } catch (err: any) {
          showError(err.message || 'An error occurred while activating the user');
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  // Handle restore
  const handleRestore = (userId: number) => {
    setConfirmationModal({
      open: true,
      title: 'Restore Account',
      message: 'Are you sure you want to restore this user account?',
      type: 'info',
      onConfirm: async () => {
        setConfirmationModal({ ...confirmationModal, open: false });
        try {
          setActionLoading(userId);
          const response = await userService.restoreUser(userId);

          if (response.success) {
            showSuccess('User account restored successfully');
            fetchUsers(); // Refresh list
            fetchDeletedUsersAction(); // Refresh deleted list
          } else {
            showError(response.message || 'Failed to restore user account');
          }
        } catch (err: any) {
          showError(err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleBulkDeleteSubmit = async () => {
    if (deleteModal.userIds.length === 0) return;
    if (!deleteModal.reason.trim()) {
      showError('Please provide a deletion reason');
      return;
    }
    if (deleteModal.deleteType === 'hard' && deleteModal.confirmText !== 'DELETE') {
      showError('Please type DELETE to confirm');
      return;
    }

    try {
      setActionLoading(deleteModal.userIds[0]);
      const response = await userService.deleteUsers(
        deleteModal.userIds,
        deleteModal.deleteType,
        deleteModal.reason
      );

      if (response.success) {
        showSuccess(response.message || 'Users deleted successfully');
        setDeleteModal({ open: false, userIds: [], deleteType: 'soft', reason: '', confirmText: '' });
        setSelectedUsers([]);
        fetchUsers();
        fetchStats();
        fetchDeletedUsersAction();
      } else {
        showError(response.message || 'Failed to delete users');
      }
    } catch (err: any) {
      showError(err.message || 'An error occurred while deleting users');
    } finally {
      setActionLoading(null);
    }
  };

  // Get status badge
  const getStatusBadge = (user: User) => {
    const journeyStatus = getJourneyStatus(user);

    const statusMap: Record<string, { label: string; className: string }> = {
      'pending_subscription': { label: 'Pending Subscription', className: 'bg-orange-light-5 text-orange' },
      'pending_profile': { label: 'Pending Profile', className: 'bg-blue-light-4 text-blue' },
      'pending_photos': { label: 'Pending Photos', className: 'bg-blue-light-4 text-blue' },
      'rejected_photos': { label: 'Rejected Photos', className: 'bg-red-light-5 text-red' },
      'pending_approval': { label: 'Pending Approval', className: 'bg-yellow-light-4 text-yellow-dark' },
      'active': { label: 'Active', className: 'bg-green-light-7 text-green' },
      'rejected': { label: 'Rejected', className: 'bg-red-light-5 text-red' },
      'suspended': { label: 'Suspended', className: 'bg-red-light-5 text-red' },
      'subscription_expiring': { label: 'Expires Soon', className: 'bg-yellow-light-4 text-yellow-dark' },
      'subscription_expired': { label: 'Expired', className: 'bg-gray-2 text-dark-5' },
    };

    const statusInfo = statusMap[journeyStatus] || { label: journeyStatus, className: 'bg-gray-2 text-dark-4' };

    return (
      <div className="flex flex-col gap-1">
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusInfo.className}`}>
          {statusInfo.label}
        </span>
        {(user.report_count || 0) > 0 && (
          <span className="inline-flex items-center text-[10px] font-bold text-red">
            ⚠️ Reported ({user.report_count})
          </span>
        )}
      </div>
    );
  };

  // Get primary photo
  const getPrimaryPhoto = (user: User) => {
    if (!user.photos || user.photos.length === 0) return null;
    const primary = user.photos.find(p => p.is_primary === 1) || user.photos[0];
    return primary.photo_url;
  };

  // Format date
  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'Never';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const languageNameMap: Record<string, string> = {
    en: 'English',
    hi: 'Hindi',
    mr: 'Marathi',
    ur: 'Urdu',
    ta: 'Tamil',
    te: 'Telugu',
    kn: 'Kannada',
    gu: 'Gujarati',
    or: 'Odia',
    bn: 'Bengali',
    pa: 'Punjabi',
    ml: 'Malayalam',
    as: 'Assamese',
    ne: 'Nepali',
  };

  const formatLanguageValue = (value: string | null | undefined): string => {
    if (!value || value.trim() === '') return '';
    const normalized = value.trim();
    return languageNameMap[normalized.toLowerCase()] || normalized
      .split('_')
      .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '')
      .join(' ');
  };

  const splitLanguageList = (value: string | null | undefined): string[] =>
    (value || '')
      .split(',')
      .map(formatLanguageValue)
      .filter(Boolean);

  const getUserLanguages = (user: User) => {
    const appLanguage = formatLanguageValue(user.language);
    const motherTongue = formatLanguageValue(user.mother_tongue || user.profile?.mother_tongue);
    const preferredTongues = splitLanguageList(user.preferred_mother_tongue || user.preferences?.preferred_mother_tongue);

    return { appLanguage, motherTongue, preferredTongues };
  };

  // Normalize onboarding stage labels for consistent UI.
  const getOnboardingStageLabel = (user: User): string => {
    const journeyStatus = getJourneyStatus(user);
    if (journeyStatus === 'pending_subscription') {
      return 'Waiting: Subscription';
    }
    if (journeyStatus === 'pending_approval') {
      return 'Awaiting Admin Approval';
    }

    const stage = user.onboarding_status?.current_stage;
    if (!stage) return 'N/A';

    if (stage.toLowerCase() === 'other') {
      return 'Onboarding In Progress';
    }

    return stage
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const tabs = [
    { id: 'all' as TabType, label: 'All Users', count: stats.all_users || allUsers.length },
    { id: 'active' as TabType, label: 'Active Profiles', count: stats.active },
    { id: 'paid' as TabType, label: 'Paid Users', count: stats.paid_users ?? 0 },
    { id: 'rejected_review' as TabType, label: 'Rejected Profiles', count: stats.rejected + stats.rejected_photos },
    { id: 'pending_approval' as TabType, label: 'Pending Approval', count: stats.pending_approval + stats.pending_photos },
    { id: 'pending_review' as TabType, label: 'Pending Profile', count: stats.pending_profile },
    { id: 'pending_subscription' as TabType, label: 'Pending Subscription', count: stats.pending_subscription },
    { id: 'subscription_expiring' as TabType, label: 'Expiring in 15 Days', count: stats.subscription_expiring },
    { id: 'subscription_expired' as TabType, label: 'Subscription Expired', count: stats.subscription_expired },
    { id: 'suspended' as TabType, label: 'Suspended/Banned', count: stats.suspended },
    { id: 'same_gender_preference' as TabType, label: 'Same Gender Pref', count: allUsers.filter(hasSameGenderPreference).length },
    { id: 'deleted' as TabType, label: 'Deleted Accounts', count: stats.deleted || deletedUsers.length },
  ];

  return (
    <PermissionGate permission="view_users">
      <Breadcrumb pageName="👥 User Management" />

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        {/* Tabs - Scrollable Pill Bar */}
        <div className="border-b border-stroke dark:border-dark-3">
          <div className="flex overflow-x-auto custom-scrollbar gap-2 p-4 sm:p-6 whitespace-nowrap">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`flex-shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${activeTab === tab.id
                  ? 'bg-primary text-white shadow-md'
                  : 'bg-gray-2 text-dark-4 hover:bg-gray-3 dark:bg-dark-2 dark:text-dark-6 dark:hover:bg-dark-3'
                  }`}
              >
                {tab.label}
                {tab.count > 0 && (
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${activeTab === tab.id ? 'bg-white/20' : 'bg-dark-4/20'
                    }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-7.5">
          {/* Active Filter Badge */}
          {stageFilter && stageFilter !== 'all' && (
            <div className="mb-4 flex items-center justify-between rounded-lg bg-primary/5 px-4 py-2 border border-primary/10">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-dark-4 dark:text-dark-6">Filtering by:</span>
                <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-white capitalize">
                  {stageFilter.startsWith('reached_') 
                    ? `Completed ${stageFilter.replace('reached_', '').replace('_', ' ')}` 
                    : `Stuck at ${stageFilter}`}
                </span>
              </div>
              <button 
                onClick={() => router.push('/admin/users')}
                className="text-xs font-bold text-primary hover:underline hover:text-primary-dark transition"
              >
                Clear Filter & Show All
              </button>
            </div>
          )}

          {/* Filters Bar */}
          <div className="mb-6 flex flex-wrap items-center gap-4">
            {/* Search */}
            <div className="flex-grow min-w-[300px]">
              <div className="relative">
                <input
                  type="search"
                  placeholder="Search users by name, email, or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-stroke bg-white px-4 py-3 pl-11 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                />
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-dark-5">
                  <svg className="fill-current" width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M18.875 17.6562L14.375 13.1562C15.3438 11.9688 15.9375 10.4688 15.9375 8.84375C15.9375 4.9375 12.75 1.75 8.84375 1.75C4.9375 1.75 1.75 4.9375 1.75 8.84375C1.75 12.75 4.9375 15.9375 8.84375 15.9375C10.4688 15.9375 11.9688 15.3438 13.1562 14.375L17.6562 18.875C17.8125 19.0312 18.0312 19.125 18.25 19.125C18.4688 19.125 18.6875 19.0312 18.8438 18.875C19.1875 18.5312 19.1875 17.9688 18.875 17.6562ZM3.5 8.84375C3.5 5.90625 5.90625 3.5 8.84375 3.5C11.7812 3.5 14.1875 5.90625 14.1875 8.84375C14.1875 11.7812 11.7812 14.1875 8.84375 14.1875C5.90625 14.1875 3.5 11.7812 3.5 8.84375Z" />
                  </svg>
                </span>
              </div>
            </div>

            {/* Gender Filter */}
            <div className="min-w-[150px]">
              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
                className="w-full rounded-lg border border-stroke bg-white px-4 py-3 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white appearance-none"
                style={{ backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem center', backgroundSize: '1em' }}
              >
                <option value="all">All Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Date Range */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="rounded-lg border border-stroke bg-white px-4 py-3 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                placeholder="Start Date"
              />
              <span className="text-dark-5">to</span>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="rounded-lg border border-stroke bg-white px-4 py-3 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                placeholder="End Date"
              />
            </div>

            {/* Clear All */}
            {(genderFilter !== 'all' || dateRange.start || dateRange.end || searchQuery) && (
              <button
                onClick={() => {
                  setGenderFilter('all');
                  setDateRange({ start: '', end: '' });
                  setSearchQuery('');
                }}
                className="text-sm font-bold text-red hover:underline"
              >
                Clear All
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={loading || users.length === 0}
              className="rounded-lg bg-primary px-4 py-3 text-sm font-bold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              Download CSV
            </button>

            {isPrimaryAdmin && selectedUsers.length > 0 && (
              <div className="flex items-center gap-3 bg-red/10 border border-red/20 px-4 py-2.5 rounded-lg ml-auto">
                <span className="text-sm font-semibold text-red">
                  Selected: {selectedUsers.length} user(s)
                </span>
                <button
                  onClick={() => setDeleteModal({ open: true, userIds: selectedUsers, deleteType: 'soft', reason: '', confirmText: '' })}
                  className="rounded-lg bg-red px-3 py-1.5 text-xs font-bold text-white hover:bg-red-dark transition shadow-sm"
                >
                  Delete Selected
                </button>
              </div>
            )}
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-dhol-500 border-r-transparent"></div>
                <p className="mt-4 text-dark-5">Loading users...</p>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-800 mb-4">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              <button
                onClick={fetchUsers}
                className="mt-2 text-sm text-red-600 dark:text-red-400 hover:underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* Users Table */}
          {!loading && !error && (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-stroke dark:border-dark-3">
                    {isPrimaryAdmin && (
                      <th className="px-4 py-3 text-left w-10">
                        <input
                          type="checkbox"
                          checked={paginatedUsers.length > 0 && paginatedUsers.every(u => selectedUsers.includes(u.user_id))}
                          onChange={(e) => {
                            if (e.target.checked) {
                              const idsToSelect = paginatedUsers.map(u => u.user_id);
                              setSelectedUsers(prev => Array.from(new Set([...prev, ...idsToSelect])));
                            } else {
                              const idsToRemove = paginatedUsers.map(u => u.user_id);
                              setSelectedUsers(prev => prev.filter(id => !idsToRemove.includes(id)));
                            }
                          }}
                          className="h-4 w-4 rounded border-stroke text-primary focus:ring-primary cursor-pointer"
                        />
                      </th>
                    )}
                    {activeTab === 'deleted' ? (
                      <>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">User</th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Contact</th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white w-1/3">Reason for Deletion</th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Deleted On</th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-dark dark:text-white">Actions</th>
                      </>
                    ) : activeTab === 'rejected_review' ? (
                      <>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">User</th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Contact</th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white w-1/3">Rejection Reason</th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Status</th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-dark dark:text-white">Actions</th>
                      </>
                    ) : (
                      <>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          Photo
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          User Details
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          Account Info
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          Languages
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          Status
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          Onboarding
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          App
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          {activeTab === 'subscription_expiring'
                            ? 'Expires On'
                            : renderSortableDateHeader('payment_date', 'Payment Date')}
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                          {renderSortableDateHeader('created_at', 'Created')}
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-dark dark:text-white">
                          Actions
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.length === 0 ? (
                    <tr className="border-b border-stroke dark:border-dark-3">
                      <td colSpan={(activeTab === 'deleted' || activeTab === 'rejected_review' ? 5 : 10) + (isPrimaryAdmin ? 1 : 0)} className="px-4 py-8 text-center text-body-sm text-dark-4 dark:text-dark-6">
                        No users found.
                      </td>
                    </tr>
                  ) : (
                    paginatedUsers.map((user) => (
                      <tr key={user.user_id} className={`border-b border-stroke dark:border-dark-3 hover:bg-gray-2 dark:hover:bg-dark-2 ${selectedUsers.includes(user.user_id) ? 'bg-primary/5 dark:bg-primary/10' : ''}`}>
                        {isPrimaryAdmin && (
                          <td className="px-4 py-3 w-10">
                            <input
                              type="checkbox"
                              checked={selectedUsers.includes(user.user_id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedUsers(prev => [...prev, user.user_id]);
                                } else {
                                  setSelectedUsers(prev => prev.filter(id => id !== user.user_id));
                                }
                              }}
                              className="h-4 w-4 rounded border-stroke text-primary focus:ring-primary cursor-pointer"
                            />
                          </td>
                        )}
                        {activeTab === 'deleted' ? (
                          <>
                            <td className="px-4 py-3">
                              <div className="font-medium text-dark dark:text-white">{user.full_name || 'N/A'}</div>
                              <div className="text-xs text-dark-4 dark:text-dark-6">ID: {user.user_id}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-sm text-dark dark:text-white">{user.email}</div>
                              <div className="text-xs text-dark-4 dark:text-dark-6">{user.mobile_number}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="rounded-lg bg-gray-2 p-2 text-sm text-dark-4 dark:bg-dark-2 dark:text-dark-6 italic">
                                "{user.deletion_reason || 'No reason provided'}"
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-dark-4 dark:text-dark-6">
                              {formatDate(user.deleted_at)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-2">
                                {canRestoreUsers && (
                                  <button
                                    onClick={() => handleRestore(user.user_id)}
                                    disabled={actionLoading === user.user_id}
                                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-dark transition disabled:opacity-50"
                                  >
                                    {actionLoading === user.user_id ? '...' : 'Restore Account'}
                                  </button>
                                )}
                                {canEditUsers && (
                                  <button
                                    onClick={() => router.push(`/admin/users/${user.user_id}/edit?tab=${activeTab}`)}
                                    className="rounded-lg border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-white transition"
                                  >
                                    Edit
                                  </button>
                                )}
                                <button
                                  onClick={() => router.push(`/admin/users/${user.user_id}?tab=${activeTab}`)}
                                  className="rounded-lg border border-stroke px-3 py-1.5 text-xs font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition"
                                >
                                  View
                                </button>
                              </div>
                            </td>
                          </>
                        ) : activeTab === 'rejected_review' ? (
                          <>
                            <td className="px-4 py-3">
                              <div className="font-medium text-dark dark:text-white">{user.full_name || 'N/A'}</div>
                              <div className="text-xs text-dark-4 dark:text-dark-6">ID: {user.user_id}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-sm text-dark dark:text-white">{user.email}</div>
                              <div className="text-xs text-dark-4 dark:text-dark-6">{user.mobile_number}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="rounded-lg bg-red-light-5 px-3 py-2 text-sm text-red italic animate-pulse">
                                "{user.rejection_reason || 'No reason provided'}"
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {getStatusBadge(user)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-2">
                                {canApproveUsers && getJourneyStatus(user) === 'rejected' && (
                                  <button
                                    onClick={() => handleApprove(user.user_id)}
                                    disabled={actionLoading === user.user_id}
                                    className="rounded-lg bg-green px-3 py-1.5 text-xs font-medium text-white hover:bg-green-dark transition disabled:opacity-50"
                                  >
                                    {actionLoading === user.user_id ? '...' : 'Re-verify & Approve'}
                                  </button>
                                )}
                                {canEditUsers && (
                                  <button
                                    onClick={() => router.push(`/admin/users/${user.user_id}/edit?tab=${activeTab}`)}
                                    className="rounded-lg border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-white transition"
                                  >
                                    Edit
                                  </button>
                                )}
                                <button
                                  onClick={() => router.push(`/admin/users/${user.user_id}?tab=${activeTab}`)}
                                  className="rounded-lg border border-stroke px-3 py-1.5 text-xs font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition"
                                >
                                  View
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-4 py-3">
                              <div className="h-10 w-10 flex-shrink-0 relative rounded-full overflow-hidden">
                                {getPrimaryPhoto(user) ? (
                                  <Image
                                    src={getPrimaryPhoto(user)!}
                                    alt={user.full_name || 'User'}
                                    fill
                                    className="object-cover cursor-pointer hover:opacity-80 transition"
                                    onClick={() => setPreviewImage(getPrimaryPhoto(user))}
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${user.full_name || 'User'}&background=random`;
                                    }}
                                    unoptimized
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center rounded-full bg-gray-2 text-xs font-medium text-dark-5 dark:bg-dark-2 dark:text-dark-6">
                                    {user.full_name?.charAt(0) || 'U'}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-dark dark:text-white leading-tight">
                                {user.full_name || 'N/A'}
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                {user.gender && (
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${user.gender.toLowerCase() === 'male' ? 'bg-blue-light-5 text-blue' : 'bg-red-light-5 text-red'}`}>
                                    {user.gender.charAt(0)}
                                  </span>
                                )}
                                <span className="text-xs text-dark-4 dark:text-dark-6">
                                  ID: {user.user_id}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-body-sm text-dark dark:text-white font-medium">
                                {user.email}
                              </div>
                              <div className="text-xs text-dark-4 dark:text-dark-6 mt-0.5">
                                {user.mobile_number || 'No Phone'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {(() => {
                                const { appLanguage, motherTongue, preferredTongues } = getUserLanguages(user);
                                const hasLanguages = appLanguage || motherTongue || preferredTongues.length > 0;

                                if (!hasLanguages) {
                                  return <span className="text-xs text-dark-4 dark:text-dark-6">N/A</span>;
                                }

                                return (
                                  <div className="max-w-[180px] space-y-1">
                                    {appLanguage && (
                                      <div className="text-xs text-dark-4 dark:text-dark-6">
                                        App: <span className="font-semibold text-dark dark:text-white">{appLanguage}</span>
                                      </div>
                                    )}
                                    {motherTongue && (
                                      <div className="text-xs text-dark-4 dark:text-dark-6">
                                        Mother: <span className="font-semibold text-dark dark:text-white">{motherTongue}</span>
                                      </div>
                                    )}
                                    {preferredTongues.length > 0 && (
                                      <div className="flex flex-wrap gap-1">
                                        {preferredTongues.slice(0, 2).map((language) => (
                                          <span key={language} className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                            {language}
                                          </span>
                                        ))}
                                        {preferredTongues.length > 2 && (
                                          <span className="rounded-md bg-gray-2 px-2 py-0.5 text-[10px] font-semibold text-dark-5 dark:bg-dark-3 dark:text-dark-6">
                                            +{preferredTongues.length - 2}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="px-4 py-3">
                              {getStatusBadge(user)}
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex rounded-lg bg-gray-100 dark:bg-dark-3 px-2 py-1 text-xs font-semibold text-dark-5 dark:text-dark-6">
                                {getOnboardingStageLabel(user)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-body-sm text-dark dark:text-white">
                              {user.app_version || 'v1.0'}
                            </td>
                            <td className="px-4 py-3 text-body-sm text-dark-4 dark:text-dark-6">
                              {activeTab === 'subscription_expiring'
                                ? formatDate(getExpiringSubscriptionEndDate(user))
                                : getLatestPaymentDate(user) ? formatDate(getLatestPaymentDate(user)) : 'N/A'}
                            </td>
                            <td className="px-4 py-3 text-body-sm text-dark-4 dark:text-dark-6">
                              {formatDate(user.created_at)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-2">
                                {(canApproveUsers || canRejectUsers) && ['pending_subscription', 'pending_profile', 'pending_approval'].includes(getJourneyStatus(user)) && (
                                  <>
                                    {canApproveUsers && (
                                      <button
                                        onClick={() => handleApprove(user.user_id)}
                                        disabled={actionLoading === user.user_id || getJourneyStatus(user) !== 'pending_approval'}
                                        className={`rounded-lg px-3 py-1.5 text-xs font-medium text-white transition disabled:opacity-50 disabled:cursor-not-allowed ${getJourneyStatus(user) === 'pending_approval' ? 'bg-green hover:bg-green-dark' : 'bg-gray-400'
                                          }`}
                                        title={getJourneyStatus(user) === 'pending_subscription' ? 'Awaiting Active Subscription' : getJourneyStatus(user) === 'pending_profile' ? 'Awaiting Profile' : ''}
                                      >
                                        {actionLoading === user.user_id ? '...' : getJourneyStatus(user) === 'pending_subscription' ? 'Wait Subscription' : getJourneyStatus(user) === 'pending_profile' ? 'Wait Profile' : 'Approve'}
                                      </button>
                                    )}
                                    {canRejectUsers && (
                                      <button
                                        onClick={() => setRejectModal({ open: true, userId: user.user_id, reason: '' })}
                                        disabled={actionLoading === user.user_id}
                                        className="rounded-lg bg-red px-3 py-1.5 text-xs font-medium text-white hover:bg-red-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        Reject
                                      </button>
                                    )}
                                  </>
                                )}
                                {getJourneyStatus(user) === 'pending_photos' && (canApprovePhotos || canRejectPhotos) && (
                                  <>
                                    {canApprovePhotos && (
                                      <button
                                        onClick={() => handleApprovePhotos(user.user_id)}
                                        disabled={actionLoading === user.user_id}
                                        className="rounded-lg bg-green px-3 py-1.5 text-xs font-medium text-white hover:bg-green-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        {actionLoading === user.user_id ? '...' : 'Approve Photos'}
                                      </button>
                                    )}
                                    {canRejectPhotos && (
                                      <button
                                        onClick={() => setPhotoRejectModal({ open: true, userId: user.user_id, reason: '' })}
                                        disabled={actionLoading === user.user_id}
                                        className="rounded-lg bg-red px-3 py-1.5 text-xs font-medium text-white hover:bg-red-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        Reject Photos
                                      </button>
                                    )}
                                  </>
                                )}
                                {canSuspendUsers && getJourneyStatus(user) === 'active' && (
                                  <button
                                    onClick={() => handleSuspend(user.user_id)}
                                    disabled={actionLoading === user.user_id}
                                    className="rounded-lg bg-orange-light-5 px-3 py-1.5 text-xs font-medium text-red hover:bg-orange-light-4 transition disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    {actionLoading === user.user_id ? '...' : 'Suspend'}
                                  </button>
                                )}
                                {canSuspendUsers && getJourneyStatus(user) === 'suspended' && (
                                  <button
                                    onClick={() => handleActivate(user.user_id)}
                                    disabled={actionLoading === user.user_id}
                                    className="rounded-lg bg-green px-3 py-1.5 text-xs font-medium text-white hover:bg-green-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    {actionLoading === user.user_id ? (
                                      <span className="inline-flex items-center gap-1">
                                        <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-solid border-white border-r-transparent" />
                                        Activating...
                                      </span>
                                    ) : 'Activate'}
                                  </button>
                                )}
                                {canRestoreUsers && (user.account_status === 'inactive' || user.account_status === 'deleted') && getJourneyStatus(user) !== 'pending_approval' && (
                                  <button
                                    onClick={() => handleRestore(user.user_id)}
                                    disabled={actionLoading === user.user_id}
                                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    {actionLoading === user.user_id ? '...' : 'Restore'}
                                  </button>
                                )}
                                {canEditUsers && (
                                  <button
                                    onClick={() => router.push(`/admin/users/${user.user_id}/edit?tab=${activeTab}`)}
                                    className="rounded-lg border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-white transition"
                                  >
                                    Edit
                                  </button>
                                )}
                                <button
                                  onClick={() => router.push(`/admin/users/${user.user_id}?tab=${activeTab}`)}
                                  className="rounded-lg border border-stroke px-3 py-1.5 text-xs font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition"
                                >
                                  View
                                </button>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )
          }

          {/* Pagination */}
          {
            !loading && !error && users.length > 0 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                totalItems={users.length}
                itemsPerPage={itemsPerPage}
              />
            )
          }
        </div >
      </div >

      {/* Reject Modal */}
      <BaseModal
        isOpen={rejectModal.open}
        onClose={() => setRejectModal({ open: false, userId: null, reason: '' })}
        containerClassName="max-w-md p-6"
      >
        <h3 className="mb-4 text-heading-6 font-bold text-dark dark:text-white">
          Reject User
        </h3>
        <p className="mb-4 text-body-sm text-dark-4 dark:text-dark-6">
          Please provide a reason for rejecting this user:
        </p>
        <textarea
          value={rejectModal.reason}
          onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
          placeholder="Enter rejection reason..."
          rows={4}
          className="w-full rounded-lg border border-stroke bg-transparent px-4 py-3 outline-none focus:border-primary dark:border-strokedark mb-4"
          required
        />
        <div className="flex gap-3">
          <button
            onClick={() => setRejectModal({ open: false, userId: null, reason: '' })}
            className="flex-1 rounded-lg border border-stroke px-4 py-2 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleReject}
            disabled={actionLoading === rejectModal.userId || !rejectModal.reason.trim()}
            className="flex-1 rounded-lg bg-red px-4 py-2 font-medium text-white hover:bg-red-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {actionLoading === rejectModal.userId ? 'Rejecting...' : 'Reject User'}
          </button>
        </div>
      </BaseModal>

      {/* Photo Reject Modal */}
      <BaseModal
        isOpen={photoRejectModal.open}
        onClose={() => setPhotoRejectModal({ open: false, userId: null, reason: '' })}
        containerClassName="max-w-md p-6"
      >
        <h3 className="mb-4 text-heading-6 font-bold text-dark dark:text-white">
          Reject Photos
        </h3>
        <p className="mb-4 text-body-sm text-dark-4 dark:text-dark-6">
          Please provide a reason for rejecting these photos:
        </p>
        <textarea
          value={photoRejectModal.reason}
          onChange={(e) => setPhotoRejectModal({ ...photoRejectModal, reason: e.target.value })}
          placeholder="Enter rejection reason..."
          rows={4}
          className="w-full rounded-lg border border-stroke bg-transparent px-4 py-3 outline-none focus:border-primary dark:border-strokedark mb-4"
          required
        />
        <div className="flex gap-3">
          <button
            onClick={() => setPhotoRejectModal({ open: false, userId: null, reason: '' })}
            className="flex-1 rounded-lg border border-stroke px-4 py-2 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleRejectPhotos}
            disabled={actionLoading === photoRejectModal.userId || !photoRejectModal.reason.trim()}
            className="flex-1 rounded-lg bg-red px-4 py-2 font-medium text-white hover:bg-red-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {actionLoading === photoRejectModal.userId ? 'Rejecting...' : 'Reject Photos'}
          </button>
        </div>
      </BaseModal>

      {/* Confirmation Modal */}
      <ConfirmationModal
        open={confirmationModal.open}
        title={confirmationModal.title}
        message={confirmationModal.message}
        type={confirmationModal.type}
        onConfirm={confirmationModal.onConfirm}
        onCancel={() => setConfirmationModal({ ...confirmationModal, open: false })}
        loading={actionLoading !== null}
      />

      {/* Toast */}
      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={hideToast}
      />

      {/* Bulk Delete Modal (Primary Admin Only) */}
      {isPrimaryAdmin && (
        <BaseModal
          isOpen={deleteModal.open}
          onClose={() => setDeleteModal({ open: false, userIds: [], deleteType: 'soft', reason: '', confirmText: '' })}
          containerClassName="max-w-md p-6"
        >
          <h3 className="mb-4 text-heading-6 font-bold text-dark dark:text-white flex items-center gap-2">
            🚨 Delete {deleteModal.userIds.length} User(s)
          </h3>
          <p className="mb-4 text-body-sm text-dark-4 dark:text-dark-6">
            You are performing a delete operation for <span className="font-bold">{deleteModal.userIds.length}</span> user account(s). This action is highly sensitive.
          </p>

          <div className="mb-4">
            <label className="mb-2.5 block text-sm font-medium text-dark dark:text-white">
              Deletion Type
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="deleteType"
                  value="soft"
                  checked={deleteModal.deleteType === 'soft'}
                  onChange={() => setDeleteModal(prev => ({ ...prev, deleteType: 'soft' }))}
                  className="h-4 w-4 text-primary"
                />
                <span className="text-sm font-medium text-dark dark:text-white">Soft Delete (Status Only)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="deleteType"
                  value="hard"
                  checked={deleteModal.deleteType === 'hard'}
                  onChange={() => setDeleteModal(prev => ({ ...prev, deleteType: 'hard' }))}
                  className="h-4 w-4 text-red"
                />
                <span className="text-sm font-medium text-red font-bold">Hard Delete (Purge DB)</span>
              </label>
            </div>
          </div>

          <div className="mb-4">
            <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
              Reason for Deletion
            </label>
            <textarea
              value={deleteModal.reason}
              onChange={(e) => setDeleteModal(prev => ({ ...prev, reason: e.target.value }))}
              placeholder="Provide justification for deletion..."
              rows={3}
              className="w-full rounded-lg border border-stroke bg-transparent px-4 py-3 outline-none focus:border-primary dark:border-strokedark"
              required
            />
          </div>

          {deleteModal.deleteType === 'hard' && (
            <div className="mb-4 bg-red/5 border border-red/20 p-4 rounded-lg">
              <p className="text-xs text-red font-semibold mb-2">
                ⚠️ WARNING: Hard delete will permanently delete the user(s) and all linked data (photos, subscriptions, chats, matches) from the database. This action CANNOT be undone.
              </p>
              <label className="mb-2 block text-xs font-bold text-red uppercase">
                Type 'DELETE' to confirm
              </label>
              <input
                type="text"
                value={deleteModal.confirmText}
                onChange={(e) => setDeleteModal(prev => ({ ...prev, confirmText: e.target.value }))}
                placeholder="DELETE"
                className="w-full rounded-lg border border-red bg-transparent px-4 py-2 outline-none text-red font-bold"
              />
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => setDeleteModal({ open: false, userIds: [], deleteType: 'soft', reason: '', confirmText: '' })}
              className="flex-1 rounded-lg border border-stroke px-4 py-2 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleBulkDeleteSubmit}
              disabled={
                actionLoading !== null ||
                !deleteModal.reason.trim() ||
                (deleteModal.deleteType === 'hard' && deleteModal.confirmText !== 'DELETE')
              }
              className={`flex-1 rounded-lg px-4 py-2 font-medium text-white transition disabled:opacity-50 disabled:cursor-not-allowed ${
                deleteModal.deleteType === 'hard' ? 'bg-red hover:bg-red-dark' : 'bg-primary hover:bg-primary-dark'
              }`}
            >
              {actionLoading !== null ? 'Processing...' : 'Confirm'}
            </button>
          </div>
        </BaseModal>
      )}

      {/* Image Preview Modal */}
      <ImagePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        imageUrl={previewImage}
        altText="User Photo"
      />
    </PermissionGate>
  );
}

export default function UsersPage() {
  return (
    <Suspense fallback={null}>
      <UsersContent />
    </Suspense>
  );
}
