'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { matchService, Match, UserForMatch } from '@/services/api/match.service';
import { userService, User } from '@/services/api/user.service';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { Toast } from '@/components/ui/Toast';

const isMatch = (pref: any, value: any) => {
    if (!pref || pref === 'Any') return true;
    if (!value) return false;
    
    const valStr = String(value).toLowerCase().trim();
    if (Array.isArray(pref)) {
        return pref.some(p => String(p).toLowerCase().trim() === valStr);
    }
    
    const prefs = String(pref).toLowerCase().split(',').map(p => p.trim());
    return prefs.includes(valStr);
};

export default function ManageMatchesPage() {
    const router = useRouter();
    const params = useParams();
    const userId = params?.id ? parseInt(params.id as string) : null;

    const [availableUsers, setAvailableUsers] = useState<UserForMatch[]>([]);
    const [activeMatches, setActiveMatches] = useState<Match[]>([]);
    const [currentUser, setCurrentUser] = useState<User | any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);
    const [availableSearchQuery, setAvailableSearchQuery] = useState('');
    const [activeSearchQuery, setActiveSearchQuery] = useState('');
    const [genderFilter, setGenderFilter] = useState<string>('all');
    const [religionFilter, setReligionFilter] = useState<string>('all');
    const [communityFilter, setCommunityFilter] = useState<string>('all');

    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'success',
    });

    const fetchData = useCallback(async () => {
        if (!userId) return;

        try {
            setLoading(true);

            // Fetch current user details
            const userRes = await userService.getUserDetails(userId);
            if (userRes.success && userRes.data) {
                setCurrentUser(userRes.data);
            }

            // Fetch active matches
            const matchesRes = await matchService.getMatches({ user_id: userId, limit: 100 });
            if (matchesRes.success && matchesRes.data) {
                setActiveMatches(matchesRes.data.matches);
            }

            // Fetch potential users
            const usersRes = await matchService.getUsersForMatches();
            if (usersRes.success && usersRes.data) {
                const matchedIds = new Set(matchesRes.data?.matches.map((m: any) => m.matched_user_id));
                matchedIds.add(userId); // Exclude self

                const filtered = usersRes.data.filter((u: any) => !matchedIds.has(u.user_id));
                setAvailableUsers(filtered);
            }

        } catch (err: any) {
            setError(err.message || 'Failed to load data');
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleAddMatch = async (candidateId: number) => {
        if (!userId || processing) return;

        setProcessing(true);
        try {
            const response = await matchService.addMatch({
                user_id: userId,
                matched_user_id: candidateId
            });

            if (response.success) {
                setToast({ open: true, message: 'Match added successfully', type: 'success' });
                fetchData();
            } else {
                setToast({ open: true, message: response.message || 'Failed to add match', type: 'error' });
            }
        } catch (err: any) {
            setToast({ open: true, message: err.message || 'Error adding match', type: 'error' });
        } finally {
            setProcessing(false);
        }
    };

    const handleRemoveMatch = async (matchId: number) => {
        setProcessing(true);
        try {
            const response = await matchService.deleteMatch(matchId);
            if (response.success) {
                setToast({ open: true, message: 'Match removed successfully', type: 'success' });
                fetchData();
            } else {
                setToast({ open: true, message: response.message || 'Failed to remove match', type: 'error' });
            }
        } catch (err: any) {
            setToast({ open: true, message: err.message || 'Error removing match', type: 'error' });
        } finally {
            setProcessing(false);
        }
    };

    // Advanced Compatibility Algorithm for Sorting
    const getScore = (candidate: any) => {
        const calculateOneWay = (targetPrefs: any, sourceProfile: any) => {
            if (!targetPrefs) return 100;
            let score = 0;
            let totalWeight = 0;
            const weights = { religion: 25, age: 20, marital: 15, education: 15, profession: 15, diet: 10 };

            totalWeight += weights.religion;
            if (!targetPrefs.preferred_religion || targetPrefs.preferred_religion === 'Any' || (Array.isArray(targetPrefs.preferred_religion) ? targetPrefs.preferred_religion.includes(sourceProfile?.religion) : targetPrefs.preferred_religion === sourceProfile?.religion)) score += weights.religion;

            totalWeight += weights.age;
            const age = sourceProfile?.age || sourceProfile?.profile?.age;
            if (!targetPrefs.min_age || (age >= targetPrefs.min_age && age <= (targetPrefs.max_age || 100))) score += weights.age;

            totalWeight += weights.marital;
            if (!targetPrefs.preferred_marital_status || targetPrefs.preferred_marital_status === 'Any' || targetPrefs.preferred_marital_status.includes(sourceProfile?.marital_status)) score += weights.marital;

            totalWeight += weights.profession;
            if (!targetPrefs.preferred_profession || targetPrefs.preferred_profession === 'Any' || (Array.isArray(targetPrefs.preferred_profession) ? targetPrefs.preferred_profession.includes(sourceProfile?.profession) : targetPrefs.preferred_profession === sourceProfile?.profession)) score += weights.profession;

            const communityWeight = 25;
            totalWeight += communityWeight;
            if (!targetPrefs.preferred_community || targetPrefs.preferred_community === 'Any' || (Array.isArray(targetPrefs.preferred_community) ? targetPrefs.preferred_community.includes(sourceProfile?.community) : targetPrefs.preferred_community === sourceProfile?.community)) score += communityWeight;

            return Math.round((score / totalWeight) * 100);
        };

        const aToB = calculateOneWay(currentUser?.preferences, candidate.profile);
        const bToA = calculateOneWay(candidate.preferences, currentUser?.profile);
        return Math.round((aToB + bToA) / 2);
    };

    const filteredAvailableUsers = availableUsers
        .filter(user => {
            const matchesSearch = user.full_name?.toLowerCase().includes(availableSearchQuery.toLowerCase()) ||
                user.email?.toLowerCase().includes(availableSearchQuery.toLowerCase()) ||
                user.user_id?.toString().includes(availableSearchQuery.toLowerCase());
            
            const matchesGender = genderFilter === 'all' || user.gender?.toLowerCase() === genderFilter.toLowerCase();
            const matchesReligion = religionFilter === 'all' || user.profile?.religion?.toLowerCase() === religionFilter.toLowerCase();
            const matchesCommunity = communityFilter === 'all' || user.profile?.community?.toLowerCase() === communityFilter.toLowerCase();

            return matchesSearch && matchesGender && matchesReligion && matchesCommunity;
        })
        .sort((a, b) => getScore(b) - getScore(a));

    const filteredActiveMatches = activeMatches.filter(match =>
        match.matched_user_name?.toLowerCase().includes(activeSearchQuery.toLowerCase()) ||
        match.matched_user_email?.toLowerCase().includes(activeSearchQuery.toLowerCase()) ||
        match.match_id?.toString().includes(activeSearchQuery.toLowerCase())
    );

    if (!userId) return <div className="p-10 text-center font-black text-red-500">INVALID USER ID</div>;

    return (
        <div className="mx-auto max-w-screen-2xl p-4 md:p-6 2xl:p-10">
            <Breadcrumb pageName="AI Match Management" />

            {/* Header Section */}
            <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-black text-dark dark:text-white flex items-center gap-3">
                        <span className="h-8 w-1 bg-primary rounded-full"></span>
                        AI Matches for {currentUser?.full_name || 'User'}
                    </h2>
                    <p className="text-dark-6 text-sm font-medium mt-1">Managing recommendations and active matches</p>
                </div>
                <Link href="/admin/matches" className="flex items-center gap-2 rounded-lg border border-stroke bg-white px-6 py-2.5 font-black text-dark hover:bg-gray-50 transition dark:border-dark-3 dark:bg-dark-2 dark:text-white">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                    BACK TO LIST
                </Link>
            </div>

            {/* Preference Dashboard */}
            {currentUser && (
                <div className="mb-10 rounded-2xl border border-stroke bg-dark/5 p-8 shadow-sm dark:border-dark-3 dark:bg-dark-2/50 animate-in fade-in slide-in-from-top-4 duration-500">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-4">
                            <h3 className="text-xs font-black uppercase tracking-[0.2em] text-dark-6">Preference Dashboard</h3>
                            <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-black italic">BETA V2</span>
                        </div>
                        <div className="flex items-center gap-2">
                           <span className="text-[10px] font-black text-dark-6 opacity-40 uppercase tracking-widest">User ID</span>
                           <span className="text-sm font-black text-primary">#{userId}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                        {/* LEFT: Self Profile */}
                        <div className="space-y-8">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="h-2 w-2 rounded-full bg-primary animate-pulse"></div>
                                <h4 className="text-xs font-black uppercase text-primary tracking-widest italic underline decoration-2 underline-offset-4">Self Profile Summary</h4>
                            </div>
                            
                            <div className="space-y-6">
                                <div>
                                    <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Basic & Background</p>
                                    <div className="grid grid-cols-3 gap-3">
                                        <DetailItem label="Age/Gender" value={`${currentUser.age || 'N/A'} • ${currentUser.gender}`} />
                                        <DetailItem label="Religion" value={currentUser.profile?.religion || 'N/A'} />
                                        <DetailItem label="Community" value={currentUser.profile?.community || 'N/A'} />
                                        <DetailItem label="Caste" value={currentUser.profile?.caste || 'N/A'} />
                                        <DetailItem label="Mother Tongue" value={currentUser.profile?.mother_tongue || 'N/A'} />
                                        <DetailItem label="Gotra" value={currentUser.profile?.gotra || 'N/A'} />
                                        <DetailItem label="Marital" value={currentUser.profile?.marital_status || 'N/A'} />
                                    </div>
                                </div>
                                
                                <div className="grid grid-cols-2 gap-8">
                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Physical & Lifestyle</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            <DetailItem label="Height" value={`${currentUser.profile?.height_cm || 'N/A'} cm`} />
                                            <DetailItem label="Weight" value={`${currentUser.profile?.weight_kg || 'N/A'} kg`} />
                                            <DetailItem label="Complexion" value={currentUser.profile?.complexion || 'N/A'} />
                                            <DetailItem label="Diet" value={currentUser.profile?.diet || 'N/A'} />
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Professional & Location</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            <DetailItem label="Income" value={currentUser.profile?.annual_income || 'N/A'} />
                                            <DetailItem label="Location" value={`${currentUser.profile?.city || 'N/A'}, ${currentUser.profile?.state || 'N/A'}`} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* RIGHT: Partner Preferences */}
                        <div className="space-y-8 lg:border-l lg:border-stroke lg:pl-12 dark:lg:border-dark-3">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="h-2 w-2 rounded-full bg-green animate-pulse"></div>
                                    <h4 className="text-xs font-black uppercase text-green tracking-widest italic underline decoration-2 underline-offset-4">Partner Preferences</h4>
                                </div>
                                <span className="text-[9px] font-black bg-green/10 text-green px-2 py-1 rounded-full uppercase tracking-tighter">Looking For</span>
                            </div>

                            <div className="space-y-6">
                                <div>
                                    <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Basic Criteria</p>
                                    <div className="grid grid-cols-3 gap-3">
                                        <DetailItem label="Age Range" value={`${currentUser.preferences?.min_age || 18} - ${currentUser.preferences?.max_age || 70} yrs`} />
                                        <DetailItem label="Preferred Gender" value={currentUser.preferences?.preferred_gender || 'Opposite'} />
                                        <DetailItem label="Height Range" value={`${currentUser.preferences?.min_height_cm || 120} - ${currentUser.preferences?.max_height_cm || 210} cm`} />
                                        <DetailItem label="Religions" value={currentUser.preferences?.preferred_religion || 'Any'} />
                                        <DetailItem label="Communities" value={currentUser.preferences?.preferred_community || 'Any'} />
                                        <DetailItem label="Marital" value={currentUser.preferences?.preferred_marital_status || 'Any'} />
                                        <DetailItem label="Castes" value={currentUser.preferences?.preferred_caste || 'Any'} />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-8">
                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Professional & Location</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            <DetailItem label="Education" value={currentUser.preferences?.preferred_education || 'Any'} />
                                            <DetailItem label="Profession" value={currentUser.preferences?.preferred_profession || 'Any'} />
                                            <DetailItem label="Min Income" value={currentUser.preferences?.min_income?.toString() || 'Any'} />
                                            <DetailItem label="Cities" value={currentUser.preferences?.preferred_cities || 'Any'} />
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Lifestyle Prefs</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            <DetailItem label="Diet" value={currentUser.preferences?.preferred_diet || 'Any'} />
                                            <DetailItem label="Smoking" value={currentUser.preferences?.preferred_smoking || 'Any'} />
                                            <DetailItem label="Drinking" value={currentUser.preferences?.preferred_drinking || 'Any'} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 h-[calc(100vh-320px)]">
                {/* Column 1: Potential AI Matches */}
                <div className="flex flex-col h-full overflow-hidden rounded-2xl border border-stroke bg-white shadow-2 dark:border-dark-3 dark:bg-dark-2">
                    <div className="shrink-0 border-b border-stroke px-6 py-5 dark:border-dark-3 bg-gray-50/50 dark:bg-dark-3/50">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="font-black text-dark dark:text-white text-lg">AI Recommendations</h3>
                                <p className="text-xs text-dark-6 font-bold uppercase opacity-60">Smart Sorted by Match Score</p>
                            </div>
                            <span className="bg-primary text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg shadow-primary/20">
                                {filteredAvailableUsers.length} FOUND
                            </span>
                        </div>
                        
                        <div className="space-y-3">
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Search by name, email or ID..."
                                    value={availableSearchQuery}
                                    onChange={(e) => setAvailableSearchQuery(e.target.value)}
                                    className="w-full rounded-md border border-stroke bg-white px-4 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary dark:border-dark-3 dark:bg-dark-2 dark:focus:border-primary"
                                />
                                <svg className="absolute right-3 top-2.5 h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            {/* Quick Filters */}
                            <div className="flex flex-wrap gap-2 pt-1">
                                <FilterChip label="All" active={genderFilter === 'all' && religionFilter === 'all'} onClick={() => { setGenderFilter('all'); setReligionFilter('all'); }} />
                                <FilterChip label="Male" active={genderFilter === 'male'} onClick={() => setGenderFilter('male')} />
                                <FilterChip label="Female" active={genderFilter === 'female'} onClick={() => setGenderFilter('female')} />
                                {currentUser?.profile?.religion && (
                                    <FilterChip label={`Same Religion (${currentUser.profile.religion})`} active={religionFilter === currentUser.profile.religion.toLowerCase()} onClick={() => setReligionFilter(currentUser.profile.religion.toLowerCase())} />
                                )}
                                {currentUser?.profile?.community && (
                                    <FilterChip label={`Same Community (${currentUser.profile.community})`} active={communityFilter === currentUser.profile.community.toLowerCase()} onClick={() => setCommunityFilter(currentUser.profile.community.toLowerCase())} />
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar min-h-0 bg-gray-50/20 dark:bg-dark-3/10">
                        {filteredAvailableUsers.map(user => (
                            <CandidateCard 
                                key={user.user_id} 
                                user={user} 
                                onAdd={() => handleAddMatch(user.user_id)}
                                matchPrefs={currentUser?.preferences}
                                currentUser={currentUser}
                                processing={processing}
                            />
                        ))}
                        {filteredAvailableUsers.length === 0 && !loading && (
                            <div className="text-center p-12">
                                <div className="text-4xl mb-4 opacity-20">🔍</div>
                                <p className="text-dark-6 font-black uppercase text-xs">No potential matches found</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Column 2: Active Matches */}
                <div className="flex flex-col h-full overflow-hidden rounded-2xl border border-stroke bg-white shadow-2 dark:border-dark-3 dark:bg-dark-2">
                    <div className="shrink-0 border-b border-stroke px-6 py-5 dark:border-dark-3 bg-white dark:bg-gray-dark">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-black text-dark dark:text-white text-lg italic">Current Active Matches</h3>
                            <span className="bg-green text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg shadow-green/20">
                                {filteredActiveMatches.length} ACTIVE
                            </span>
                        </div>
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Filter active matches..."
                                value={activeSearchQuery}
                                onChange={(e) => setActiveSearchQuery(e.target.value)}
                                className="w-full rounded-md border border-stroke bg-white px-4 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary dark:border-dark-3 dark:bg-dark-2"
                            />
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar min-h-0">
                        {filteredActiveMatches.map(match => (
                            <div
                                key={match.match_id}
                                className="flex items-center justify-between rounded-xl border border-stroke bg-white p-4 shadow-sm hover:border-primary/30 transition-all dark:border-dark-3 dark:bg-dark-2"
                            >
                                <div className="flex items-center gap-4">
                                    <div className="h-14 w-14 rounded-2xl overflow-hidden border border-gray-100 relative shadow-inner">
                                        {match.matched_user_profile_pic ? (
                                            <Image src={match.matched_user_profile_pic} alt="User" fill className="object-cover" unoptimized />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center bg-gray-50 dark:bg-dark-3 text-xl font-black text-primary/30">
                                                {match.matched_user_name?.charAt(0)}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <h4 className="font-black text-dark dark:text-white text-base leading-tight">{match.matched_user_name}</h4>
                                        <p className="text-[11px] font-bold text-dark-6 mt-0.5">{match.matched_user_email}</p>
                                        <div className="flex items-center gap-2 mt-2">
                                            <span className="text-[9px] font-black bg-primary/10 text-primary px-2 py-0.5 rounded uppercase tracking-tighter">Match #{match.match_id}</span>
                                            <span className="text-[9px] font-black text-dark-6 opacity-40 uppercase tracking-widest">
                                                {match.created_at ? new Date(match.created_at).toLocaleDateString() : 'N/A'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleRemoveMatch(match.match_id)}
                                    disabled={processing}
                                    className="h-10 w-10 flex items-center justify-center rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors disabled:opacity-50 border border-transparent hover:border-red-100"
                                    title="Remove Match"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                            </div>
                        ))}
                        {filteredActiveMatches.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full py-12 text-center opacity-30">
                                <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                                <p className="font-black uppercase text-xs tracking-widest">No active matches</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <Toast open={toast.open} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, open: false })} />
        </div>
    );
}

// Helper Components
function MatchFactor({ label, matched }: { label: string; matched: boolean }) {
    return (
        <div className="flex items-center gap-1.5">
            <div className={`h-4 w-4 rounded-full flex items-center justify-center text-[10px] ${matched ? 'bg-green text-white' : 'bg-red-500 text-white'}`}>
                {matched ? '✓' : '×'}
            </div>
            <span className={`text-[10px] font-bold ${matched ? 'text-dark dark:text-white' : 'text-dark-6 opacity-60'}`}>
                {label}
            </span>
        </div>
    );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className={`px-3 py-1 rounded-full text-[10px] font-black transition-all border ${
                active 
                    ? 'bg-primary border-primary text-white shadow-md' 
                    : 'bg-white border-stroke text-dark-5 hover:bg-gray-50 dark:bg-dark-2 dark:border-dark-3'
            }`}
        >
            {label.toUpperCase()}
        </button>
    );
}

function DetailItem({ label, value }: { label: string; value: string }) {
    return (
        <div className="bg-white dark:bg-dark-2 p-2 rounded-lg border border-stroke dark:border-dark-3 shadow-sm">
            <p className="text-[9px] font-black text-dark-6 uppercase mb-1 opacity-50 tracking-tighter">{label}</p>
            <p className="text-xs font-black text-dark dark:text-white truncate" title={value}>{value}</p>
        </div>
    );
}

function CandidateCard({ user, onAdd, matchPrefs, currentUser, processing }: { user: any; onAdd: () => void; matchPrefs: any; currentUser: any; processing: boolean }) {
    const [expanded, setExpanded] = useState(false);

    const weights = {
        religion: 30,
        community: 20,
        age: 20,
        marital: 15,
        profession: 15
    };

    const calculateScore = (targetProfile: any, targetPrefs: any, sourceProfile: any) => {
        if (!targetPrefs) return 100;
        let score = 0;
        let totalWeight = 0;

        totalWeight += weights.religion;
        if (isMatch(targetPrefs.preferred_religion, sourceProfile?.religion)) score += weights.religion;

        totalWeight += weights.age;
        const age = sourceProfile?.age || sourceProfile?.profile?.age;
        if (!targetPrefs.min_age || (age >= targetPrefs.min_age && age <= (targetPrefs.max_age || 100))) score += weights.age;

        totalWeight += weights.marital;
        if (isMatch(targetPrefs.preferred_marital_status, sourceProfile?.marital_status)) score += weights.marital;

        totalWeight += weights.profession;
        if (isMatch(targetPrefs.preferred_profession, sourceProfile?.profession)) score += weights.profession;

        totalWeight += weights.community;
        if (isMatch(targetPrefs.preferred_community, sourceProfile?.community)) score += weights.community;

        return Math.round((score / totalWeight) * 100);
    };

    const scoreAtoB = calculateScore(user.profile, matchPrefs, user.profile);
    const scoreBtoA = calculateScore(currentUser?.profile, user.preferences, currentUser?.profile);
    const mutualScore = Math.round((scoreAtoB + scoreBtoA) / 2);

    const matchBreakdown = `Score Breakdown:\n- Religion: ${weights.religion}%\n- Community: ${weights.community}%\n- Age: ${weights.age}%\n- Marital: ${weights.marital}%\n- Profession: ${weights.profession}%`;

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-green bg-green/10 border-green/20';
        if (score >= 50) return 'text-orange-500 bg-orange-500/10 border-orange-500/20';
        return 'text-red-500 bg-red-500/10 border-red-500/20';
    };

    return (
        <div className="rounded-xl border border-stroke bg-white shadow-sm hover:shadow-md transition-all dark:border-dark-3 dark:bg-dark-2 overflow-hidden">
            <div className="flex items-center gap-4 p-4">
                <div className="h-16 w-16 rounded-2xl overflow-hidden border border-gray-100 shrink-0 relative shadow-inner">
                    {user.photos && user.photos.length > 0 && user.photos[0].photo_url ? (
                        <Image src={user.photos[0].photo_url} alt="User" fill className="object-cover" unoptimized />
                    ) : (
                        <div className="h-full w-full flex items-center justify-center bg-gray-50 dark:bg-dark-3 text-xl font-black text-primary/30">
                            {user.full_name?.charAt(0)}
                        </div>
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <h4 className="font-black text-dark dark:text-white truncate text-base">{user.full_name}</h4>
                        <div 
                            className={`cursor-help px-2 py-0.5 rounded-full text-[10px] font-black border ${getScoreColor(mutualScore)}`}
                            title={matchBreakdown}
                        >
                            {mutualScore}% MATCH
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-y-1 gap-x-3">
                        <span className="text-[11px] font-bold text-dark-5 bg-gray-100 dark:bg-dark-3 px-2 py-0.5 rounded">ID: {user.user_id}</span>
                        <span className="text-[11px] font-bold text-dark-5">
                            {user.profile?.age || 'N/A'} yrs • {user.profile?.height_cm || 'N/A'} cm
                        </span>
                        <span className="text-[11px] font-bold text-primary">
                            {user.profile?.city || 'N/A'}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => onAdd()}
                        disabled={processing}
                        className="rounded-lg bg-primary px-4 py-2 text-xs font-black text-white hover:bg-opacity-90 disabled:bg-opacity-50 shadow-lg shadow-primary/20"
                    >
                        ADD MATCH
                    </button>
                    <button 
                        onClick={() => setExpanded(!expanded)}
                        className={`h-8 w-8 flex items-center justify-center rounded-lg border border-stroke dark:border-dark-3 transition-colors ${expanded ? 'bg-dark text-white' : 'bg-white dark:bg-dark-2'}`}
                    >
                        <svg className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                    </button>
                </div>
            </div>
            
            {expanded && (
                <div className="bg-gray-50/30 dark:bg-dark-3/10 p-5 border-t border-stroke dark:border-dark-3 animate-in fade-in slide-in-from-top-2 duration-300">
                    {/* Match Analysis Section */}
                    <div className="mb-6 p-3 rounded-xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 shadow-inner">
                        <p className="text-[10px] font-black text-primary uppercase mb-3 tracking-widest flex items-center gap-2">
                            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-white">i</span>
                            Match Analysis (Why {mutualScore}%?)
                        </p>
                        <div className="flex flex-wrap gap-y-2 gap-x-4">
                            <MatchFactor label="Religion" matched={isMatch(matchPrefs?.preferred_religion, user.profile?.religion)} />
                            <MatchFactor label="Community" matched={isMatch(matchPrefs?.preferred_community, user.profile?.community)} />
                            <MatchFactor label="Age Range" matched={!!user.profile?.age && (!matchPrefs?.min_age || (user.profile.age >= matchPrefs.min_age && user.profile.age <= (matchPrefs.max_age || 100)))} />
                            <MatchFactor label="Marital" matched={isMatch(matchPrefs?.preferred_marital_status, user.profile?.marital_status)} />
                            <MatchFactor label="Profession" matched={isMatch(matchPrefs?.preferred_profession, user.profile?.profession)} />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Column 1: Candidate's Profile */}
                        <div className="space-y-4">
                            <div>
                                <p className="text-[9px] font-black text-dark-6 uppercase mb-2 tracking-widest opacity-60">Candidate&apos;s Profile</p>
                                <div className="grid grid-cols-3 gap-2">
                                    <DetailItem label="Marital" value={user.profile?.marital_status || 'N/A'} />
                                    <DetailItem label="Religion" value={user.profile?.religion || 'N/A'} />
                                    <DetailItem label="Community" value={user.profile?.community || 'N/A'} />
                                    <DetailItem label="Caste" value={user.profile?.caste || 'N/A'} />
                                    <DetailItem label="Gotra" value={user.profile?.gotra || 'N/A'} />
                                    <DetailItem label="Mother Tongue" value={user.profile?.mother_tongue || 'N/A'} />
                                    <DetailItem label="Complexion" value={user.profile?.complexion || 'N/A'} />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-stroke/30">
                                <div>
                                    <p className="text-[9px] font-black text-dark-6 uppercase mb-1.5 opacity-50">Professional</p>
                                    <div className="grid grid-cols-1 gap-2">
                                        <DetailItem label="Income" value={user.profile?.annual_income || 'N/A'} />
                                        <DetailItem label="Profession" value={user.profile?.profession || 'N/A'} />
                                    </div>
                                </div>
                                <div>
                                    <p className="text-[9px] font-black text-dark-6 uppercase mb-1.5 opacity-50">Lifestyle</p>
                                    <div className="grid grid-cols-1 gap-2">
                                        <DetailItem label="Diet" value={user.profile?.diet || 'N/A'} />
                                        <DetailItem label="Smoking" value={user.profile?.smoking || 'N/A'} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Column 2: Candidate's Preferences */}
                        <div className="space-y-4 border-l border-stroke/50 pl-8 dark:border-dark-4/50">
                            <div>
                                <p className="text-[9px] font-black text-green uppercase mb-2 tracking-widest opacity-70">Candidate Looking For</p>
                                <div className="grid grid-cols-3 gap-2">
                                    <DetailItem label="Age Pref" value={`${user.preferences?.min_age || 18} - ${user.preferences?.max_age || 70}`} />
                                    <DetailItem label="Gender Pref" value={user.preferences?.preferred_gender || 'Opposite'} />
                                    <DetailItem label="Religion" value={user.preferences?.preferred_religion || 'Any'} />
                                    <DetailItem label="Community" value={user.preferences?.preferred_community || 'Any'} />
                                    <DetailItem label="Marital" value={user.preferences?.preferred_marital_status || 'Any'} />
                                    <DetailItem label="Mother Tongue" value={user.preferences?.preferred_mother_tongue || 'Any'} />
                                    <DetailItem label="Education" value={user.preferences?.preferred_education || 'Any'} />
                                    <DetailItem label="Diet" value={user.preferences?.preferred_diet || 'Any'} />
                                </div>
                            </div>
                            <div className="pt-2 border-t border-stroke/30">
                                <p className="text-[9px] font-black text-green uppercase mb-1.5 opacity-50">Other Prefs</p>
                                <div className="grid grid-cols-2 gap-2">
                                    <DetailItem label="Profession" value={user.preferences?.preferred_profession || 'Any'} />
                                    <DetailItem label="Cities" value={user.preferences?.preferred_cities || 'Any'} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
