'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import { Pagination } from '@/components/ui/Pagination';
import { useAuth } from '@/contexts/AuthContext';
import type {
  HighClassPagination,
  HighClassProfileDetails,
  HighClassProfileSummary,
  HighClassScoreSettings,
  HighClassStats,
} from '@/services/api/high-class-profile.service';
import { highClassProfileService, isPrimaryEliteAdmin } from '@/services/api/high-class-profile.service';
import {
  FiAlertCircle,
  FiEye,
  FiExternalLink,
  FiDownload,
  FiFilter,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiSettings,
  FiShield,
  FiStar,
  FiTrendingUp,
  FiX,
} from 'react-icons/fi';

const emptyStats: HighClassStats = {
  scored_profiles: 0,
  qualified_profiles: 0,
  elite_profiles: 0,
  high_class_profiles: 0,
  stale_profiles: 0,
  average_score: 0,
  last_calculated_at: null,
};

const defaultSettings: HighClassScoreSettings = {
  min_score: 80,
  min_income_lpa: 20,
  elite_score: 90,
  elite_income_lpa: 30,
  stale_after_hours: 24,
  weights: {
    income: 30,
    profession: 20,
    education: 15,
    verification: 15,
    quality: 15,
    age: 5,
  },
};

const PAGE_LIMIT_OPTIONS = [20, 50, 100] as const;
const DEFAULT_PAGE_LIMIT = 20;

const formatText = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === '') return 'N/A';
  return String(value).replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatDateTime = (value: string | null) => {
  if (!value) return 'Never';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return 'Something went wrong';
};

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <div className="rounded-[10px] border border-stroke bg-white p-5 shadow-1 dark:border-dark-3 dark:bg-gray-dark">
      <p className="text-sm font-medium text-dark-5 dark:text-dark-6">{label}</p>
      <p className="mt-2 text-2xl font-bold text-dark dark:text-white">{value}</p>
      <p className="mt-1 text-xs text-dark-4 dark:text-dark-6">{detail}</p>
    </div>
  );
}

