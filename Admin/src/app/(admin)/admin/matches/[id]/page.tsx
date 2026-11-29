'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { matchService, MatchDetails } from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';

export default function MatchDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const matchId = params?.id ? parseInt(params.id as string) : null;

  const [matchDetails, setMatchDetails] = useState<MatchDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'info',
  });

  // Fetch match details
  const fetchMatchDetails = useCallback(async () => {
    if (!matchId) {
      setError('Invalid match ID');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await matchService.getMatchDetails(matchId);

      if (response.success && response.data) {
        setMatchDetails(response.data);
      } else {
        setError(response.message || 'Failed to fetch match details');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching match details');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    if (matchId) {
      fetchMatchDetails();
    }
  }, [matchId, fetchMatchDetails]);

  // Format date
  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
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
    };

    const statusInfo = statusMap[status] || { label: status, className: 'bg-gray-2 text-dark-4' };

    return (
      <span className={`inline-flex rounded-full px-4 py-2 text-sm font-medium ${statusInfo.className}`}>
        {statusInfo.label}
      </span>
    );
  };

  // Get match factor badge
  const getFactorBadge = (matched: boolean) => {
    return matched ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-light-7 px-2 py-1 text-xs text-green">
        ✅ Match
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-gray-2 px-2 py-1 text-xs text-dark-4">
        ❌ No Match
      </span>
    );
  };

  const formatFieldList = (fields?: string[]) => {
    if (!fields || fields.length === 0) return 'None';
    return fields.map(field => field.replace(/_/g, ' ')).join(', ');
  };

  if (loading) {
    return (
      <>
        <Breadcrumb pageName="Match Details" />
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            <p className="mt-4 text-dark-5">Loading match details...</p>
          </div>
        </div>
      </>
    );
  }

  if (error || !matchDetails) {
    return (
      <>
        <Breadcrumb pageName="Match Details" />
        <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-800">
          <p className="text-sm text-red-600 dark:text-red-400">{error || 'Match not found'}</p>
          <div className="mt-4">
            <button
              onClick={() => router.back()}
              className="text-sm text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
            >
              ← Back to Previous Page
            </button>
          </div>
        </div>
      </>
    );
  }

  const { match, user1, user2, actions } = matchDetails;

  return (
    <>
      <Breadcrumb pageName={`Match Details #${match.match_id}`} />

      {/* Match Overview Card */}
      <div className="mb-4 rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="p-4 sm:p-7.5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-heading-6 font-bold text-dark dark:text-white">
              Match Overview
            </h2>
            {getStatusBadge(match.match_status)}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Match ID</p>
              <p className="text-lg font-semibold text-dark dark:text-white">#{match.match_id}</p>
            </div>
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Match Date</p>
              <p className="text-lg font-semibold text-dark dark:text-white">{formatDate(match.match_date)}</p>
            </div>
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Delivery Day</p>
              <p className="text-lg font-semibold text-dark dark:text-white">{formatDay(match.match_day)}</p>
            </div>
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Batch Number</p>
              <p className="text-lg font-semibold text-dark dark:text-white">{match.batch_number}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Compatibility Score</p>
              <p className="text-2xl font-bold text-primary">{match.compatibility_score}%</p>
            </div>
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Combined Score</p>
              <p className="text-2xl font-bold text-primary">{match.combined_score}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Match Factors */}
      <div className="mb-4 rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="p-4 sm:p-7.5">
          <h3 className="mb-4 text-heading-6 font-bold text-dark dark:text-white">Match Factors</h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="mb-2 text-sm text-dark-4 dark:text-dark-6">Age Match</p>
              {getFactorBadge(match.match_factors?.age_match ?? false)}
            </div>
            <div>
              <p className="mb-2 text-sm text-dark-4 dark:text-dark-6">Religion Match</p>
              {getFactorBadge(match.match_factors?.religion_match ?? false)}
            </div>
            {match.match_factors?.city_match !== undefined && (
              <div>
                <p className="mb-2 text-sm text-dark-4 dark:text-dark-6">City Match</p>
                {getFactorBadge(match.match_factors?.city_match ?? false)}
              </div>
            )}
            {match.match_factors?.education_match !== undefined && (
              <div>
                <p className="mb-2 text-sm text-dark-4 dark:text-dark-6">Education Match</p>
                {getFactorBadge(match.match_factors?.education_match ?? false)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Match Explanation */}
      <div className="mb-4 rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="p-4 sm:p-7.5">
          <h3 className="mb-4 text-heading-6 font-bold text-dark dark:text-white">Why This Match Was Selected</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Relaxation Tier</p>
              <p className="text-lg font-semibold text-dark dark:text-white">Tier {match.match_factors?.relaxation_tier ?? 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Tier Penalty</p>
              <p className="text-lg font-semibold text-dark dark:text-white">{match.match_factors?.tier_penalty ?? 0}</p>
            </div>
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Minimum Score</p>
              <p className="text-lg font-semibold text-dark dark:text-white">{match.match_factors?.minimum_score_required ?? 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-dark-4 dark:text-dark-6">Score Gate</p>
              {getFactorBadge(match.match_factors?.score_passed_minimum ?? true)}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg bg-gray-2 p-4 dark:bg-dark-2">
              <p className="mb-1 text-sm font-semibold text-dark dark:text-white">Relaxed Fields</p>
              <p className="text-sm capitalize text-dark-5">{formatFieldList(match.match_factors?.relaxed_fields)}</p>
            </div>
            <div className="rounded-lg bg-gray-2 p-4 dark:bg-dark-2">
              <p className="mb-1 text-sm font-semibold text-dark dark:text-white">Failed Strict Fields</p>
              <p className="text-sm capitalize text-dark-5">{formatFieldList(match.match_factors?.failed_strict_fields)}</p>
            </div>
          </div>

          {match.match_factors?.controlled_fallback_checks && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {Object.entries(match.match_factors.controlled_fallback_checks).map(([field, passed]) => (
                <div key={field}>
                  <p className="mb-2 text-sm capitalize text-dark-4 dark:text-dark-6">{field.replace(/_/g, ' ')}</p>
                  {getFactorBadge(Boolean(passed))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Users Information */}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* User 1 */}
        <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
          <div className="p-4 sm:p-7.5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-heading-6 font-bold text-dark dark:text-white">User 1</h3>
              <Link
                href={`/admin/users/${user1.user_id}`}
                className="text-sm text-primary hover:underline"
              >
                View Profile →
              </Link>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">Name</p>
                <p className="font-semibold text-dark dark:text-white">{user1.profile.full_name || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">Email</p>
                <p className="text-dark dark:text-white">{user1.email}</p>
              </div>
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">Mobile</p>
                <p className="text-dark dark:text-white">{user1.mobile_number || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">Age</p>
                <p className="text-dark dark:text-white">{user1.profile.age || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">City</p>
                <p className="text-dark dark:text-white">{user1.profile.city || 'N/A'}</p>
              </div>
              {user1.profile.gender && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Gender</p>
                  <p className="text-dark dark:text-white capitalize">{user1.profile.gender}</p>
                </div>
              )}
              {user1.profile.religion && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Religion</p>
                  <p className="text-dark dark:text-white">{user1.profile.religion}</p>
                </div>
              )}
              {user1.profile.community && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Community</p>
                  <p className="text-dark dark:text-white">{user1.profile.community}</p>
                </div>
              )}
              {user1.profile.profession && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Profession</p>
                  <p className="text-dark dark:text-white">{user1.profile.profession}</p>
                </div>
              )}
              {user1.profile.highest_education && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Education</p>
                  <p className="text-dark dark:text-white">{user1.profile.highest_education}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* User 2 */}
        <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
          <div className="p-4 sm:p-7.5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-heading-6 font-bold text-dark dark:text-white">User 2</h3>
              <Link
                href={`/admin/users/${user2.user_id}`}
                className="text-sm text-primary hover:underline"
              >
                View Profile →
              </Link>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">Name</p>
                <p className="font-semibold text-dark dark:text-white">{user2.profile.full_name || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">Email</p>
                <p className="text-dark dark:text-white">{user2.email}</p>
              </div>
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">Mobile</p>
                <p className="text-dark dark:text-white">{user2.mobile_number || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">Age</p>
                <p className="text-dark dark:text-white">{user2.profile.age || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-dark-4 dark:text-dark-6">City</p>
                <p className="text-dark dark:text-white">{user2.profile.city || 'N/A'}</p>
              </div>
              {user2.profile.gender && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Gender</p>
                  <p className="text-dark dark:text-white capitalize">{user2.profile.gender}</p>
                </div>
              )}
              {user2.profile.religion && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Religion</p>
                  <p className="text-dark dark:text-white">{user2.profile.religion}</p>
                </div>
              )}
              {user2.profile.community && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Community</p>
                  <p className="text-dark dark:text-white">{user2.profile.community}</p>
                </div>
              )}
              {user2.profile.profession && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Profession</p>
                  <p className="text-dark dark:text-white">{user2.profile.profession}</p>
                </div>
              )}
              {user2.profile.highest_education && (
                <div>
                  <p className="text-sm text-dark-4 dark:text-dark-6">Education</p>
                  <p className="text-dark dark:text-white">{user2.profile.highest_education}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Actions Timeline */}
      {actions && actions.length > 0 && (
        <div className="mb-4 rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
          <div className="p-4 sm:p-7.5">
            <h3 className="mb-4 text-heading-6 font-bold text-dark dark:text-white">Action Timeline</h3>
            <div className="space-y-3">
              {actions.map((action) => (
                <div key={action.action_id} className="flex items-start gap-3 border-b border-stroke dark:border-dark-3 pb-3 last:border-0">
                  <div className="flex-1">
                    <p className="font-medium text-dark dark:text-white capitalize">
                      {action.action_type.replace('_', ' ')}
                    </p>
                    <p className="text-sm text-dark-4 dark:text-dark-6">
                      {formatDate(action.created_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Back Link */}
      <div className="mt-4">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
        >
          ← Back to Matches List
        </button>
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
