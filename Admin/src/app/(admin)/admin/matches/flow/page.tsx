'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { matchService } from '@/services/api/match.service';
import { Toast } from '@/components/ui/Toast';

function DetailItem({ label, value }: { label: string; value: any }) {
  return (
    <div className="bg-gray-50 dark:bg-dark-3 p-3 rounded-xl border border-stroke dark:border-dark-4">
      <p className="text-[10px] uppercase font-black text-dark-5 dark:text-dark-6 mb-0.5 tracking-wider">{label}</p>
      <p className="text-xs font-bold text-dark dark:text-white truncate" title={value?.toString()}>
        {value || 'Not specified'}
      </p>
    </div>
  );
}

function FlowTreeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialUserFromUrl = searchParams.get('user');

  const [users, setUsers] = useState<any[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(
    initialUserFromUrl ? Number(initialUserFromUrl) : null
  );
  const [simulationData, setSimulationData] = useState<any>(null);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [simulationLoading, setSimulationLoading] = useState(false);
  const [activeNode, setActiveNode] = useState<string>('T1');
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'info',
  });

  const selectedUserDetails = users.find((u: any) => u.user_id === selectedUserId);

  // Fetch users for dropdown list
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoadingUsers(true);
        const res = await matchService.getUsersForMatches();
        if (res.success && res.data) {
          setUsers(res.data);
          
          if (!selectedUserId && res.data.length > 0) {
            setSelectedUserId(res.data[0].user_id);
          }
        }
      } catch (err: any) {
        console.error("Failed to load users", err);
        setToast({
          open: true,
          message: "Failed to fetch users list",
          type: "error"
        });
      } finally {
        setLoadingUsers(false);
      }
    };
    fetchUsers();
  }, []);

  // Run simulation when selectedUserId changes
  useEffect(() => {
    if (!selectedUserId) return;

    const params = new URLSearchParams(window.location.search);
    params.set('user', selectedUserId.toString());
    router.replace(`${window.location.pathname}?${params.toString()}`);

    const runSimulation = async () => {
      try {
        setSimulationLoading(true);
        const res = await matchService.simulateAiMatching(selectedUserId);
        if (res.success && res.data) {
          setSimulationData(res.data);
        } else {
          setToast({
            open: true,
            message: res.message || 'Failed to simulate matching pipeline',
            type: 'error'
          });
        }
      } catch (err: any) {
        console.error(err);
        setToast({
          open: true,
          message: err.message || 'Simulation pipeline error',
          type: 'error'
        });
      } finally {
        setSimulationLoading(false);
      }
    };
    runSimulation();
  }, [selectedUserId, router]);

  // Helper to calculate retention percentage
  const getRetentionPercent = (count: number) => {
    if (!simulationData || !simulationData.total_eligible) return '0%';
    const pct = ((count / simulationData.total_eligible) * 100).toFixed(1);
    return `${pct}%`;
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-6 2xl:p-10">
      {/* Header and Back Link */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Breadcrumb pageName="AI Match Flow Tree" />
        <Link
          href="/admin/matches"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-stroke bg-white px-5 py-3 text-center text-xs font-black uppercase text-dark dark:border-dark-3 dark:bg-dark-2 dark:text-white hover:bg-gray-50 dark:hover:bg-dark-3 transition shadow-sm"
        >
          <svg className="w-4 h-4 text-dark-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Match Dashboard
        </Link>
      </div>

      {/* Target User Details Header Card */}
      {selectedUserDetails && (
        <div className="bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 rounded-2xl p-6 shadow-sm mb-6 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-stroke dark:border-dark-3 pb-4 mb-5">
            <div className="flex items-center gap-4">
              <div className="relative h-14 w-14 shrink-0 rounded-2xl overflow-hidden bg-primary/10 flex items-center justify-center font-bold text-primary text-xl">
                {selectedUserDetails.profile?.profile_pic ? (
                  <Image 
                    src={selectedUserDetails.profile.profile_pic} 
                    alt={selectedUserDetails.full_name} 
                    fill 
                    className="object-cover" 
                    unoptimized 
                  />
                ) : (
                  selectedUserDetails.full_name?.charAt(0) || '👤'
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-black text-dark dark:text-white">{selectedUserDetails.full_name}</h2>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-primary/10 text-primary px-2.5 py-0.5 rounded-full">
                    Target Profile
                  </span>
                </div>
                <p className="text-xs text-dark-5 mt-0.5">
                  ID: #{selectedUserDetails.user_id} • {selectedUserDetails.email || 'No Email'}
                </p>
              </div>
            </div>

            <div className="mt-4 md:mt-0 max-w-[280px] w-full">
              <label className="block text-[10px] font-black uppercase tracking-widest text-dark-5 mb-1.5">
                Switch Diagnostics Target
              </label>
              {loadingUsers ? (
                <div className="h-10 bg-gray-50 dark:bg-dark-3 rounded-xl animate-pulse" />
              ) : (
                <select
                  value={selectedUserId || ''}
                  onChange={(e) => {
                    setSelectedUserId(Number(e.target.value));
                    setSimulationData(null);
                  }}
                  className="w-full rounded-xl border border-stroke bg-gray-50 dark:bg-dark-3 px-4 py-2.5 outline-none focus:border-primary dark:border-dark-4 dark:text-white font-bold text-sm shadow-sm transition"
                >
                  {users.map((u: any) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.full_name || `User ID ${u.user_id}`} ({u.user_id})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-xs">
            {/* Left Col: Profile Details */}
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-widest text-primary mb-3 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />
                Profile Demographics
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <DetailItem label="Age/Gender" value={`${selectedUserDetails.profile?.age || 'N/A'} • ${selectedUserDetails.profile?.gender || 'N/A'}`} />
                <DetailItem label="Religion" value={selectedUserDetails.profile?.religion || 'N/A'} />
                <DetailItem label="Caste" value={selectedUserDetails.profile?.caste || 'N/A'} />
                <DetailItem label="City" value={selectedUserDetails.profile?.city || 'N/A'} />
                <DetailItem label="Income" value={selectedUserDetails.profile?.annual_income || 'N/A'} />
                <DetailItem label="Marital" value={selectedUserDetails.profile?.marital_status || 'N/A'} />
              </div>
            </div>

            {/* Right Col: Preferences */}
            <div className="border-t lg:border-t-0 lg:border-l border-stroke dark:border-dark-3 pt-6 lg:pt-0 lg:pl-8">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-green mb-3 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-green" />
                Matching Filters Defined
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <DetailItem label="Age Bounds" value={`${selectedUserDetails.preferences?.min_age || 18} - ${selectedUserDetails.preferences?.max_age || 70} yrs`} />
                <DetailItem label="Pref. Religion" value={selectedUserDetails.preferences?.preferred_religion || 'Any'} />
                <DetailItem label="Pref. Marital" value={selectedUserDetails.preferences?.preferred_marital_status || 'Any'} />
                <DetailItem label="Pref. Education" value={selectedUserDetails.preferences?.preferred_education || 'Any'} />
                <DetailItem label="Pref. Caste" value={selectedUserDetails.preferences?.preferred_caste || 'Any'} />
                <DetailItem label="Pref. Diet" value={selectedUserDetails.preferences?.preferred_diet || 'Any'} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Interactive Pipeline on Left, Details & Matches Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Interactive Funnel Pipeline (5 Columns) */}
        <div className="lg:col-span-6 bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-6 shadow-sm flex flex-col items-center">
          <div className="w-full text-center border-b border-stroke dark:border-dark-3 pb-4 mb-6">
            <h3 className="text-sm font-black text-dark dark:text-white uppercase tracking-wider">
              Interactive Funnel Pipeline
            </h3>
            <p className="text-xs text-dark-5 mt-1">Click nodes to analyze specific filter relaxation results</p>
          </div>

          {simulationLoading ? (
            <div className="py-24 flex flex-col items-center justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <p className="text-xs text-dark-5 mt-4 font-semibold">Recalculating 4-Tier pipeline matches...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5 w-full max-w-[420px] py-4">
              
              {/* Node 1: Input Pool */}
              <div 
                onClick={() => setActiveNode('Input')}
                className={`w-full p-4 rounded-2xl border transition-all cursor-pointer relative ${
                  activeNode === 'Input' 
                    ? 'border-dark bg-dark/[0.03] dark:border-white dark:bg-white/[0.03] ring-2 ring-dark/10 dark:ring-white/10 scale-102 shadow-md' 
                    : 'border-stroke dark:border-dark-4 hover:border-dark-5 dark:hover:border-dark-3 bg-gray-50 dark:bg-dark-3'
                }`}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-[9px] font-black uppercase text-dark-5 dark:text-dark-6 tracking-wider">
                      Initial Pool
                    </span>
                    <h5 className="text-sm font-black text-dark dark:text-white mt-0.5">
                      {simulationData?.total_eligible || 0} Candidates
                    </h5>
                  </div>
                  <span className="text-xs font-black text-dark-5 dark:text-dark-6 bg-white dark:bg-dark-4 px-2 py-1 rounded-lg border border-stroke dark:border-dark-3">
                    100%
                  </span>
                </div>
                <div className="text-[10px] text-dark-5 mt-1 font-medium">Opposite gender active registered profiles</div>
              </div>

              {/* Connecting Line 1 */}
              <div className="w-0.5 h-6 bg-gradient-to-b from-stroke to-emerald-500 dark:from-dark-4 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              </div>

              {/* Node 2: Tier 1 */}
              <div 
                onClick={() => setActiveNode('T1')}
                className={`w-full p-4 rounded-2xl border transition-all cursor-pointer relative ${
                  activeNode === 'T1' 
                    ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/10 ring-2 ring-emerald-500/20 scale-102 shadow-md' 
                    : 'border-emerald-100 dark:border-emerald-950/20 hover:border-emerald-300 dark:hover:border-emerald-800 bg-emerald-50/5 dark:bg-emerald-950/5'
                }`}
              >
                <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 bg-emerald-500 text-white rounded-full text-[9px] font-black px-2 py-0.5 shadow-sm">
                  T1
                </div>
                <div className="flex justify-between items-center pl-2">
                  <div>
                    <span className="text-[9px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">
                      Tier 1: Preferred Filters
                    </span>
                    <h5 className="text-sm font-black text-dark dark:text-white mt-0.5">
                      {simulationData?.tier_counts?.tier1 || 0} Matches
                    </h5>
                  </div>
                  <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-lg">
                    {getRetentionPercent(simulationData?.tier_counts?.tier1 || 0)}
                  </span>
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-500/80 mt-1 font-medium pl-2">
                  Religion, caste, age bounds, status, and location match strictly.
                </div>
              </div>

              {/* Connecting Line 2 */}
              <div className="w-0.5 h-6 bg-gradient-to-b from-emerald-500 to-sky-500 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-ping" />
              </div>

              {/* Node 3: Tier 2 */}
              <div 
                onClick={() => setActiveNode('T2')}
                className={`w-full p-4 rounded-2xl border transition-all cursor-pointer relative ${
                  activeNode === 'T2' 
                    ? 'border-sky-500 bg-sky-50/20 dark:bg-sky-950/10 ring-2 ring-sky-500/20 scale-102 shadow-md' 
                    : 'border-sky-100 dark:border-sky-950/20 hover:border-sky-300 dark:hover:border-sky-800 bg-sky-50/5 dark:bg-sky-950/5'
                }`}
              >
                <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 bg-sky-500 text-white rounded-full text-[9px] font-black px-2 py-0.5 shadow-sm">
                  T2
                </div>
                <div className="flex justify-between items-center pl-2">
                  <div>
                    <span className="text-[9px] font-black uppercase text-sky-600 dark:text-sky-400 tracking-wider">
                      Tier 2: Religion Soften
                    </span>
                    <h5 className="text-sm font-black text-dark dark:text-white mt-0.5">
                      {simulationData?.tier_counts?.tier2 || 0} Matches
                    </h5>
                  </div>
                  <span className="text-xs font-black text-sky-600 dark:text-sky-400 bg-sky-500/10 px-2 py-1 rounded-lg">
                    {getRetentionPercent(simulationData?.tier_counts?.tier2 || 0)}
                  </span>
                </div>
                <div className="text-[10px] text-sky-600 dark:text-sky-500/80 mt-1 font-medium pl-2">
                  Bypasses religion block but enforces age & location strictly.
                </div>
              </div>

              {/* Connecting Line 3 */}
              <div className="w-0.5 h-6 bg-gradient-to-b from-sky-500 to-amber-500 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
              </div>

              {/* Node 4: Tier 3 */}
              <div 
                onClick={() => setActiveNode('T3')}
                className={`w-full p-4 rounded-2xl border transition-all cursor-pointer relative ${
                  activeNode === 'T3' 
                    ? 'border-amber-500 bg-amber-50/20 dark:bg-amber-950/10 ring-2 ring-amber-500/20 scale-102 shadow-md' 
                    : 'border-amber-100 dark:border-amber-950/20 hover:border-amber-300 dark:hover:border-amber-800 bg-amber-50/5 dark:bg-amber-950/5'
                }`}
              >
                <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 bg-amber-500 text-white rounded-full text-[9px] font-black px-2 py-0.5 shadow-sm">
                  T3
                </div>
                <div className="flex justify-between items-center pl-2">
                  <div>
                    <span className="text-[9px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-wider">
                      Tier 3: Expanded Bounds
                    </span>
                    <h5 className="text-sm font-black text-dark dark:text-white mt-0.5">
                      {simulationData?.tier_counts?.tier3 || 0} Matches
                    </h5>
                  </div>
                  <span className="text-xs font-black text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-1 rounded-lg">
                    {getRetentionPercent(simulationData?.tier_counts?.tier3 || 0)}
                  </span>
                </div>
                <div className="text-[10px] text-amber-600 dark:text-amber-500/80 mt-1 font-medium pl-2">
                  Age range +/-2y expanded, location state-wide instead of city.
                </div>
              </div>

              {/* Connecting Line 4 */}
              <div className="w-0.5 h-6 bg-gradient-to-b from-amber-500 to-primary flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
              </div>

              {/* Node 5: Tier 4 */}
              <div 
                onClick={() => setActiveNode('T4')}
                className={`w-full p-4 rounded-2xl border transition-all cursor-pointer relative ${
                  activeNode === 'T4' 
                    ? 'border-primary bg-rose-50/20 dark:bg-rose-950/10 ring-2 ring-primary/20 scale-102 shadow-md' 
                    : 'border-rose-100 dark:border-rose-950/20 hover:border-primary/50 bg-rose-50/5 dark:bg-rose-950/5'
                }`}
              >
                <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 bg-primary text-white rounded-full text-[9px] font-black px-2 py-0.5 shadow-sm">
                  T4
                </div>
                <div className="flex justify-between items-center pl-2">
                  <div>
                    <span className="text-[9px] font-black uppercase text-primary tracking-wider">
                      Tier 4: Compatibility Match
                    </span>
                    <h5 className="text-sm font-black text-dark dark:text-white mt-0.5">
                      {simulationData?.tier_counts?.tier4 || 0} Matches
                    </h5>
                  </div>
                  <span className="text-xs font-black text-primary bg-primary/10 px-2 py-1 rounded-lg">
                    {getRetentionPercent(simulationData?.tier_counts?.tier4 || 0)}
                  </span>
                </div>
                <div className="text-[10px] text-primary dark:text-rose-500/80 mt-1 font-medium pl-2">
                  Bypasses hard parameter constraints. Enforces Kundli Compatibility and MCQ Traits.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Diagnostic Panel & Match Previews (6 Columns) */}
        <div className="lg:col-span-6 flex flex-col gap-6 w-full">
          
          {/* Active Node Rule Analysis Panel */}
          <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-6 shadow-sm">
            <h4 className="text-xs font-black uppercase tracking-wider text-dark dark:text-white mb-3 flex items-center gap-2">
              <svg className="w-4 h-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              Active Node Verification
            </h4>

            {activeNode === 'Input' && (
              <div className="space-y-2.5 text-xs text-dark-5 leading-relaxed">
                <p className="font-extrabold text-dark dark:text-white">Active Rule parameters for Input Pool:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Looks up opposite gender profiles based on target user&apos;s gender.</li>
                  <li>Ensures only profiles with active status and complete verification records are processed.</li>
                  <li>Filters out blocked or hidden profiles.</li>
                </ul>
              </div>
            )}

            {activeNode === 'T1' && (
              <div className="space-y-2.5 text-xs text-dark-5 leading-relaxed">
                <p className="font-extrabold text-emerald-600 dark:text-emerald-400">Strict Preferred Filters Applied (Tier 1):</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Religion Match:</strong> Prohibits matching users of different faiths.</li>
                  <li><strong>Strict Age range:</strong> Keeps age inside target preference bounds.</li>
                  <li><strong>Strict Location check:</strong> Restricts targets to the same city.</li>
                  <li><strong>Marital Status check:</strong> Filters divorcee / single matches strictly.</li>
                </ul>
              </div>
            )}

            {activeNode === 'T2' && (
              <div className="space-y-2.5 text-xs text-dark-5 leading-relaxed">
                <p className="font-extrabold text-sky-600 dark:text-sky-400">Softened Religion Bounds Applied (Tier 2):</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Religion check:</strong> Softened to allow matching if caste boundaries align or if user opted for Any.</li>
                  <li><strong>Marital status check:</strong> Softened constraints to include matches who might have been filtered out but are highly relevant.</li>
                  <li><strong>Age & Location:</strong> Still strictly bound to original preferences.</li>
                </ul>
              </div>
            )}

            {activeNode === 'T3' && (
              <div className="space-y-2.5 text-xs text-dark-5 leading-relaxed">
                <p className="font-extrabold text-amber-600 dark:text-amber-400">Expanded Bounds Strategy Applied (Tier 3):</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Age Buffer check:</strong> Widens user preference age limit by +/- 2 years.</li>
                  <li><strong>Geographical check:</strong> Enforces match on the same State level instead of strict City.</li>
                  <li><strong>Religion & Marital:</strong> Remains softened to ensure candidate funnel availability.</li>
                </ul>
              </div>
            )}

            {activeNode === 'T4' && (
              <div className="space-y-2.5 text-xs text-dark-5 leading-relaxed">
                <p className="font-extrabold text-primary">Compatibility Alignment Score Check (Tier 4):</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Astro compatibility:</strong> Matches profiles scoring higher than 60% on Astro Kundli Milan.</li>
                  <li><strong>MCQ alignment check:</strong> Matches user personality traits based on question response data.</li>
                  <li><strong>No parameter block:</strong> Age and location constraints are bypassed to deliver highly compatible profiles who would otherwise be filtered out.</li>
                </ul>
              </div>
            )}
          </div>

          {/* Top Match Previews list */}
          <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-6 shadow-sm flex flex-col">
            <h4 className="text-xs font-black uppercase tracking-wider text-dark dark:text-white mb-4">
              Simulated Matches ({simulationData?.matches?.length || 0} Results)
            </h4>

            {simulationLoading ? (
              <div className="py-16 text-center text-xs text-dark-5">Running diagnostic simulation...</div>
            ) : simulationData?.matches?.length > 0 ? (
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
                {simulationData.matches
                  .filter((m: any) => activeNode === 'Input' || `T${m.relaxation_tier}` === activeNode)
                  .map((match: any) => {
                    const tierColors: Record<number, string> = {
                      1: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400',
                      2: 'bg-sky-100 text-sky-700 dark:bg-sky-950/20 dark:text-sky-400',
                      3: 'bg-amber-100 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400',
                      4: 'bg-rose-100 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400',
                    };
                    return (
                      <div 
                        key={match.user_id} 
                        className="bg-white dark:bg-dark-3 p-4 rounded-xl border border-stroke dark:border-dark-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-primary/20"
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative h-11 w-11 shrink-0 rounded-xl overflow-hidden bg-primary/10 flex items-center justify-center font-bold text-primary">
                            {match.profile_pic ? (
                              <Image src={match.profile_pic} alt={match.full_name} fill className="object-cover" unoptimized />
                            ) : (
                              match.full_name?.charAt(0) || 'U'
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h5 className="text-sm font-bold text-dark dark:text-white">{match.full_name}</h5>
                              <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${tierColors[match.relaxation_tier] || 'bg-gray-100 text-dark-5'}`}>
                                Tier {match.relaxation_tier}
                              </span>
                            </div>
                            <p className="text-[10px] text-dark-5 mt-0.5">
                              Age {match.age} • {match.city || 'Unknown Location'}
                            </p>
                          </div>
                        </div>
                        
                        {/* Compatibility Score Grid */}
                        <div className="flex items-center gap-4 shrink-0">
                          <div className="text-center">
                            <span className="text-[9px] font-black uppercase text-dark-6">Combined</span>
                            <div className="text-sm font-black text-primary mt-0.5">{match.combined_score}%</div>
                          </div>
                          <div className="h-6 w-px bg-stroke dark:bg-dark-4" />
                          <div className="text-center">
                            <span className="text-[9px] font-bold text-dark-5">Kundli</span>
                            <div className="text-xs font-bold text-dark dark:text-white mt-0.5">{match.kundli_score}%</div>
                          </div>
                          <div className="text-center">
                            <span className="text-[9px] font-bold text-dark-5">Traits</span>
                            <div className="text-xs font-bold text-dark dark:text-white mt-0.5">{match.personality_score}%</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                {simulationData.matches.filter((m: any) => activeNode === 'Input' || `T${m.relaxation_tier}` === activeNode).length === 0 && (
                  <div className="text-center py-10 bg-gray-50 dark:bg-dark-3 rounded-xl border border-dashed border-stroke dark:border-dark-4 text-xs text-dark-5">
                    No matching candidates found at this specific tier level.
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 border border-dashed border-stroke dark:border-dark-4 rounded-xl text-xs text-dark-5">
                No simulated data found for this user profile.
              </div>
            )}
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
    </div>
  );
}

export default function FlowTreePage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-gray-2 dark:bg-black">
        <div className="h-16 w-16 animate-spin rounded-full border-4 border-solid border-primary border-t-transparent"></div>
      </div>
    }>
      <FlowTreeContent />
    </Suspense>
  );
}