function ScoreBadge({ score, tier }: { score: number; tier: string }) {
  const elite = tier === 'elite';
  return (
    <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${elite ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-primary/10 text-primary'}`}>
      <FiStar />
      {score}/100 {elite ? 'Elite' : 'High Class'}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="rounded-md bg-gray-2 p-3 dark:bg-dark-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">{label}</p>
      <p className="mt-1 text-sm font-medium text-dark dark:text-white">{formatText(value)}</p>
    </div>
  );
}

function FactorBar({ label, value, max }: { label: string; value: number; max: number }) {
  const width = Math.min(Math.round((value / max) * 100), 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-medium text-dark-5 dark:text-dark-6">
        <span>{label}</span>
        <span>{value}/{max}</span>
      </div>
      <div className="h-2 rounded-full bg-gray-3 dark:bg-dark-3">
        <div className="h-2 rounded-full bg-primary" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function SettingsModal({
  settings,
  onChange,
  onSave,
  onClose,
  saving,
}: {
  settings: HighClassScoreSettings;
  onChange: (settings: HighClassScoreSettings) => void;
  onSave: () => void;
  onClose: () => void;
  saving: boolean;
}) {
  const updateField = (key: keyof Omit<HighClassScoreSettings, 'weights'>, value: string) => {
    onChange({ ...settings, [key]: Number(value) || 0 });
  };

  const updateWeight = (key: keyof HighClassScoreSettings['weights'], value: string) => {
    onChange({
      ...settings,
      weights: {
        ...settings.weights,
        [key]: Number(value) || 0,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-3xl rounded-[10px] bg-white shadow-2 dark:bg-gray-dark">
        <div className="flex items-center justify-between border-b border-stroke p-5 dark:border-dark-3">
          <div>
            <h2 className="text-xl font-bold text-dark dark:text-white">Score Settings</h2>
            <p className="mt-1 text-sm text-dark-5 dark:text-dark-6">Changes mark current scores stale. Rebuild after saving.</p>
          </div>
          <button onClick={onClose} className="rounded-md p-2 text-dark-5 hover:bg-gray-2 dark:text-dark-6 dark:hover:bg-dark-2">
            <FiX className="text-xl" />
          </button>
        </div>

        <div className="grid max-h-[70vh] grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          <DetailInput label="Minimum Score" value={settings.min_score} onChange={(value) => updateField('min_score', value)} />
          <DetailInput label="Minimum Income LPA" value={settings.min_income_lpa} onChange={(value) => updateField('min_income_lpa', value)} />
          <DetailInput label="Elite Score" value={settings.elite_score} onChange={(value) => updateField('elite_score', value)} />
          <DetailInput label="Elite Income LPA" value={settings.elite_income_lpa} onChange={(value) => updateField('elite_income_lpa', value)} />
          <DetailInput label="Stale After Hours" value={settings.stale_after_hours} onChange={(value) => updateField('stale_after_hours', value)} />

          <div className="md:col-span-2">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-dark dark:text-white">Weights</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <DetailInput label="Income" value={settings.weights.income} onChange={(value) => updateWeight('income', value)} />
              <DetailInput label="Profession" value={settings.weights.profession} onChange={(value) => updateWeight('profession', value)} />
              <DetailInput label="Education" value={settings.weights.education} onChange={(value) => updateWeight('education', value)} />
              <DetailInput label="Verification" value={settings.weights.verification} onChange={(value) => updateWeight('verification', value)} />
              <DetailInput label="Quality" value={settings.weights.quality} onChange={(value) => updateWeight('quality', value)} />
              <DetailInput label="Age" value={settings.weights.age} onChange={(value) => updateWeight('age', value)} />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-stroke p-5 dark:border-dark-3">
          <button onClick={onClose} className="rounded-md border border-stroke px-4 py-2 text-sm font-semibold text-dark dark:border-dark-3 dark:text-white">
            Cancel
          </button>
          <button onClick={onSave} disabled={saving} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            <FiSave /> Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode="numeric"
        className="w-full rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
      />
    </label>
  );
}

function ProfileDetailModal({
  details,
  onClose,
}: {
  details: HighClassProfileDetails;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-[10px] bg-white shadow-2 dark:bg-gray-dark">
        <div className="flex items-start justify-between gap-4 border-b border-stroke p-5 dark:border-dark-3">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-bold text-dark dark:text-white">{details.full_name}</h2>
              <ScoreBadge score={details.score} tier={details.tier} />
            </div>
            <p className="mt-1 text-sm text-dark-5 dark:text-dark-6">
              {formatText(details.profession)} - {formatText(details.city)} - Income {details.income_lpa_min ?? 'N/A'} LPA+
              {details.is_stale ? ' - Score stale' : ''}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-2 text-dark-5 hover:bg-gray-2 dark:text-dark-6 dark:hover:bg-dark-2">
            <FiX className="text-xl" />
            <span className="sr-only">Close</span>
          </button>
        </div>

        <div className="max-h-[calc(90vh-86px)] overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_1fr]">
            <div>
              <div
                className="aspect-[4/5] rounded-[10px] bg-gray-3 bg-cover bg-center dark:bg-dark-2"
                style={details.primary_photo_url ? { backgroundImage: `url(${details.primary_photo_url})` } : undefined}
              />
              <div className="mt-4 space-y-3">
                <FactorBar label="Income" value={details.factor_scores.income} max={30} />
                <FactorBar label="Profession" value={details.factor_scores.profession} max={20} />
                <FactorBar label="Education" value={details.factor_scores.education} max={15} />
                <FactorBar label="Verification" value={details.factor_scores.verification} max={15} />
                <FactorBar label="Quality" value={details.factor_scores.quality} max={15} />
                <FactorBar label="Age" value={details.factor_scores.age} max={5} />
              </div>
            </div>

            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <DetailRow label="Age / Gender" value={`${details.age ?? 'N/A'} / ${formatText(details.gender)}`} />
                <DetailRow label="Education" value={details.profile.highest_education} />
                <DetailRow label="Subscription" value={details.subscription_status} />
                <DetailRow label="Profession" value={details.profile.profession} />
                <DetailRow label="Annual Income" value={details.profile.annual_income} />
                <DetailRow label="Family Values" value={details.profile.family_values} />
              </div>

              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-dark dark:text-white">Why Qualified</h3>
                <div className="flex flex-wrap gap-2">
                  {details.reasons.map((reason) => (
                    <span key={reason} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      {reason}
                    </span>
                  ))}
                </div>
              </div>

              {details.weak_factors.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-dark dark:text-white">Weak Factors</h3>
                  <div className="flex flex-wrap gap-2">
                    {details.weak_factors.map((factor) => (
                      <span key={factor} className="rounded-full bg-red/10 px-3 py-1 text-xs font-semibold text-red">
                        {factor}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-dark dark:text-white">About</h3>
                <p className="rounded-md bg-gray-2 p-4 text-sm leading-6 text-dark-5 dark:bg-dark-2 dark:text-dark-6">
                  {details.profile.about_me || 'No about section available.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <DetailRow label="Profile Done" value={details.completion.profile_completed ? 'Yes' : 'No'} />
                <DetailRow label="Preferences Done" value={details.completion.preferences_completed ? 'Yes' : 'No'} />
                <DetailRow label="ID Verified" value={details.completion.is_id_verified ? 'Yes' : 'No'} />
                <DetailRow label="Photos" value={details.completion.photo_count} />
                <DetailRow label="Source Updated" value={formatDateTime(details.source_updated_at)} />
                <DetailRow label="Score Updated" value={formatDateTime(details.calculated_at)} />
                <DetailRow label="Stale Score" value={details.is_stale ? 'Yes' : 'No'} />
                <DetailRow label="Min Score Used" value={details.settings_snapshot.min_score} />
              </div>

              {details.history.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-dark dark:text-white">Score History</h3>
                  <div className="space-y-2">
                    {details.history.slice(0, 5).map((item) => (
                      <div key={item.history_id} className="rounded-md border border-stroke p-3 text-sm dark:border-dark-3">
                        <div className="flex flex-wrap justify-between gap-2 text-dark dark:text-white">
                          <span className="font-semibold">
                            {item.old_score ?? 'New'} to {item.new_score} ({formatText(item.new_tier)})
                          </span>
                          <span className="text-xs text-dark-5 dark:text-dark-6">{formatDateTime(item.created_at)}</span>
                        </div>
                        {item.changed_reasons.length > 0 && (
                          <p className="mt-1 text-xs text-dark-5 dark:text-dark-6">{item.changed_reasons.join(', ')}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <Link
                  href={`/admin/users/${details.user_id}`}
                  className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white"
                >
                  Open Full User Profile <FiExternalLink />
                </Link>
                <button onClick={onClose} className="rounded-md border border-stroke px-4 py-2 text-sm font-semibold text-dark dark:border-dark-3 dark:text-white">
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function HighClassProfilesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { admin } = useAuth();
  const canAccess = isPrimaryEliteAdmin(admin?.email);

  const page = Math.max(Number(searchParams.get('page')) || 1, 1);
  const q = searchParams.get('q') || '';
  const city = searchParams.get('city') || '';
  const gender = searchParams.get('gender') || 'all';
  const tier = searchParams.get('tier') || 'all';
  const stale = searchParams.get('stale') || 'all';
  const sort = searchParams.get('sort') || 'score_desc';
  const minScore = searchParams.get('minScore') || '80';
  const minIncomeLpa = searchParams.get('minIncomeLpa') || '20';
  const requestedLimit = Number(searchParams.get('limit')) || DEFAULT_PAGE_LIMIT;
  const pageLimit = PAGE_LIMIT_OPTIONS.includes(requestedLimit as typeof PAGE_LIMIT_OPTIONS[number])
    ? requestedLimit
    : DEFAULT_PAGE_LIMIT;

  const [profiles, setProfiles] = useState<HighClassProfileSummary[]>([]);
  const [stats, setStats] = useState<HighClassStats>(emptyStats);
  const [pagination, setPagination] = useState<HighClassPagination>({
    total_items: 0,
    current_page: 1,
    total_pages: 1,
    limit: DEFAULT_PAGE_LIMIT,
  });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<HighClassProfileDetails | null>(null);
  const [settings, setSettings] = useState<HighClassScoreSettings>(defaultSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [batchCursor, setBatchCursor] = useState(0);
  const [batchHasMore, setBatchHasMore] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  const updateFilters = useCallback((updates: Record<string, string | number | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '' || value === 'all' || (key === 'limit' && Number(value) === DEFAULT_PAGE_LIMIT)) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    });
    if (!Object.prototype.hasOwnProperty.call(updates, 'page')) params.delete('page');
    const nextQuery = params.toString();
    router.push(`/admin/high-class-profiles${nextQuery ? `?${nextQuery}` : ''}`, { scroll: false });
  }, [router, searchParams]);

  const fetchProfiles = useCallback(async () => {
    if (!canAccess) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const response = await highClassProfileService.getProfiles({
        page,
        limit: pageLimit,
        q,
        city,
        gender: gender === 'male' || gender === 'female' || gender === 'other' ? gender : 'all',
        tier: tier === 'elite' || tier === 'high_class' ? tier : 'all',
        minScore: Number(minScore) || 80,
        minIncomeLpa: Number(minIncomeLpa) || 20,
        stale: stale === 'stale' ? true : stale === 'fresh' ? false : undefined,
        sort: sort === 'income_desc' || sort === 'newest' || sort === 'recently_scored' || sort === 'stale_first' ? sort : 'score_desc',
      });

      if (response.success && response.data) {
        setProfiles(response.data.profiles);
        setStats(response.data.stats);
        setPagination(response.data.pagination);
      } else {
        setError(response.message || 'Failed to fetch high-class profiles');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [canAccess, city, gender, minIncomeLpa, minScore, page, pageLimit, q, sort, stale, tier]);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const fetchSettings = useCallback(async () => {
    if (!canAccess) return;

    try {
      const response = await highClassProfileService.getSettings();
      if (response.success && response.data) setSettings(response.data.settings);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [canAccess]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const hasFilters = useMemo(
    () => Boolean(q || city || gender !== 'all' || tier !== 'all' || stale !== 'all' || minScore !== '80' || minIncomeLpa !== '20' || sort !== 'score_desc' || pageLimit !== DEFAULT_PAGE_LIMIT),
    [city, gender, minIncomeLpa, minScore, pageLimit, q, sort, stale, tier]
  );

  const openDetails = async (userId: number) => {
    try {
      setActionLoading(true);
      const response = await highClassProfileService.getProfileDetails(userId);
      if (response.success && response.data) setDetails(response.data);
      else setError(response.message || 'Failed to fetch profile details');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const rebuildScores = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const response = await highClassProfileService.rebuildScoresBatch(5000, batchCursor);
      if (response.success && response.data) {
        setBatchCursor(response.data.has_more ? response.data.next_after_user_id : 0);
        setBatchHasMore(response.data.has_more);
        setBatchMessage(`Processed ${response.data.processed.toLocaleString('en-IN')} profiles, changed ${response.data.changed.toLocaleString('en-IN')}.`);
      } else {
        setError(response.message || 'Failed to rebuild scores');
      }
      await fetchProfiles();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const response = await highClassProfileService.updateSettings(settings);
      if (response.success && response.data) {
        setSettings(response.data);
        setShowSettings(false);
        setBatchCursor(0);
        setBatchHasMore(false);
        setBatchMessage('Settings saved. Existing scores are stale until rebuild finishes.');
        await fetchProfiles();
      } else {
        setError(response.message || 'Failed to save score settings');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const markStaleScores = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const response = await highClassProfileService.markStale();
      if (response.success && response.data) {
        setBatchMessage(`${response.data.marked_stale.toLocaleString('en-IN')} scores marked stale.`);
        await fetchProfiles();
      } else {
        setError(response.message || 'Failed to mark stale scores');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const exportProfiles = async () => {
    try {
      setActionLoading(true);
      setError(null);
      await highClassProfileService.downloadCsv({
        q,
        city,
        gender: gender === 'male' || gender === 'female' || gender === 'other' ? gender : 'all',
        tier: tier === 'elite' || tier === 'high_class' ? tier : 'all',
        minScore: Number(minScore) || 80,
        minIncomeLpa: Number(minIncomeLpa) || 20,
        stale: stale === 'stale' ? true : stale === 'fresh' ? false : undefined,
        sort: sort === 'income_desc' || sort === 'newest' || sort === 'recently_scored' || sort === 'stale_first' ? sort : 'score_desc',
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const saveFilters = () => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('high_class_profile_filters', searchParams.toString());
    setBatchMessage('Filters saved in this browser.');
  };

  const loadSavedFilters = () => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('high_class_profile_filters');
    if (!saved) {
      setBatchMessage('No saved filters found.');
      return;
    }
    router.push(`/admin/high-class-profiles${saved ? `?${saved}` : ''}`, { scroll: false });
  };

  if (!canAccess) {
    return (
      <>
        <Breadcrumb pageName="High-Class Profiles" />
        <div className="rounded-[10px] border border-red/20 bg-white p-8 text-center shadow-1 dark:bg-gray-dark">
          <FiShield className="mx-auto mb-3 text-4xl text-red" />
          <h2 className="text-xl font-bold text-dark dark:text-white">Access denied</h2>
          <p className="mt-2 text-sm text-dark-5 dark:text-dark-6">
            This panel is restricted to the primary admin account only.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <Breadcrumb pageName="High-Class Profiles" />

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-6">
        <StatCard label="Qualified" value={stats.qualified_profiles.toLocaleString('en-IN')} detail="Score and income threshold passed" />
        <StatCard label="Elite Tier" value={stats.elite_profiles.toLocaleString('en-IN')} detail="90+ score with strong income" />
        <StatCard label="High-Class Tier" value={stats.high_class_profiles.toLocaleString('en-IN')} detail="80+ score and 20 LPA+" />
        <StatCard label="Stale" value={stats.stale_profiles.toLocaleString('en-IN')} detail={`${settings.stale_after_hours}h refresh budget`} />
        <StatCard label="Average Score" value={stats.average_score || 0} detail="Among qualified profiles" />
        <StatCard label="Scored" value={stats.scored_profiles.toLocaleString('en-IN')} detail={`Last: ${formatDateTime(stats.last_calculated_at)}`} />
      </div>

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark">
        <div className="border-b border-stroke p-5 dark:border-dark-3">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <FiTrendingUp className="text-primary" />
                <h2 className="text-xl font-bold text-dark dark:text-white">High-Class Profile Panel</h2>
              </div>
              <p className="mt-1 text-sm text-dark-5 dark:text-dark-6">
                Read-only ranked profiles based on income, profession, education, verification, quality, and age.
              </p>
              {batchMessage && <p className="mt-2 text-xs font-semibold text-primary">{batchMessage}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setShowSettings(true)}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-md border border-stroke px-4 py-2 text-sm font-medium text-dark hover:bg-gray-2 disabled:opacity-60 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2"
              >
                <FiSettings /> Settings
              </button>
              <button
                onClick={saveFilters}
                className="inline-flex items-center gap-2 rounded-md border border-stroke px-4 py-2 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2"
              >
                <FiSave /> Save Filters
              </button>
              <button
                onClick={loadSavedFilters}
                className="rounded-md border border-stroke px-4 py-2 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2"
              >
                Load Saved
              </button>
              <button
                onClick={exportProfiles}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-md border border-stroke px-4 py-2 text-sm font-medium text-dark hover:bg-gray-2 disabled:opacity-60 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2"
              >
                <FiDownload /> Export CSV
              </button>
              <button
                onClick={markStaleScores}
                disabled={actionLoading}
                className="rounded-md border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-60 dark:border-amber-500/30 dark:text-amber-300 dark:hover:bg-amber-500/10"
              >
                Mark Stale
              </button>
              {hasFilters && (
                <button
                  onClick={() => router.push('/admin/high-class-profiles')}
                  className="rounded-md border border-stroke px-4 py-2 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2"
                >
                  Clear filters
                </button>
              )}
              <button
                onClick={rebuildScores}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                <FiRefreshCw className={actionLoading ? 'animate-spin' : ''} />
                {batchHasMore ? 'Continue Rebuild' : 'Rebuild Scores'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7">
            <div className="relative xl:col-span-2">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-5" />
              <input
                value={q}
                onChange={(event) => updateFilters({ q: event.target.value })}
                placeholder="Search name, email, phone, profession"
                className="w-full rounded-md border border-stroke bg-white py-2.5 pl-10 pr-3 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>

            <input
              value={city}
              onChange={(event) => updateFilters({ city: event.target.value })}
              placeholder="City"
              className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />

            <select value={gender} onChange={(event) => updateFilters({ gender: event.target.value })} className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white">
              <option value="all">All genders</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>

            <select value={tier} onChange={(event) => updateFilters({ tier: event.target.value })} className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white">
              <option value="all">All tiers</option>
              <option value="elite">Elite</option>
              <option value="high_class">High Class</option>
            </select>

            <select value={stale} onChange={(event) => updateFilters({ stale: event.target.value })} className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white">
              <option value="all">All freshness</option>
              <option value="stale">Stale only</option>
              <option value="fresh">Fresh only</option>
            </select>

            <select value={sort} onChange={(event) => updateFilters({ sort: event.target.value })} className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white">
              <option value="score_desc">Top score</option>
              <option value="income_desc">Top income</option>
              <option value="newest">Newest users</option>
              <option value="recently_scored">Recently scored</option>
              <option value="stale_first">Stale first</option>
            </select>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:w-1/2">
            <input
              value={minScore}
              onChange={(event) => updateFilters({ minScore: event.target.value })}
              placeholder="Minimum score"
              inputMode="numeric"
              className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
            <input
              value={minIncomeLpa}
              onChange={(event) => updateFilters({ minIncomeLpa: event.target.value })}
              placeholder="Minimum income LPA"
              inputMode="numeric"
              className="rounded-md border border-stroke bg-white px-3 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
          </div>

          <div className="mt-4 flex flex-col gap-3 text-sm text-dark-5 dark:text-dark-6 sm:flex-row sm:items-center sm:justify-between">
            <p>
              {pagination.total_items.toLocaleString('en-IN')} matching profiles. Page {pagination.current_page.toLocaleString('en-IN')} of {pagination.total_pages.toLocaleString('en-IN')}.
            </p>
            <label className="flex items-center gap-2">
              <span>Rows per page</span>
              <select
                value={pageLimit}
                onChange={(event) => updateFilters({ limit: Number(event.target.value), page: 1 })}
                className="rounded-md border border-stroke bg-white px-3 py-2 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              >
                {PAGE_LIMIT_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {error ? (
          <div className="p-8 text-center">
            <FiAlertCircle className="mx-auto mb-3 text-3xl text-red" />
            <p className="font-medium text-dark dark:text-white">{error}</p>
            <button onClick={fetchProfiles} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white">Retry</button>
          </div>
        ) : loading ? (
          <div className="p-10 text-center text-dark-5 dark:text-dark-6">Loading high-class profiles...</div>
        ) : profiles.length === 0 ? (
          <div className="p-10 text-center">
            <FiFilter className="mx-auto mb-3 text-3xl text-dark-5" />
            <p className="font-medium text-dark dark:text-white">No high-class profiles found</p>
            <p className="mt-1 text-sm text-dark-5 dark:text-dark-6">Try rebuilding scores or relaxing score/income filters.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px]">
                <thead>
                  <tr className="border-b border-stroke bg-gray-2 text-left dark:border-dark-3 dark:bg-dark-2">
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Profile</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Score</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Income</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Profession</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Education</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Reasons</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-dark-5 dark:text-dark-6">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {profiles.map((profile) => (
                    <tr key={profile.user_id} className="border-b border-stroke last:border-b-0 hover:bg-gray-2/50 dark:border-dark-3 dark:hover:bg-dark-2/50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="h-12 w-12 shrink-0 rounded-full bg-gray-3 bg-cover bg-center dark:bg-dark-2"
                            style={profile.primary_photo_url ? { backgroundImage: `url(${profile.primary_photo_url})` } : undefined}
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2 font-semibold text-dark dark:text-white">
                              <span>{profile.full_name}</span>
                              {profile.is_stale && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                                  Stale
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-xs text-dark-5 dark:text-dark-6">
                              {profile.age || 'N/A'} - {formatText(profile.gender)} - {formatText(profile.city)}
                            </div>
                            <div className="mt-1 text-xs text-dark-5 dark:text-dark-6">{profile.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4"><ScoreBadge score={profile.score} tier={profile.tier} /></td>
                      <td className="px-5 py-4 text-sm font-semibold text-dark dark:text-white">
                        {profile.income_lpa_min ? `${profile.income_lpa_min}+ LPA` : formatText(profile.annual_income)}
                      </td>
                      <td className="px-5 py-4 text-sm text-dark dark:text-white">{formatText(profile.profession)}</td>
                      <td className="px-5 py-4 text-sm text-dark-5 dark:text-dark-6">{formatText(profile.highest_education)}</td>
                      <td className="px-5 py-4">
                        <div className="flex max-w-[360px] flex-wrap gap-1">
                          {profile.reasons.slice(0, 3).map((reason) => (
                            <span key={reason} className="rounded-full bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">{reason}</span>
                          ))}
                          {profile.reasons.length > 3 && <span className="text-xs text-dark-5 dark:text-dark-6">+{profile.reasons.length - 3}</span>}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <button
                          onClick={() => openDetails(profile.user_id)}
                          disabled={actionLoading}
                          className="inline-flex items-center gap-2 rounded-md border border-primary/20 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary hover:text-white disabled:opacity-60"
                        >
                          <FiEye /> View
                        </button>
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

      {details && <ProfileDetailModal details={details} onClose={() => setDetails(null)} />}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onSave={saveSettings}
          onClose={() => setShowSettings(false)}
          saving={actionLoading}
        />
      )}
    </>
  );
}

export default function HighClassProfilesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-dark-5 dark:text-dark-6">Loading high-class profiles...</div>}>
      <HighClassProfilesContent />
    </Suspense>
  );
}

