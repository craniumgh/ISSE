'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import { PermissionGate } from '@/components/Auth/PermissionGate';
import { Pagination } from '@/components/ui/Pagination';
import { loginLeadService, LoginLead, LoginLeadStats } from '@/services/api/login-lead.service';
import { FiAlertCircle, FiClock, FiFilter, FiMail, FiPhone, FiSearch, FiUserCheck, FiUsers } from 'react-icons/fi';

const REASON_OPTIONS = [
  { value: 'all', label: 'All reasons' },
  { value: 'no_account_email', label: 'No account - email' },
  { value: 'no_account_mobile', label: 'No account - mobile' },
  { value: 'no_active_subscription', label: 'No active subscription' },
  { value: 'otp_sent_email', label: 'OTP sent - email' },
  { value: 'otp_sent_mobile', label: 'OTP sent - mobile' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending_approval', label: 'Pending approval' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'blocked', label: 'Blocked' },
];

const emptyStats: LoginLeadStats = {
  total_leads: 0,
  today_leads: 0,
  email_leads: 0,
  mobile_leads: 0,
  missing_subscription_leads: 0,
  incomplete_profile_leads: 0,
};

const formatDateTime = (value: string | null) => {
  if (!value) return 'Never';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
};

const humanize = (value: string | null) => {
  if (!value) return 'Not available';
  return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const leadPriority = (lead: LoginLead) => {
  if (lead.has_active_subscription === 0) return 'Payment follow-up';
  if (lead.profile_completed === 0 || lead.preferences_completed === 0) return 'Complete profile';
  return 'Login intent';
};

const priorityClass = (lead: LoginLead) => {
  if (lead.has_active_subscription === 0) return 'bg-red-light-5 text-red border-red/10';
  if (lead.profile_completed === 0 || lead.preferences_completed === 0) return 'bg-warning-light-5 text-warning border-warning/10';
  return 'bg-green-light-5 text-green border-green/10';
};

function StatCard({
  title,
  value,
  icon,
  detail,
}: {
  title: string;
  value: number;
  icon: ReactNode;
  detail: string;
}) {
  return (
    <div className="rounded-[10px] border border-stroke bg-white p-5 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-dark-5 dark:text-dark-6">{title}</p>
          <p className="mt-2 text-2xl font-bold text-dark dark:text-white">{value.toLocaleString('en-IN')}</p>
          <p className="mt-1 text-xs text-dark-4 dark:text-dark-6">{detail}</p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
      </div>
    </div>
  );
}

function LeadsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const page = Math.max(Number(searchParams.get('page')) || 1, 1);
  const q = searchParams.get('q') || '';
  const source = searchParams.get('source') || 'all';
  const reason = searchParams.get('reason') || 'all';
  const status = searchParams.get('status') || 'all';

  const [leads, setLeads] = useState<LoginLead[]>([]);
  const [stats, setStats] = useState<LoginLeadStats>(emptyStats);
  const [pagination, setPagination] = useState({ total_items: 0, current_page: 1, total_pages: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const updateFilters = useCallback((updates: Record<string, string | number | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '' || value === 'all') {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    });
    if (!Object.prototype.hasOwnProperty.call(updates, 'page')) {
      params.delete('page');
    }
    router.push(`/admin/leads?${params.toString()}`, { scroll: false });
  }, [router, searchParams]);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await loginLeadService.getLoginLeads({
        page,
        limit: 20,
        q,
        source: source === 'email' || source === 'mobile' ? source : 'all',
        reason,
        status,
      });

      if (response.success && response.data) {
        setLeads(response.data.leads);
        setStats(response.data.stats);
        setPagination(response.data.pagination);
      } else {
        setError(response.message || 'Failed to fetch login leads');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An error occurred while fetching login leads';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [page, q, source, reason, status]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const hasFilters = useMemo(() => Boolean(q || source !== 'all' || reason !== 'all' || status !== 'all'), [q, source, reason, status]);

  return (
    <PermissionGate permission="view_users">
      <Breadcrumb pageName="Login Leads" />

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Leads" value={stats.total_leads} icon={<FiUsers className="text-xl" />} detail="Unique login/signup intents" />
        <StatCard title="Today" value={stats.today_leads} icon={<FiClock className="text-xl" />} detail="Leads active today" />
        <StatCard title="Needs Payment" value={stats.missing_subscription_leads} icon={<FiAlertCircle className="text-xl" />} detail="No active subscription" />
        <StatCard title="Incomplete Profile" value={stats.incomplete_profile_leads} icon={<FiUserCheck className="text-xl" />} detail="Profile or preferences pending" />
      </div>

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark">
        <div className="border-b border-stroke p-5 dark:border-dark-3">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="text-xl font-bold text-dark dark:text-white">App Login Leads</h2>
              <p className="mt-1 text-sm text-dark-5 dark:text-dark-6">
                Clean view of users who tried email login, mobile OTP, signup link, or incomplete profile flow.
              </p>
            </div>
            {hasFilters && (
              <button
                onClick={() => router.push('/admin/leads')}
                className="inline-flex items-center justify-center rounded-md border border-stroke px-4 py-2 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-5" />
              <input
                value={q}
                onChange={(event) => updateFilters({ q: event.target.value })}
                placeholder="Search name, email, phone"
                className="w-full rounded-md border border-stroke bg-white py-2.5 pl-10 pr-3 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>

            <select
              value={source}
              onChange={(event) => updateFilters({ source: event.target.value })}
              className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            >
              <option value="all">All sources</option>
              <option value="email">Email</option>
              <option value="mobile">Mobile OTP</option>
            </select>

            <select
              value={reason}
              onChange={(event) => updateFilters({ reason: event.target.value })}
              className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            >
              {REASON_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>

            <select
              value={status}
              onChange={(event) => updateFilters({ status: event.target.value })}
              className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>

        {error ? (
          <div className="p-8 text-center">
            <FiAlertCircle className="mx-auto mb-3 text-3xl text-red" />
            <p className="font-medium text-dark dark:text-white">{error}</p>
            <button onClick={fetchLeads} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white">Retry</button>
          </div>
        ) : loading ? (
          <div className="p-10 text-center text-dark-5 dark:text-dark-6">Loading login leads...</div>
        ) : leads.length === 0 ? (
          <div className="p-10 text-center">
            <FiFilter className="mx-auto mb-3 text-3xl text-dark-5" />
            <p className="font-medium text-dark dark:text-white">No leads found</p>
            <p className="mt-1 text-sm text-dark-5 dark:text-dark-6">Try changing filters or wait for new app login attempts.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px]">
                <thead>
                  <tr className="border-b border-stroke bg-gray-2 text-left dark:border-dark-3 dark:bg-dark-2">
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Lead</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Source</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Reason</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Priority</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Profile State</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Attempts</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Last Attempt</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => (
                    <tr key={lead.lead_id} className="border-b border-stroke last:border-b-0 hover:bg-gray-2/50 dark:border-dark-3 dark:hover:bg-dark-2/50">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-dark dark:text-white">{lead.full_name || lead.email || lead.mobile_number || 'Unknown lead'}</div>
                        <div className="mt-1 flex flex-col gap-1 text-xs text-dark-5 dark:text-dark-6">
                          {lead.email && <span className="inline-flex items-center gap-1"><FiMail /> {lead.email}</span>}
                          {lead.mobile_number && <span className="inline-flex items-center gap-1"><FiPhone /> {lead.mobile_number}</span>}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{humanize(lead.source)}</span>
                      </td>
                      <td className="px-5 py-4 text-sm text-dark dark:text-white">{humanize(lead.lead_reason)}</td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${priorityClass(lead)}`}>{leadPriority(lead)}</span>
                      </td>
                      <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">
                        <div>Status: <span className="font-medium text-dark dark:text-white">{humanize(lead.account_status)}</span></div>
                        <div>Profile: {lead.profile_completed ? 'Done' : 'Pending'} | Preferences: {lead.preferences_completed ? 'Done' : 'Pending'}</div>
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold text-dark dark:text-white">{lead.attempt_count.toLocaleString('en-IN')}</td>
                      <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{formatDateTime(lead.last_attempt_at)}</td>
                      <td className="px-5 py-4">
                        {lead.user_id ? (
                          <Link href={`/admin/users/${lead.user_id}`} className="text-sm font-semibold text-primary hover:underline">
                            View user
                          </Link>
                        ) : (
                          <span className="text-sm text-dark-5 dark:text-dark-6">No user yet</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 pb-5">
              <Pagination
                currentPage={pagination.current_page}
                totalPages={pagination.total_pages}
                totalItems={pagination.total_items}
                itemsPerPage={pagination.limit}
                onPageChange={(nextPage) => updateFilters({ page: nextPage })}
              />
            </div>
          </>
        )}
      </div>
    </PermissionGate>
  );
}

export default function LoginLeadsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-dark-5 dark:text-dark-6">Loading login leads...</div>}>
      <LeadsContent />
    </Suspense>
  );
}
