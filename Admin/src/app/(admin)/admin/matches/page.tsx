'use client';

import { useEffect, useState, useCallback, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from "next/link";
import Image from 'next/image';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { matchService, Match, UserForMatch } from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';
import { useAuth } from '@/contexts/AuthContext';

function MatchesContent() {
  const { admin } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedUserMatches, setSelectedUserMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sidebarSearchQuery, setSidebarSearchQuery] = useState<string>(searchParams.get('q') || '');
  const [matchSearchQuery, setMatchSearchQuery] = useState<string>('');
  const [communityFilter, setCommunityFilter] = useState<string>('all');
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [showPrefs, setShowPrefs] = useState(false);
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'info',
  });
  const [triggerLoading, setTriggerLoading] = useState(false);
  const [triggerResult, setTriggerResult] = useState<{ totalGenerated: number; totalInserted: number } | null>(null);
  const [healthUsers, setHealthUsers] = useState<UserForMatch[]>([]);
  const [healthLoading, setHealthLoading] = useState(true);
  const [interveningUserId, setInterveningUserId] = useState<number | null>(null);
  const [showHealthPanel, setShowHealthPanel] = useState(true);
  const [jobStatus, setJobStatus] = useState<any>(null);
  const [isPolling, setIsPolling] = useState(false);

  const fetchHealthData = useCallback(async () => {
    try {
      setHealthLoading(true);
      const res = await matchService.getUsersForMatches();
      if (res.success && res.data) {
        setHealthUsers(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch match health data", err);
    } finally {
      setHealthLoading(false);
    }
  }, []);


  const handleSingleIntervention = async (userId: number) => {
    try {
      setInterveningUserId(userId);
      const res = await matchService.triggerAiMatchGeneration(userId);
      if (res.success) {
        setToast({
          open: true,
          message: `JIT Matchmaking started for user ID ${userId}. Tracking progress...`,
          type: 'info',
        });
        setIsPolling(true);
      } else {
        setToast({
          open: true,
          message: res.message || 'Intervention failed',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'Intervention failed',
        type: 'error',
      });
    } finally {
      setInterveningUserId(null);
    }
  };

  const handleBatchTrigger = async () => {
    try {
      setTriggerLoading(true);
      const res = await matchService.triggerAiMatchGeneration();
      if (res.success) {
        setToast({
          open: true,
          message: 'Batch AI matchmaking started in background. Tracking progress...',
          type: 'info',
        });
        setIsPolling(true);
      } else {
        setToast({
          open: true,
          message: res.message || 'Failed to trigger matching',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred during match generation',
        type: 'error',
      });
    } finally {
      setTriggerLoading(false);
    }
  };

  const [reportDownloading, setReportDownloading] = useState(false);

  const handleDownloadReport = async () => {
    try {
      setReportDownloading(true);
      await matchService.downloadCompatibilityReport();
      setToast({
        open: true,
        message: 'Compatibility report downloaded successfully!',
        type: 'success',
      });
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'Failed to download compatibility report',
        type: 'error',
      });
    } finally {
      setReportDownloading(false);
    }
  };

  // Initialize from URL or SessionStorage
  useEffect(() => {
    const urlUser = searchParams.get('user');
    if (urlUser) {
      setSelectedUserId(Number(urlUser));
    } else {
      const savedUser = sessionStorage.getItem('last_selected_ai_match_user');
      if (savedUser) {
        setSelectedUserId(Number(savedUser));
      }
    }
  }, [searchParams]);

  // Set initial selected user id once healthUsers loads
  useEffect(() => {
    if (healthUsers.length > 0 && !selectedUserId) {
      const urlUser = searchParams.get('user');
      const savedUser = sessionStorage.getItem('last_selected_ai_match_user');
      if (urlUser) {
        setSelectedUserId(Number(urlUser));
      } else if (savedUser) {
        setSelectedUserId(Number(savedUser));
      } else {
        setSelectedUserId(healthUsers[0].user_id);
      }
    }
  }, [healthUsers, selectedUserId, searchParams]);

  // Update URL and SessionStorage when selection changes
  useEffect(() => {
    if (selectedUserId) {
      sessionStorage.setItem('last_selected_ai_match_user', selectedUserId.toString());
      
      const params = new URLSearchParams(window.location.search);
      params.set('user', selectedUserId.toString());
      if (sidebarSearchQuery) params.set('q', sidebarSearchQuery);
      else params.delete('q');
      
      const newPath = `/admin/matches?${params.toString()}`;
      if (window.location.search !== `?${params.toString()}`) {
        window.history.replaceState(null, '', newPath);
      }
    }
  }, [selectedUserId, sidebarSearchQuery]);

  // Derived selected user
  const selectedUser = useMemo(() => {
    return healthUsers.find(u => u.user_id === selectedUserId) || null;
  }, [selectedUserId, healthUsers]);

  // Fetch matches for the selected user
  const fetchMatches = useCallback(async () => {
    if (!selectedUserId) return;
    try {
      setLoading(true);
      setError(null);

      const response = await matchService.getMatches({
        user_id: selectedUserId,
        limit: 100,
        offset: 0,
      });

      const data = response.data;
      if (response.success && data) {
        setSelectedUserMatches(data.matches);
      } else {
        setError(response.message || 'Failed to fetch matches');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching matches');
    } finally {
      setLoading(false);
    }
  }, [selectedUserId]);

  // Filter sidebar users
  const filteredUsers = useMemo(() => {
    if (!sidebarSearchQuery) return healthUsers;
    const query = sidebarSearchQuery.toLowerCase();
    return healthUsers.filter(u =>
      u.full_name?.toLowerCase().includes(query) ||
      u.email?.toLowerCase().includes(query)
    );
  }, [healthUsers, sidebarSearchQuery]);

  // Apply client-side search filter for matches
  const filteredMatches = useMemo(() => {
    let filtered = selectedUserMatches;

    if (matchSearchQuery) {
      const query = matchSearchQuery.toLowerCase();
      filtered = filtered.filter(match =>
        match.matched_user_name?.toLowerCase().includes(query) ||
        match.matched_user_email?.toLowerCase().includes(query) ||
        match.match_id.toString().includes(query)
      );
    }

    if (communityFilter !== 'all') {
      filtered = filtered.filter(match => 
        match.matched_user_community?.toLowerCase() === communityFilter.toLowerCase()
      );
    }

    return filtered;
  }, [matchSearchQuery, communityFilter, selectedUserMatches]);

  // Poll job status
  useEffect(() => {
    let intervalId: any;
    let isActive = true;

    const poll = async () => {
      try {
        const res = await matchService.getAiMatchStatus();
        if (isActive && res.success && res.data) {
          const statusData = res.data;
          setJobStatus(statusData);

          if (statusData.status === 'running') {
            setIsPolling(true);
          } else {
            setIsPolling(false);
            if (intervalId) {
              clearInterval(intervalId);
              intervalId = null;
            }

            // Check if we need to refresh data and notify the user
            if (statusData.status === 'completed' && statusData.completedAt) {
              const compTime = new Date(statusData.completedAt).getTime();
              const nowTime = Date.now();
              if (nowTime - compTime < 5000) {
                setToast({
                  open: true,
                  message: statusData.message || 'AI Match Generation completed successfully!',
                  type: 'success',
                });
                fetchMatches();
                fetchHealthData();
              }
            } else if (statusData.status === 'failed' && statusData.completedAt) {
              const compTime = new Date(statusData.completedAt).getTime();
              const nowTime = Date.now();
              if (nowTime - compTime < 5000) {
                setToast({
                  open: true,
                  message: statusData.error || 'AI Match Generation failed.',
                  type: 'error',
                });
              }
            }
          }
        }
      } catch (err) {
        console.error("Failed to fetch AI match status", err);
      }
    };

    // Run immediately
    poll();

    // Poll every 1.5 seconds
    intervalId = setInterval(poll, 1500);

    return () => {
      isActive = false;
      if (intervalId) clearInterval(intervalId);
    };
  }, [fetchMatches, fetchHealthData, isPolling]);

  // Fetch health data once on load
  useEffect(() => {
    fetchHealthData();
  }, [fetchHealthData]);

  // Fetch matches when selectedUserId changes
  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  const scrollContainerRef = useCallback((node: HTMLDivElement) => {
    if (node !== null) {
      const savedScroll = sessionStorage.getItem('ai_matches_scroll_pos');
      if (savedScroll) {
        node.scrollTop = Number(savedScroll);
      }
    }
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    sessionStorage.setItem('ai_matches_scroll_pos', e.currentTarget.scrollTop.toString());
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

  // Format day
  const formatDay = (day: string) => {
    return day.charAt(0).toUpperCase() + day.slice(1);
  };

  const healthStats = useMemo(() => {
    if (healthUsers.length === 0) {
      return { healthScore: 100, criticalCount: 0, underMatchedCount: 0, healthyCount: 0, criticalUsers: [] as UserForMatch[] };
    }
    let totalScore = 0;
    let critical = 0;
    let underMatched = 0;
    let healthy = 0;
    const criticalUsers: UserForMatch[] = [];

    healthUsers.forEach(u => {
      const count = u.total_matches ?? 0;
      if (count === 0) {
        critical++;
        criticalUsers.push(u);
      } else if (count < 3) {
        underMatched++;
        totalScore += count === 1 ? 33 : 67;
      } else {
        healthy++;
        totalScore += 100;
      }
    });

    const healthScore = Math.round(totalScore / healthUsers.length);
    return {
      healthScore,
      criticalCount: critical,
      underMatchedCount: underMatched,
      healthyCount: healthy,
      criticalUsers
    };
  }, [healthUsers]);

  return (
    <>
      <Breadcrumb pageName="🤝 Match Management" />

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">


        <div className="p-4 sm:p-7.5">
          {/* AI Match Health Monitor */}
          <div className="mb-8 rounded-2xl border border-stroke bg-gray-50/30 p-5 dark:border-dark-3 dark:bg-dark-2/20">
            <div className="flex items-center justify-between border-b border-stroke pb-4 dark:border-dark-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-dark dark:text-white">AI Match Health & Autonomous Intervention</h3>
                  <p className="text-xs text-dark-5">Real-time matching health diagnostics and soft-relaxation overrides</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                {admin?.email === 'amitcarpenter198@gmail.com' && (
                  <button
                    onClick={handleBatchTrigger}
                    disabled={triggerLoading || jobStatus?.status === 'running'}
                    className="rounded-lg bg-primary/10 hover:bg-primary/20 disabled:bg-gray-100 dark:disabled:bg-dark-3 px-3 py-1.5 text-xs font-bold text-primary dark:text-primary transition flex items-center gap-1.5"
                  >
                    {triggerLoading || jobStatus?.status === 'running' ? (
                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                    ) : (
                      <>
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H17" />
                        </svg>
                        Global Re-Match
                      </>
                    )}
                  </button>
                )}
                <Link
                  href={`/admin/matches/flow?user=${selectedUserId || ''}`}
                  className="rounded-lg bg-rose-500 hover:bg-rose-600 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-white transition flex items-center gap-1.5 shadow-sm active:scale-95"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                  </svg>
                  View Flow Tree
                </Link>
                <button
                  onClick={() => setShowHealthPanel(!showHealthPanel)}
                  className="text-xs font-bold text-dark-5 hover:text-primary transition flex items-center gap-1"
                >
                  {showHealthPanel ? 'Collapse' : 'Expand'}
                  <svg className={`w-3.5 h-3.5 transition-transform ${showHealthPanel ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            </div>

            {/* AI Progress Bar Tracker Widget */}
            {jobStatus && jobStatus.status === 'running' && (
              <div className="mt-4 p-4 rounded-xl border border-primary/20 bg-gradient-to-r from-primary/5 via-rose-500/5 to-primary/5 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="h-4.5 w-4.5 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                    <span className="text-sm font-extrabold text-primary dark:text-rose-400">
                      {jobStatus.userId ? `JIT Matching Active (User ID: ${jobStatus.userId})` : 'System-wide Matchmaking Active'}
                    </span>
                  </div>
                  <span className="text-xs font-black text-dark-6 bg-primary/10 px-2 py-0.5 rounded-full">
                    {jobStatus.processed} / {jobStatus.total} Users ({jobStatus.percentage}%)
                  </span>
                </div>
                <div className="w-full bg-stroke dark:bg-dark-3 rounded-full h-3 overflow-hidden shadow-inner">
                  <div 
                    className="bg-gradient-to-r from-primary to-rose-500 h-full rounded-full transition-all duration-300 ease-out animate-pulse" 
                    style={{ width: `${jobStatus.percentage}%` }}
                  ></div>
                </div>
                <p className="text-xs text-dark-5 mt-2 italic font-medium">
                  Current Step: {jobStatus.message}
                </p>
              </div>
            )}

            {showHealthPanel && (
              <div className="mt-5 animate-in fade-in slide-in-from-top-2 duration-300">
                {healthLoading ? (
                  <div className="flex items-center justify-center py-6">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                    <span className="ml-2 text-xs text-dark-5">Calculating health metrics...</span>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {/* Metric 1: System Health */}
                      <div className="bg-white dark:bg-dark-3 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-sm flex items-center gap-4">
                        <div className="relative flex items-center justify-center h-14 w-14 rounded-full bg-primary/10">
                          <span className="text-lg font-black text-primary">{healthStats.healthScore}%</span>
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-dark-6">System Match Health</p>
                          <h4 className="text-base font-bold text-dark dark:text-white mt-0.5">
                            {healthStats.healthScore >= 80 ? 'Excellent Status' : healthStats.healthScore >= 50 ? 'Needs Tuning' : 'Critical Status'}
                          </h4>
                          <p className="text-[10px] text-dark-5">Avg matching score of active users</p>
                        </div>
                      </div>

                      {/* Metric 2: Critical Profiles */}
                      <div className={`p-4 rounded-xl border shadow-sm flex items-center gap-4 transition-colors ${
                        healthStats.criticalCount > 0 
                          ? 'bg-rose-50/50 border-rose-100 dark:bg-rose-950/10 dark:border-rose-950/20' 
                          : 'bg-white border-stroke dark:bg-dark-3 dark:border-dark-3'
                      }`}>
                        <div className={`flex items-center justify-center h-14 w-14 rounded-full font-black text-lg ${
                          healthStats.criticalCount > 0 
                            ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/30' 
                            : 'bg-gray-100 text-dark-4 dark:bg-dark-4'
                        }`}>
                          {healthStats.criticalCount}
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-dark-6">Critical Profiles (0 Matches)</p>
                          <h4 className="text-base font-bold text-dark dark:text-white mt-0.5">
                            {healthStats.criticalCount > 0 ? 'Intervention Needed' : 'Fully Matched'}
                          </h4>
                          <p className="text-[10px] text-dark-5">Zero-match scenario active</p>
                        </div>
                      </div>

                      {/* Metric 3: Under-matched Profiles */}
                      <div className="bg-white dark:bg-dark-3 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-sm flex items-center gap-4">
                        <div className="flex items-center justify-center h-14 w-14 rounded-full bg-amber-100/60 dark:bg-amber-900/20 font-black text-lg text-amber-600 dark:text-amber-500">
                          {healthStats.underMatchedCount}
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-dark-6">Under-matched (&lt; 3 Matches)</p>
                          <h4 className="text-base font-bold text-dark dark:text-white mt-0.5">
                            {healthStats.underMatchedCount} Profiles
                          </h4>
                          <p className="text-[10px] text-dark-5">Eligible for soft parameter expansion</p>
                        </div>
                      </div>
                    </div>

                    {/* Critical Intervention Queue */}
                    {healthStats.criticalUsers.length > 0 && (
                      <div className="mt-5 rounded-xl border border-rose-100 bg-rose-50/10 p-4.5 dark:border-rose-950/20 dark:bg-rose-950/5">
                        <div className="flex items-center justify-between mb-3.5">
                          <h4 className="text-xs font-black uppercase tracking-widest text-rose-600 dark:text-rose-400 flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>
                            Zero-Match Intervention Queue
                          </h4>
                          <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 bg-rose-100 text-rose-600 dark:bg-rose-900/30 rounded-md">
                            Immediate JIT action available
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5 max-h-[260px] overflow-y-auto pr-2 custom-scrollbar">
                          {healthStats.criticalUsers.map(user => (
                            <div key={user.user_id} className="bg-white dark:bg-dark-3 p-3 rounded-xl border border-stroke dark:border-dark-4 shadow-sm flex items-center justify-between gap-3 group hover:border-rose-300 dark:hover:border-rose-800/40 transition-all duration-300">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="relative h-10 w-10 shrink-0 rounded-lg overflow-hidden bg-primary/10 flex items-center justify-center font-bold text-primary">
                                  {user.photos?.[0]?.photo_url ? (
                                    <Image src={user.photos[0].photo_url} alt={user.full_name} fill className="object-cover" unoptimized />
                                  ) : (
                                    user.full_name?.charAt(0) || 'U'
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-dark dark:text-white truncate">{user.full_name}</p>
                                  <p className="text-[10px] text-dark-5 truncate">{(user.profile as any)?.community || user.profile?.religion || 'N/A'} • {user.city}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {admin?.email === 'amitcarpenter198@gmail.com' && (
                                  <button
                                    onClick={() => handleSingleIntervention(user.user_id)}
                                    disabled={interveningUserId === user.user_id || jobStatus?.status === 'running'}
                                    className="px-3 py-1.5 bg-rose-500 hover:bg-rose-600 disabled:bg-rose-300 dark:disabled:bg-rose-950/20 dark:disabled:text-rose-800/40 text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm active:scale-95 shrink-0"
                                  >
                                    {interveningUserId === user.user_id ? (
                                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                                    ) : (
                                      <>
                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                        </svg>
                                        JIT Match
                                      </>
                                    )}
                                  </button>
                                )}
                                <Link
                                  href={`/admin/matches/flow?user=${user.user_id}`}
                                  title="View matching flow simulation tree for this user"
                                  className="p-1.5 text-dark-5 hover:text-primary dark:text-dark-6 dark:hover:text-rose-400 hover:bg-primary/5 rounded-lg border border-stroke dark:border-dark-4 transition flex items-center justify-center shrink-0"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
                                  </svg>
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Filters and Trigger */}
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="flex-1">
              <input
                type="search"
                placeholder="Search active users by name or email..."
                value={sidebarSearchQuery}
                onChange={(e) => setSidebarSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-stroke bg-gray-50 px-5 py-3 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white transition-all shadow-inner"
              />
            </div>

            {/* Export Compatibility Report */}
            <div className="flex items-center gap-3 pt-2 md:pt-0">
              <button
                onClick={handleDownloadReport}
                disabled={reportDownloading}
                className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-opacity-90 shadow-md hover:shadow-lg transition-all whitespace-nowrap disabled:opacity-75"
              >
                {reportDownloading ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2a4 4 0 00-4-4H5a2 2 0 00-2 2v6a2 2 0 002 2h14a2 2 0 002-2v-6a2 2 0 00-2-2h-.5a4 4 0 00-4 4v2" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v12m0 0l-3-3m3 3l3-3" />
                    </svg>
                    Compatibility Report
                  </>
                )}
              </button>
            </div>
          </div>

          {/* AI Results Success Banner */}
          {triggerResult && (
            <div className="animate-in zoom-in-95 duration-300 bg-green-light-7/30 border border-green/30 p-4 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-green/20 rounded-full flex items-center justify-center text-xl text-green">✨</div>
                <div>
                  <p className="text-sm font-black text-green-dark">AI Match Generation Completed!</p>
                  <p className="text-[11px] text-green-dark opacity-80">
                    Total Pairs: <b>{triggerResult.totalGenerated}</b> • Inserted (Reciprocal): <b>{triggerResult.totalInserted}</b>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setTriggerResult(null)}
                className="text-green-dark/50 hover:text-green-dark transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                <p className="mt-4 text-dark-5">Loading matches...</p>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-800 mb-4">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              <button
                onClick={fetchMatches}
                className="mt-2 text-sm text-red-600 dark:text-red-400 hover:underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* Matches Grid Layout */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Unique Users */}
            <div className="lg:col-span-12 xl:col-span-4 border-r border-stroke pr-6 dark:border-dark-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-dark dark:text-white">Active Users</h3>
                <span className="text-xs font-medium text-dark-5 bg-gray-2 dark:bg-dark-3 px-2 py-1 rounded-md">
                  {filteredUsers.length} Profiles
                </span>
              </div>

              <div 
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="max-h-[800px] overflow-y-auto space-y-3 pr-2 custom-scrollbar"
              >
                {healthLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                      <p className="mt-2 text-xs text-dark-5">Loading profiles...</p>
                    </div>
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-stroke dark:border-dark-3">
                    <p className="text-sm text-dark-4 dark:text-dark-6">No users match your criteria</p>
                  </div>
                ) : (
                  filteredUsers.map((user) => {
                    const profilePic = user.photos?.find(p => p.is_primary === 1)?.photo_url || user.photos?.[0]?.photo_url;
                    return (
                      <div
                        key={user.user_id}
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
                            {profilePic ? (
                              <Image
                                src={profilePic}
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
                            <p className="text-xs text-dark-5 dark:text-dark-6 truncate">
                              {user.email}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span className={`inline-flex items-center justify-center rounded-full min-w-[28px] h-[28px] text-[10px] font-black transition-all ${selectedUserId === user.user_id
                              ? 'bg-primary text-white scale-110 shadow-sm'
                              : 'bg-gray-2 text-dark-4 group-hover:bg-primary/20 group-hover:text-primary dark:bg-dark-3'
                              }`}>
                              {user.ai_matches_count || 0}
                            </span>
                            <span className="text-[9px] font-bold uppercase tracking-wider text-dark-6">Matches</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Column: Matched Users for Selected User */}
            <div className="lg:col-span-12 xl:col-span-8">
              {selectedUser ? (
                <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                  <div className="mb-6 bg-white dark:bg-gray-dark border border-stroke dark:border-dark-3 rounded-2xl shadow-sm overflow-hidden">
                    <div className="flex items-center justify-between p-5 border-b border-stroke dark:border-dark-3">
                      <div className="flex items-center gap-4">
                        <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center text-2xl shadow-inner overflow-hidden relative">
                          {(() => {
                            const profilePic = selectedUser.photos?.find((p: any) => p.is_primary === 1)?.photo_url || selectedUser.photos?.[0]?.photo_url;
                            return profilePic ? (
                              <Image
                                src={profilePic}
                                alt={selectedUser.full_name}
                                fill
                                className="object-cover"
                                unoptimized
                              />
                            ) : (
                              "👤"
                            );
                          })()}
                        </div>
                        <div>
                          <h3 className="text-xl font-black text-dark dark:text-white">
                            {selectedUser.full_name}&apos;s Matches
                          </h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-sm font-medium text-dark-5">{selectedUser.email}</span>
                            <span className="h-1 w-1 rounded-full bg-dark-6"></span>
                            <span className="text-xs font-bold text-primary px-2 py-0.5 bg-primary/10 rounded-full">
                              {selectedUser.ai_matches_count || 0} matches found
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setShowPrefs(!showPrefs)}
                          className="rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary/5 transition flex items-center gap-2"
                        >
                          {showPrefs ? 'Hide Preferences' : 'View Preferences'}
                          <svg className={`w-4 h-4 transition-transform ${showPrefs ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                        </button>
                        <Link
                          href={`/admin/matches/manage/${selectedUser.user_id}`}
                          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark transition shadow-md hover:shadow-lg flex items-center gap-2"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                          </svg>
                          Match Maker
                        </Link>
                      </div>
                    </div>

                    {/* Preferences Panel */}
                    {showPrefs && selectedUser && (
                      <div className="p-6 bg-gray-50/50 dark:bg-dark-3/10 animate-in fade-in slide-in-from-top-4 duration-300">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          {/* Profile */}
                          <div>
                            <h4 className="text-xs font-black uppercase tracking-widest text-primary mb-3 flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-primary"></span>
                              Profile Summary
                            </h4>
                            <div className="grid grid-cols-2 gap-3">
                              <DetailItem label="Age/Gender" value={`${selectedUser.profile?.age || selectedUser.age || 'N/A'} • ${selectedUser.profile?.gender || selectedUser.gender || 'N/A'}`} />
                              <DetailItem label="Religion" value={selectedUser.profile?.religion || 'N/A'} />
                              <DetailItem label="Community" value={selectedUser.profile?.community || 'N/A'} />
                              <DetailItem label="Caste" value={selectedUser.profile?.caste || 'N/A'} />
                              <DetailItem label="City" value={selectedUser.profile?.city || selectedUser.city || 'N/A'} />
                              <DetailItem label="Income" value={selectedUser.profile?.annual_income || 'N/A'} />
                              <DetailItem label="Marital" value={selectedUser.profile?.marital_status || 'N/A'} />
                            </div>
                          </div>
                          {/* Preferences */}
                          <div className="border-l border-stroke pl-8 dark:border-dark-3">
                            <h4 className="text-xs font-black uppercase tracking-widest text-green mb-3 flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-green"></span>
                              Partner Preferences
                            </h4>
                            <div className="grid grid-cols-2 gap-3">
                              <DetailItem label="Age Range" value={`${selectedUser.preferences?.min_age || 18} - ${selectedUser.preferences?.max_age || 70}`} />
                              <DetailItem label="Pref. Religion" value={selectedUser.preferences?.preferred_religion || 'Any'} />
                              <DetailItem label="Pref. Community" value={selectedUser.preferences?.preferred_community || 'Any'} />
                              <DetailItem label="Pref. Marital" value={selectedUser.preferences?.preferred_marital_status || 'Any'} />
                              <DetailItem label="Pref. Education" value={selectedUser.preferences?.preferred_education || 'Any'} />
                              <DetailItem label="Pref. Profession" value={selectedUser.preferences?.preferred_profession || 'Any'} />
                              <DetailItem label="Pref. Diet" value={selectedUser.preferences?.preferred_diet || 'Any'} />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-stroke bg-white dark:border-dark-3 dark:bg-gray-dark shadow-sm overflow-hidden">
                    {/* Dedicated Match Search & Filters Bar */}
                    <div className="p-4 border-b border-stroke dark:border-dark-3 bg-gray-50/50 dark:bg-dark-2/20 flex flex-col sm:flex-row gap-3 items-center justify-between">
                      <div className="relative w-full sm:w-72">
                        <input
                          type="search"
                          placeholder="Search matches by name, email or ID..."
                          value={matchSearchQuery}
                          onChange={(e) => setMatchSearchQuery(e.target.value)}
                          className="w-full rounded-lg border border-stroke bg-white dark:border-dark-3 px-3 py-1.5 text-xs outline-none focus:border-primary dark:text-white transition-all shadow-sm"
                        />
                      </div>
                      
                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <span className="text-xs text-dark-5 dark:text-dark-6 font-bold">Community:</span>
                        <select
                          value={communityFilter}
                          onChange={(e) => setCommunityFilter(e.target.value)}
                          className="rounded-lg border border-stroke bg-white dark:bg-dark-3 px-2 py-1 text-xs outline-none focus:border-primary dark:text-white font-medium"
                        >
                          <option value="all">All Communities</option>
                          <option value="hindu">Hindu</option>
                          <option value="sikh">Sikh</option>
                          <option value="muslim">Muslim</option>
                          <option value="christian">Christian</option>
                        </select>
                      </div>
                    </div>

                    <div className="max-h-[800px] overflow-y-auto overflow-x-auto custom-scrollbar">
                      {loading ? (
                        <div className="flex items-center justify-center py-24">
                          <div className="text-center">
                            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                            <p className="mt-4 text-dark-5">Loading matches...</p>
                          </div>
                        </div>
                      ) : filteredMatches.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-center">
                          <p className="text-base font-bold text-dark-4 dark:text-dark-6">No matches found for this user</p>
                          <p className="text-xs text-dark-5 mt-1">Try generating matches or using the Manual Matchmaker.</p>
                        </div>
                      ) : (
                        <table className="w-full table-auto border-collapse">
                        <thead className="sticky top-0 z-10">
                          <tr className="bg-gray-2 text-left dark:bg-dark-3 border-b border-stroke dark:border-dark-3">
                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">ID</th>
                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5">Matched Profile</th>
                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Batch context</th>
                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Compatibility</th>
                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-center">Status</th>
                            <th className="px-6 py-5 text-[11px] font-black uppercase tracking-[0.1em] text-dark-5 text-right whitespace-nowrap">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stroke dark:divide-dark-3">
                          {filteredMatches.map((match) => (
                            <tr key={match.match_id} className="group/row hover:bg-primary/[0.02] transition-colors">
                              <td className="px-6 py-5">
                                <span className="text-sm font-black text-primary/70 group-hover/row:text-primary">#{match.match_id}</span>
                              </td>
                              <td className="px-6 py-5 min-w-[240px]">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gray-2 to-gray-3 text-sm font-black text-dark-4 dark:from-dark-3 dark:to-dark-2 dark:text-white shadow-sm border border-white dark:border-dark-4 overflow-hidden relative">
                                    {match.matched_user_profile_pic ? (
                                      <Image
                                        src={match.matched_user_profile_pic}
                                        alt={match.matched_user_name}
                                        fill
                                        className="object-cover"
                                        unoptimized
                                      />
                                    ) : (
                                      match.matched_user_name?.charAt(0) || 'N'
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <div className="text-sm font-black text-dark dark:text-white truncate">
                                        {match.matched_user_name || 'N/A'}
                                      </div>
                                      {match.compatibility_score >= 90 && (
                                        <span className="shrink-0 rounded-full bg-green/10 px-1.5 py-0.5 text-[9px] font-black text-green border border-green/20">
                                          TOP MATCH
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-dark-5 dark:text-dark-6 truncate flex items-center gap-1">
                                      <span className="font-bold">🏠 {match.matched_user_community || 'Any Community'}</span>
                                      <span>•</span>
                                      <span>{match.matched_user_email}</span>
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-5 text-center">
                                <span className="inline-block text-[11px] font-black px-2 py-0.5 bg-gray-2 dark:bg-dark-3 rounded mb-1">Batch {match.batch_number}</span>
                                <div className="text-[12px] font-bold text-dark dark:text-white">{formatDate(match.match_date)}</div>
                                <div className="text-[10px] uppercase tracking-tighter text-dark-6 mt-0.5">{formatDay(match.match_day)}</div>
                              </td>
                              <td className="px-6 py-5 text-center whitespace-nowrap">
                                <div className="relative inline-flex items-center justify-center">
                                  <div className="text-base font-black text-dark dark:text-white">
                                    {match.compatibility_score}<span className="text-[10px]">%</span>
                                  </div>
                                  <div className="absolute -bottom-4 text-[9px] font-bold text-dark-6 flex items-center gap-1">
                                    <div className="h-1.5 w-1.5 rounded-full bg-dark-6"></div>
                                    Combined: {match.combined_score}%
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-5 text-center">
                                {getStatusBadge(match.match_status)}
                              </td>
                              <td className="px-6 py-5 text-right whitespace-nowrap">
                                <button
                                  onClick={() => router.push(`/admin/matches/${match.match_id}`)}
                                  className="inline-flex h-9 items-center justify-center rounded-xl border-2 border-primary/20 bg-white px-5 text-xs font-black text-primary hover:bg-primary hover:text-white hover:border-primary transition-all duration-300 shadow-sm active:scale-95"
                                >
                                  DETAILS
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-[500px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-stroke p-12 text-center dark:border-dark-3 bg-gray-2/20">
                  <div className="mb-6 relative flex items-center justify-center h-24 w-24 rounded-full bg-white dark:bg-dark-2 shadow-xl border border-stroke dark:border-dark-3">
                    <span className="text-5xl animate-bounce">👉</span>
                    <div className="absolute -inset-2 border border-primary/20 rounded-full animate-ping opacity-20"></div>
                  </div>
                  <h3 className="mb-3 text-2xl font-black text-dark dark:text-white tracking-tight">Select a Prospect</h3>
                  <p className="max-w-xs text-dark-5 text-sm leading-relaxed">
                    Pick a user from the left panel to see their AI-generated matches.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>



      {toast.open && (
        <Toast
          open={toast.open}
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ ...toast, open: false })}
        />
      )}
    </>
  );
}

function DetailItem({ label, value }: { label: string; value: any }) {
  return (
    <div className="bg-white dark:bg-dark-2 p-2 rounded-lg border border-stroke dark:border-dark-3 shadow-sm">
      <p className="text-[10px] uppercase font-black text-dark-6 mb-0.5 tracking-wider">{label}</p>
      <p className="text-xs font-bold text-dark dark:text-white truncate" title={value?.toString()}>
        {value || 'Not specified'}
      </p>
    </div>
  );
}

export default function MatchesPage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-gray-2 dark:bg-black">
        <div className="h-16 w-16 animate-spin rounded-full border-4 border-solid border-primary border-t-transparent"></div>
      </div>
    }>
      <MatchesContent />
    </Suspense>
  );
}
