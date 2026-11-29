'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { matchService, UserManualMatch, UserForMatch } from '@/services/api/match.service';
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

export default function ManageManualMatchesPage() {
    const router = useRouter();
    const params = useParams();
    const userId = params?.id ? parseInt(params.id as string) : null;

    const [availableUsers, setAvailableUsers] = useState<UserForMatch[]>([]);
    const [genderFilter, setGenderFilter] = useState<string>('all');
    const [religionFilter, setReligionFilter] = useState<string>('all');
    const [activeMatches, setActiveMatches] = useState<UserManualMatch[]>([]);
    const [currentUser, setCurrentUser] = useState<UserForMatch | null>(null);
    const [showPrefs, setShowPrefs] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);
    const [availableSearchQuery, setAvailableSearchQuery] = useState('');
    const [activeSearchQuery, setActiveSearchQuery] = useState('');

    // Advanced Filters State
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [maritalFilter, setMaritalFilter] = useState<string>('all');
    const [casteFilter, setCasteFilter] = useState<string>('');
    const [cityFilter, setCityFilter] = useState<string>('');
    const [minScoreFilter, setMinScoreFilter] = useState<number>(0);

    // Admin Note Modal State
    const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
    const [targetUserIdForNote, setTargetUserIdForNote] = useState<number | null>(null);
    const [adminNoteText, setAdminNoteText] = useState('');

    // Comparison Modal State
    const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
    const [candidateToCompare, setCandidateToCompare] = useState<UserForMatch | null>(null);

    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'success',
    });

    const fetchData = useCallback(async () => {
        if (!userId) return;

        try {
            setLoading(true);

            // Fetch all data in parallel for speed
            const [usersRes, matchesRes] = await Promise.all([
                matchService.getUsersForMatches(),
                matchService.getUserManualMatchesByUser(userId)
            ]);

            if (usersRes.success && usersRes.data) {
                const user = usersRes.data.find((u: UserForMatch) => u.user_id === userId);
                if (!user) {
                    setError("This user has disabled Matchmaker Picks or is not eligible for manual matches.");
                    setLoading(false);
                    return;
                }
                setCurrentUser(user || null);

                // Filter available users (exclude matched and self)
                const matchedIds = new Set(matchesRes.data?.map(m => m.matched_user_id) || []);
                matchedIds.add(userId);

                const filtered = usersRes.data.filter((u: any) => !matchedIds.has(u.user_id));
                setAvailableUsers(filtered);
            }

            if (matchesRes.success && matchesRes.data) {
                setActiveMatches(matchesRes.data);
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

    const handleAddMatch = async (targetUserId: number, adminNote?: string) => {
        if (!targetUserId || !userId) return;
        if (processing) return;

        setProcessing(true);
        try {
            const res = await matchService.createUserManualMatch({
                user_id: userId,
                matched_user_id: targetUserId,
                admin_note: adminNote
            });

            if (res.success) {
                setToast({ open: true, message: 'Manual match added successfully', type: 'success' });
                fetchData(); // Refresh lists
            } else {
                setToast({ open: true, message: res.message || 'Failed to add match', type: 'error' });
            }
        } catch (err: any) {
            setToast({ open: true, message: err.message || 'Error adding match', type: 'error' });
        } finally {
            setProcessing(false);
        }
    };

    const triggerAddMatchConfirmation = (targetUserId: number) => {
        setTargetUserIdForNote(targetUserId);
        setAdminNoteText('');
        setIsNoteModalOpen(true);
    };

    const handleConfirmAddMatch = async () => {
        if (!targetUserIdForNote) return;
        setIsNoteModalOpen(false);
        await handleAddMatch(targetUserIdForNote, adminNoteText);
        setTargetUserIdForNote(null);
        setAdminNoteText('');
    };

    const handleRemoveMatch = async (match: UserManualMatch) => {
        setProcessing(true);
        try {
            const response = await matchService.deleteUserManualMatch(match.manual_match_id, {
                user_id: match.user_id,
                matched_user_id: match.matched_user_id
            });
            if (response.success) {
                setToast({ open: true, message: 'Manual match removed successfully', type: 'success' });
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

    // Scroll Persistence Logic - Available Matches
    const availableScrollRef = useCallback((node: HTMLDivElement) => {
        if (node !== null && userId) {
            const savedScroll = sessionStorage.getItem(`available_match_scroll_${userId}`);
            if (savedScroll) {
                setTimeout(() => {
                    node.scrollTop = Number(savedScroll);
                }, 100);
            }
        }
    }, [userId]);

    const handleAvailableScroll = (e: React.UIEvent<HTMLDivElement>) => {
        if (userId) {
            sessionStorage.setItem(`available_match_scroll_${userId}`, e.currentTarget.scrollTop.toString());
        }
    };

    // Scroll Persistence Logic - Active Matches
    const activeScrollRef = useCallback((node: HTMLDivElement) => {
        if (node !== null && userId) {
            const savedScroll = sessionStorage.getItem(`active_match_scroll_${userId}`);
            if (savedScroll) {
                setTimeout(() => {
                    node.scrollTop = Number(savedScroll);
                }, 100);
            }
        }
    }, [userId]);

    const handleActiveScroll = (e: React.UIEvent<HTMLDivElement>) => {
        if (userId) {
            sessionStorage.setItem(`active_match_scroll_${userId}`, e.currentTarget.scrollTop.toString());
        }
    };

    if (!userId) return <div>Invalid User ID</div>;

    // Compatibility Algorithm for Sorting
    const getScore = (candidate: UserForMatch) => {
        const calculateOneWay = (targetPrefs: any, sourceProfile: any) => {
            if (!targetPrefs) return 100;
            let score = 0;
            let totalWeight = 0;
            const weights = { religion: 30, community: 20, age: 20, marital: 15, profession: 15 };

            totalWeight += weights.religion;
            if (isMatch(targetPrefs.preferred_religion, sourceProfile?.religion)) score += weights.religion;

            totalWeight += weights.age;
            const age = sourceProfile?.age || sourceProfile?.profile?.age;
            if (!targetPrefs.min_age || (age >= targetPrefs.min_age && age <= (targetPrefs.max_age || 100))) score += weights.age;

            totalWeight += weights.marital;
            if (isMatch(targetPrefs.preferred_marital_status, sourceProfile?.marital_status)) score += weights.marital;

            totalWeight += weights.profession;
            if (isMatch(targetPrefs.preferred_profession, sourceProfile?.profession)) score += weights.profession;

            const communityWeight = 20;
            totalWeight += communityWeight;
            if (isMatch(targetPrefs.preferred_community, sourceProfile?.community)) score += communityWeight;

            return Math.round((score / totalWeight) * 100); // Simplified for sorting speed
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

            // Advanced Filters checks
            const matchesMarital = maritalFilter === 'all' || user.profile?.marital_status?.toLowerCase() === maritalFilter.toLowerCase();
            const matchesCaste = !casteFilter || user.profile?.caste?.toLowerCase().includes(casteFilter.toLowerCase());
            const matchesCity = !cityFilter || 
                user.profile?.city?.toLowerCase().includes(cityFilter.toLowerCase()) || 
                user.city?.toLowerCase().includes(cityFilter.toLowerCase()) ||
                user.profile?.state?.toLowerCase().includes(cityFilter.toLowerCase());
            
            const score = getScore(user);
            const matchesScore = score >= minScoreFilter;

            return matchesSearch && matchesGender && matchesReligion && matchesMarital && matchesCaste && matchesCity && matchesScore;
        })
        .sort((a, b) => getScore(b) - getScore(a)); // Sort by Score DESC

    const filteredActiveMatches = activeMatches.filter(match =>
        match.full_name?.toLowerCase().includes(activeSearchQuery.toLowerCase()) ||
        match.city?.toLowerCase().includes(activeSearchQuery.toLowerCase()) ||
        match.profession?.toLowerCase().includes(activeSearchQuery.toLowerCase()) ||
        match.matched_user_id?.toString().includes(activeSearchQuery.toLowerCase())
    );

    return (
        <>
            <Breadcrumb pageName="Manage Manual Matches" />

            <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-bold text-dark dark:text-white">
                        Managing Manual Matches for {currentUser?.full_name || 'User'}
                    </h2>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setShowPrefs(!showPrefs)}
                            className="flex items-center gap-2 rounded-lg border border-primary bg-white px-4 py-2 font-medium text-primary hover:bg-primary/5 transition dark:bg-dark-2"
                        >
                            {showPrefs ? 'Hide Preferences' : 'Show Preferences'}
                            <svg className={`w-4 h-4 transition-transform ${showPrefs ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                        </button>
                        <Link href="/admin/matches/manual" className="rounded-lg border border-stroke bg-white px-4 py-2 font-medium hover:bg-gray-100 dark:border-dark-3 dark:bg-dark-2">
                            Back
                        </Link>
                    </div>
                </div>

                {/* Preferences & Profile Summary (Expandable) */}
                {showPrefs && currentUser && (
                    <div className="rounded-xl border border-stroke bg-white p-6 shadow-sm dark:border-dark-3 dark:bg-gray-dark animate-in fade-in slide-in-from-top-4 duration-300">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                            {/* Section 1: Self Profile */}
                            <div>
                                <div className="flex items-center justify-between mb-4 pb-2 border-b border-stroke dark:border-dark-3">
                                    <h3 className="text-sm font-black uppercase tracking-wider text-primary flex items-center gap-2">
                                        <span className="h-2 w-2 rounded-full bg-primary"></span>
                                        Self Profile Summary
                                    </h3>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">ID: {currentUser.user_id}</span>
                                </div>
                                
                                <div className="space-y-6">
                                    {/* Personal Info */}
                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Basic & Background</p>
                                        <div className="grid grid-cols-3 gap-3">
                                            <DetailItem label="Age/Gender" value={`${currentUser.age || 'N/A'} • ${currentUser.gender || 'N/A'}`} />
                                            <DetailItem label="Religion" value={currentUser.profile?.religion || 'N/A'} />
                                            <DetailItem label="Community" value={currentUser.profile?.community || 'N/A'} />
                                            <DetailItem label="Caste" value={currentUser.profile?.caste || 'N/A'} />
                                            <DetailItem label="Mother Tongue" value={currentUser.profile?.mother_tongue || 'N/A'} />
                                            <DetailItem label="Gotra" value={currentUser.profile?.gotra || 'N/A'} />
                                            <DetailItem label="Marital" value={currentUser.profile?.marital_status || 'N/A'} />
                                        </div>
                                    </div>

                                    {/* Physical & Lifestyle */}
                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Physical & Lifestyle</p>
                                        <div className="grid grid-cols-3 gap-3">
                                            <DetailItem label="Height" value={`${currentUser.profile?.height_cm || 'N/A'} cm`} />
                                            <DetailItem label="Weight" value={`${currentUser.profile?.weight_kg || 'N/A'} kg`} />
                                            <DetailItem label="Complexion" value={currentUser.profile?.complexion || 'N/A'} />
                                            <DetailItem label="Diet" value={currentUser.profile?.diet || 'N/A'} />
                                            <DetailItem label="Smoking" value={currentUser.profile?.smoking || 'N/A'} />
                                            <DetailItem label="Drinking" value={currentUser.profile?.drinking || 'N/A'} />
                                        </div>
                                    </div>

                                    {/* Professional */}
                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Professional & Location</p>
                                        <div className="grid grid-cols-2 gap-3">
                                            <DetailItem label="Education" value={currentUser.profile?.highest_education || 'N/A'} />
                                            <DetailItem label="Profession" value={currentUser.profile?.profession || 'N/A'} />
                                            <DetailItem label="Income" value={currentUser.profile?.annual_income || 'N/A'} />
                                            <DetailItem label="Location" value={`${currentUser.city || 'N/A'}, ${currentUser.profile?.state || 'N/A'}`} />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Partner Preferences */}
                            <div className="border-l border-stroke pl-10 dark:border-dark-3">
                                <div className="flex items-center justify-between mb-4 pb-2 border-b border-stroke dark:border-dark-3">
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-green flex items-center gap-2">
                                        <span className="h-2 w-2 rounded-full bg-green"></span>
                                        Partner Preferences
                                    </h3>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green/10 text-green">Looking For</span>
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
                                            <DetailItem label="Mother Tongue" value={currentUser.preferences?.preferred_mother_tongue || 'Any'} />
                                            <DetailItem label="Castes" value={currentUser.preferences?.preferred_caste || 'Any'} />
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Professional & Location</p>
                                        <div className="grid grid-cols-2 gap-3">
                                            <DetailItem label="Education" value={currentUser.preferences?.preferred_education || 'Any'} />
                                            <DetailItem label="Profession" value={currentUser.preferences?.preferred_profession || 'Any'} />
                                            <DetailItem label="Min Income" value={currentUser.preferences?.min_income || 'Any'} />
                                            <DetailItem label="Cities" value={currentUser.preferences?.preferred_cities || 'Any'} />
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-black text-dark-6 uppercase mb-2">Lifestyle Prefs</p>
                                        <div className="grid grid-cols-3 gap-3">
                                            <DetailItem label="Diet" value={currentUser.preferences?.preferred_diet || 'Any'} />
                                            <DetailItem label="Smoking" value={currentUser.preferences?.preferred_smoking || 'Any'} />
                                            <DetailItem label="Drinking" value={currentUser.preferences?.preferred_drinking || 'Any'} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 h-[calc(100vh-200px)]">

                {/* Available Users Column */}
                <div className="flex flex-col h-full overflow-hidden rounded-xl border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark">
                    <div className="shrink-0 border-b border-stroke px-6 py-4 dark:border-dark-3 bg-gray-50 dark:bg-dark-2 rounded-t-xl space-y-3">
                        <div>
                            <h3 className="font-bold text-black dark:text-white">Available Potential Matches ({availableUsers.length})</h3>
                            <p className="text-sm text-gray-500">Find and add matches from the list below</p>
                        </div>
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
                                <FilterChip 
                                    label={`Same Religion (${currentUser.profile.religion})`} 
                                    active={religionFilter === currentUser.profile.religion.toLowerCase()} 
                                    onClick={() => {
                                        const rel = currentUser?.profile?.religion;
                                        if (rel) setReligionFilter(rel.toLowerCase());
                                    }} 
                                />
                            )}
                            <button
                                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                                className={`px-3 py-1 rounded-full text-[10px] font-black border flex items-center gap-1 transition-all ${
                                    showAdvancedFilters 
                                        ? 'bg-primary border-primary text-white shadow-md' 
                                        : 'bg-white border-stroke text-dark-5 hover:bg-gray-50 dark:bg-dark-2 dark:border-dark-3'
                                }`}
                            >
                                ⚙️ ADVANCED FILTERS {showAdvancedFilters ? '▲' : '▼'}
                            </button>
                        </div>

                        {showAdvancedFilters && (
                            <div className="bg-white dark:bg-dark-2 p-3 rounded-lg border border-stroke dark:border-dark-3 shadow-inner space-y-3 grid grid-cols-2 gap-3 text-xs animate-in fade-in duration-200">
                                <div>
                                    <label className="block text-[10px] font-bold text-dark-5 uppercase mb-1">Marital Status</label>
                                    <select
                                        value={maritalFilter}
                                        onChange={(e) => setMaritalFilter(e.target.value)}
                                        className="w-full rounded border border-stroke bg-white px-2 py-1 text-xs outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                    >
                                        <option value="all">All Marital Statuses</option>
                                        <option value="never married">Never Married</option>
                                        <option value="divorced">Divorced</option>
                                        <option value="widowed">Widowed</option>
                                        <option value="awaiting divorce">Awaiting Divorce</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-dark-5 uppercase mb-1">Caste / Gotra</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., Brahmin"
                                        value={casteFilter}
                                        onChange={(e) => setCasteFilter(e.target.value)}
                                        className="w-full rounded border border-stroke bg-white px-2 py-1 text-xs outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-dark-5 uppercase mb-1">City / Location</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., Delhi"
                                        value={cityFilter}
                                        onChange={(e) => setCityFilter(e.target.value)}
                                        className="w-full rounded border border-stroke bg-white px-2 py-1 text-xs outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-dark-5 uppercase mb-1">Min Match Score: {minScoreFilter}%</label>
                                    <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        step="5"
                                        value={minScoreFilter}
                                        onChange={(e) => setMinScoreFilter(parseInt(e.target.value))}
                                        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-dark-3 accent-primary"
                                    />
                                </div>
                                <div className="col-span-2 flex justify-end">
                                    <button 
                                        onClick={() => {
                                            setMaritalFilter('all');
                                            setCasteFilter('');
                                            setCityFilter('');
                                            setMinScoreFilter(0);
                                        }}
                                        className="text-[9px] font-bold text-red-500 hover:underline"
                                    >
                                        RESET FILTERS
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                    <div 
                        ref={availableScrollRef}
                        onScroll={handleAvailableScroll}
                        className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar min-h-0"
                    >
                        {filteredAvailableUsers.map(user => (
                            <CandidateCard 
                                key={user.user_id} 
                                user={user} 
                                onAdd={() => triggerAddMatchConfirmation(user.user_id)}
                                onCompare={() => {
                                    setCandidateToCompare(user);
                                    setIsCompareModalOpen(true);
                                }}
                                matchPrefs={currentUser?.preferences}
                                currentUser={currentUser}
                                processing={processing}
                            />
                        ))}
                        {availableUsers.length === 0 && !loading && (
                            <div className="text-center p-8 text-gray-500">No more potential users available.</div>
                        )}
                    </div>
                </div>

                {/* Active Matches Column (Drop Zone) */}
                {/* Active Matches Column */}
                <div className="flex flex-col h-full overflow-hidden rounded-xl border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark">
                    <div className="shrink-0 border-b border-stroke px-6 py-4 dark:border-dark-3 bg-white dark:bg-gray-dark rounded-t-xl space-y-3">
                        <div>
                            <h3 className="font-bold text-black dark:text-white">Active Manual Matches ({activeMatches.length})</h3>
                            <p className="text-sm text-gray-500">Current matches for this user</p>
                        </div>
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Search by name, city or ID..."
                                value={activeSearchQuery}
                                onChange={(e) => setActiveSearchQuery(e.target.value)}
                                className="w-full rounded-md border border-stroke bg-white px-4 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary dark:border-dark-3 dark:bg-dark-2 dark:focus:border-primary"
                            />
                            <svg className="absolute right-3 top-2.5 h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                    </div>
                    <div 
                        ref={activeScrollRef}
                        onScroll={handleActiveScroll}
                        className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar min-h-0"
                    >
                        {filteredActiveMatches.map(match => (
                            <div
                                key={match.manual_match_id}
                                className="flex items-center justify-between rounded-lg border border-stroke bg-white p-3 shadow-sm dark:border-dark-3 dark:bg-gray-dark"
                            >
                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                    <div className="h-12 w-12 rounded-full overflow-hidden border border-gray-200 shrink-0 relative">
                                        {match.primary_photo ? (
                                            <Image src={match.primary_photo} alt="User" fill className="object-cover" unoptimized />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center bg-gray-100 dark:bg-dark-3 text-lg">
                                                {match.full_name?.charAt(0)}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-bold text-black dark:text-white truncate">{match.full_name}</h4>
                                        <p className="text-xs text-gray-500 truncate">
                                            {match.city} • {(match as any).community || match.religion} • {match.profession}
                                        </p>
                                        <p className="text-xs text-info bg-info/10 px-1 rounded w-fit mt-1">Manual Match #{match.manual_match_id}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <Link
                                        href={`/admin/users/${match.matched_user_id}`}
                                        target="_blank"
                                        className="px-3 py-1.5 text-xs font-medium text-primary border border-primary rounded-md hover:bg-primary hover:text-white transition-colors"
                                    >
                                        View
                                    </Link>
                                    <button
                                        onClick={() => handleRemoveMatch(match)}
                                        disabled={processing}
                                        className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors disabled:opacity-50"
                                        title="Remove Match"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                    </button>
                                </div>
                            </div>
                        ))}
                        {activeMatches.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full text-gray-400">
                                <p>No active manual matches found.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Side-by-Side Comparison Modal */}
            {isCompareModalOpen && candidateToCompare && currentUser && (
                <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 text-black dark:text-white">
                        {/* Header */}
                        <div className="flex items-center justify-between border-b border-stroke dark:border-dark-3 px-6 py-4 bg-gray-50 dark:bg-dark-3">
                            <div>
                                <h3 className="text-lg font-black text-dark dark:text-white flex items-center gap-2">
                                    ⚖️ Comparison Matrix
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-dark-6">Comparing compatibility parameters for matching</p>
                            </div>
                            <button
                                onClick={() => {
                                    setIsCompareModalOpen(false);
                                    setCandidateToCompare(null);
                                }}
                                className="text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>

                        {/* Profiles Side-by-Side Summary Headers */}
                        <div className="grid grid-cols-2 gap-4 p-6 bg-gray-100/50 dark:bg-dark-3/30 border-b border-stroke dark:border-dark-3">
                            {/* Current User Header */}
                            <div className="flex items-center gap-4">
                                <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center font-black text-primary text-xl overflow-hidden relative border border-stroke dark:border-dark-3">
                                    {currentUser.photos && currentUser.photos.length > 0 && currentUser.photos[0].photo_url ? (
                                        <Image src={currentUser.photos[0].photo_url} alt="User" fill className="object-cover" unoptimized />
                                    ) : (
                                        currentUser.full_name?.charAt(0)
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-primary/10 text-primary px-2 py-0.5 rounded">SELF PROFILE</span>
                                    <h4 className="font-bold text-dark dark:text-white truncate">{currentUser.full_name}</h4>
                                    <p className="text-xs text-gray-500">ID: {currentUser.user_id}</p>
                                </div>
                            </div>

                            {/* Candidate Header */}
                            <div className="flex items-center gap-4 border-l border-stroke dark:border-dark-3 pl-4">
                                <div className="h-12 w-12 rounded-xl bg-green/10 flex items-center justify-center font-black text-green text-xl overflow-hidden relative border border-stroke dark:border-dark-3">
                                    {candidateToCompare.photos && candidateToCompare.photos.length > 0 && candidateToCompare.photos[0].photo_url ? (
                                        <Image src={candidateToCompare.photos[0].photo_url} alt="User" fill className="object-cover" unoptimized />
                                    ) : (
                                        candidateToCompare.full_name?.charAt(0)
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-green/10 text-green px-2 py-0.5 rounded">CANDIDATE</span>
                                    <h4 className="font-bold text-dark dark:text-white truncate">{candidateToCompare.full_name}</h4>
                                    <p className="text-xs text-gray-500">ID: {candidateToCompare.user_id}</p>
                                </div>
                            </div>
                        </div>

                        {/* Comparison Rows */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="border-b border-stroke dark:border-dark-3 text-dark-5 dark:text-dark-6 uppercase text-[10px] font-bold">
                                        <th className="py-2 w-1/3">Parameter</th>
                                        <th className="py-2 w-1/3">Self Profile ({currentUser.full_name})</th>
                                        <th className="py-2 w-1/3">Candidate Profile ({candidateToCompare.full_name})</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-stroke dark:divide-dark-3">
                                    {/* Age Comparison */}
                                    <CompareRow 
                                        label="Age" 
                                        val1={`${currentUser.profile?.age || currentUser.age || 'N/A'} yrs`}
                                        val2={`${candidateToCompare.profile?.age || candidateToCompare.age || 'N/A'} yrs`}
                                        pref1={`Prefers: ${currentUser.preferences?.min_age || 18} - ${currentUser.preferences?.max_age || 70} yrs`}
                                        pref2={`Prefers: ${candidateToCompare.preferences?.min_age || 18} - ${candidateToCompare.preferences?.max_age || 70} yrs`}
                                        matched1={!currentUser.preferences?.min_age || (((candidateToCompare.profile?.age || candidateToCompare.age) || 0) >= currentUser.preferences.min_age && ((candidateToCompare.profile?.age || candidateToCompare.age) || 0) <= (currentUser.preferences.max_age || 100))}
                                        matched2={!candidateToCompare.preferences?.min_age || (((currentUser.profile?.age || currentUser.age) || 0) >= candidateToCompare.preferences.min_age && ((currentUser.profile?.age || currentUser.age) || 0) <= (candidateToCompare.preferences.max_age || 100))}
                                    />
                                    {/* Gender Comparison */}
                                    <CompareRow 
                                        label="Gender" 
                                        val1={currentUser.gender || 'N/A'}
                                        val2={candidateToCompare.gender || 'N/A'}
                                        pref1={`Prefers: ${currentUser.preferences?.preferred_gender || 'Opposite'}`}
                                        pref2={`Prefers: ${candidateToCompare.preferences?.preferred_gender || 'Opposite'}`}
                                        matched1={currentUser.preferences?.preferred_gender?.toLowerCase() === candidateToCompare.gender?.toLowerCase() || currentUser.gender?.toLowerCase() !== candidateToCompare.gender?.toLowerCase()}
                                        matched2={candidateToCompare.preferences?.preferred_gender?.toLowerCase() === currentUser.gender?.toLowerCase() || candidateToCompare.gender?.toLowerCase() !== currentUser.gender?.toLowerCase()}
                                    />
                                    {/* Religion Comparison */}
                                    <CompareRow 
                                        label="Religion" 
                                        val1={currentUser.profile?.religion || 'N/A'}
                                        val2={candidateToCompare.profile?.religion || 'N/A'}
                                        pref1={`Prefers: ${currentUser.preferences?.preferred_religion || 'Any'}`}
                                        pref2={`Prefers: ${candidateToCompare.preferences?.preferred_religion || 'Any'}`}
                                        matched1={isMatch(currentUser.preferences?.preferred_religion, candidateToCompare.profile?.religion)}
                                        matched2={isMatch(candidateToCompare.preferences?.preferred_religion, currentUser.profile?.religion)}
                                    />
                                    {/* Caste Comparison */}
                                    <CompareRow 
                                        label="Caste / Gotra" 
                                        val1={`${currentUser.profile?.caste || 'N/A'} (gotra: ${currentUser.profile?.gotra || 'N/A'})`}
                                        val2={`${candidateToCompare.profile?.caste || 'N/A'} (gotra: ${candidateToCompare.profile?.gotra || 'N/A'})`}
                                        pref1={`Prefers Caste: ${currentUser.preferences?.preferred_caste || 'Any'}`}
                                        pref2={`Prefers Caste: ${candidateToCompare.preferences?.preferred_caste || 'Any'}`}
                                        matched1={isMatch(currentUser.preferences?.preferred_caste, candidateToCompare.profile?.caste)}
                                        matched2={isMatch(candidateToCompare.preferences?.preferred_caste, currentUser.profile?.caste)}
                                    />
                                    {/* Marital Status Comparison */}
                                    <CompareRow 
                                        label="Marital Status" 
                                        val1={currentUser.profile?.marital_status || 'N/A'}
                                        val2={candidateToCompare.profile?.marital_status || 'N/A'}
                                        pref1={`Prefers: ${currentUser.preferences?.preferred_marital_status || 'Any'}`}
                                        pref2={`Prefers: ${candidateToCompare.preferences?.preferred_marital_status || 'Any'}`}
                                        matched1={isMatch(currentUser.preferences?.preferred_marital_status, candidateToCompare.profile?.marital_status)}
                                        matched2={isMatch(candidateToCompare.preferences?.preferred_marital_status, currentUser.profile?.marital_status)}
                                    />
                                    {/* Mother Tongue Comparison */}
                                    <CompareRow 
                                        label="Mother Tongue" 
                                        val1={currentUser.profile?.mother_tongue || 'N/A'}
                                        val2={candidateToCompare.profile?.mother_tongue || 'N/A'}
                                        pref1={`Prefers: ${currentUser.preferences?.preferred_mother_tongue || 'Any'}`}
                                        pref2={`Prefers: ${candidateToCompare.preferences?.preferred_mother_tongue || 'Any'}`}
                                        matched1={isMatch(currentUser.preferences?.preferred_mother_tongue, candidateToCompare.profile?.mother_tongue)}
                                        matched2={isMatch(candidateToCompare.preferences?.preferred_mother_tongue, currentUser.profile?.mother_tongue)}
                                    />
                                    {/* City Comparison */}
                                    <CompareRow 
                                        label="City / Location" 
                                        val1={`${currentUser.profile?.city || 'N/A'}, ${currentUser.profile?.state || 'N/A'}`}
                                        val2={`${candidateToCompare.profile?.city || 'N/A'}, ${candidateToCompare.profile?.state || 'N/A'}`}
                                        pref1={`Prefers: ${currentUser.preferences?.preferred_cities || 'Any'}`}
                                        pref2={`Prefers: ${candidateToCompare.preferences?.preferred_cities || 'Any'}`}
                                        matched1={isMatch(currentUser.preferences?.preferred_cities, candidateToCompare.profile?.city)}
                                        matched2={isMatch(candidateToCompare.preferences?.preferred_cities, currentUser.profile?.city)}
                                    />
                                    {/* Profession Comparison */}
                                    <CompareRow 
                                        label="Profession" 
                                        val1={currentUser.profile?.profession || 'N/A'}
                                        val2={candidateToCompare.profile?.profession || 'N/A'}
                                        pref1={`Prefers: ${currentUser.preferences?.preferred_profession || 'Any'}`}
                                        pref2={`Prefers: ${candidateToCompare.preferences?.preferred_profession || 'Any'}`}
                                        matched1={isMatch(currentUser.preferences?.preferred_profession, candidateToCompare.profile?.profession)}
                                        matched2={isMatch(candidateToCompare.preferences?.preferred_profession, currentUser.profile?.profession)}
                                    />
                                </tbody>
                            </table>
                        </div>

                        {/* Footer Actions */}
                        <div className="border-t border-stroke dark:border-dark-3 px-6 py-4 bg-gray-50 dark:bg-dark-3 flex justify-between items-center">
                            <button
                                onClick={() => {
                                    setIsCompareModalOpen(false);
                                    setCandidateToCompare(null);
                                }}
                                className="rounded-lg border border-stroke px-4 py-2 font-medium text-dark dark:text-white hover:bg-gray-100 dark:border-dark-3 dark:hover:bg-dark-2"
                            >
                                Close Comparison
                            </button>
                            <button
                                onClick={() => {
                                    setIsCompareModalOpen(false);
                                    triggerAddMatchConfirmation(candidateToCompare.user_id);
                                }}
                                className="rounded-lg bg-primary px-5 py-2 font-bold text-white hover:bg-primary-dark transition shadow-md"
                            >
                                Stage Match (Add Match)
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Confirm Match with Admin Note Modal */}
            {isNoteModalOpen && targetUserIdForNote && (
                <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200 text-black dark:text-white">
                        <div className="flex items-center justify-between border-b border-stroke dark:border-dark-3 pb-3 mb-4">
                            <h3 className="text-lg font-black text-dark dark:text-white flex items-center gap-2">
                                📝 Stage Manual Match Pick
                            </h3>
                            <button
                                onClick={() => {
                                    setIsNoteModalOpen(false);
                                    setTargetUserIdForNote(null);
                                    setAdminNoteText('');
                                }}
                                className="text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>

                        <div className="space-y-4">
                            <p className="text-sm text-dark-5 dark:text-dark-6 leading-relaxed">
                                Kya aap sure hain ki aap in dono users ko manual match maker list me stage karna chahte hain? Inhe yeh match Friday ko release drop me milega.
                            </p>

                            <div>
                                <label className="block text-xs font-bold text-dark-5 dark:text-dark-6 uppercase mb-1.5">
                                    Admin Note / Remarks (Optional)
                                </label>
                                <textarea
                                    value={adminNoteText}
                                    onChange={(e) => setAdminNoteText(e.target.value)}
                                    placeholder="e.g., Dono Delhi-based Brahmin hain, gotra check match ho chuka hai, matches family preferences."
                                    rows={3}
                                    className="w-full rounded-lg border border-stroke bg-white px-3 py-2 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white placeholder:text-gray-400 placeholder:italic focus:ring-1 focus:ring-primary"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                onClick={() => {
                                    setIsNoteModalOpen(false);
                                    setTargetUserIdForNote(null);
                                    setAdminNoteText('');
                                }}
                                className="rounded-lg border border-stroke px-4 py-2 text-xs font-semibold text-dark dark:text-white hover:bg-gray-100 dark:border-dark-3 dark:hover:bg-dark-3"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmAddMatch}
                                className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-dark transition shadow-md hover:shadow-lg"
                            >
                                Confirm & Stage
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Toast open={toast.open} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, open: false })} />
        </>
    );
}

// Side-by-Side comparison row helper
function CompareRow({ 
    label, 
    val1, 
    val2, 
    pref1, 
    pref2, 
    matched1, 
    matched2 
}: { 
    label: string; 
    val1: string; 
    val2: string; 
    pref1: string; 
    pref2: string; 
    matched1: boolean; 
    matched2: boolean; 
}) {
    return (
        <tr className="border-b border-stroke/50 dark:border-dark-3/50 hover:bg-gray-50/50 dark:hover:bg-dark-3/10 transition-colors">
            <td className="py-3 font-bold text-dark dark:text-white align-top">{label}</td>
            <td className="py-3 pr-4 align-top">
                <div className="space-y-1">
                    <p className="font-semibold text-dark-5 dark:text-dark-6">{val1}</p>
                    <div className="flex items-center gap-1 text-[10px]">
                        <span className={`h-4 w-4 rounded-full flex items-center justify-center text-[8px] font-bold shrink-0 ${matched2 ? 'bg-green text-white' : 'bg-red-500 text-white'}`}>
                            {matched2 ? '✓' : '×'}
                        </span>
                        <span className="text-gray-500 dark:text-dark-6 italic">{pref1}</span>
                    </div>
                </div>
            </td>
            <td className="py-3 align-top">
                <div className="space-y-1">
                    <p className="font-semibold text-dark-5 dark:text-dark-6">{val2}</p>
                    <div className="flex items-center gap-1 text-[10px]">
                        <span className={`h-4 w-4 rounded-full flex items-center justify-center text-[8px] font-bold shrink-0 ${matched1 ? 'bg-green text-white' : 'bg-red-500 text-white'}`}>
                            {matched1 ? '✓' : '×'}
                        </span>
                        <span className="text-gray-500 dark:text-dark-6 italic">{pref2}</span>
                    </div>
                </div>
            </td>
        </tr>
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
            <p className="text-[10px] uppercase font-bold text-dark-5 dark:text-dark-6 mb-0.5 tracking-wider">{label}</p>
            <p className="text-xs font-semibold text-dark dark:text-white truncate" title={value}>{value}</p>
        </div>
    );
}

function CandidateCard({ user, onAdd, onCompare, matchPrefs, currentUser, processing }: { user: UserForMatch; onAdd: () => void; onCompare: () => void; matchPrefs: any; currentUser: any; processing: boolean }) {
    const [expanded, setExpanded] = useState(false);

    const weights = {
        religion: 30,
        community: 20,
        age: 20,
        marital: 15,
        profession: 15
    };

    // Advanced Compatibility Algorithm
    const calculateScore = (targetProfile: any, targetPrefs: any, sourceProfile: any) => {
        if (!targetPrefs) return 100;
        let score = 0;
        let totalWeight = 0;

        // 1. Religion (Exact or Includes)
        totalWeight += weights.religion;
        if (isMatch(targetPrefs.preferred_religion, sourceProfile?.religion)) {
            score += weights.religion;
        }

        // 2. Age Range
        totalWeight += weights.age;
        const age = sourceProfile?.age || sourceProfile?.profile?.age;
        if (!targetPrefs.min_age || (age >= targetPrefs.min_age && age <= (targetPrefs.max_age || 100))) {
            score += weights.age;
        }

        // 3. Marital Status
        totalWeight += weights.marital;
        if (isMatch(targetPrefs.preferred_marital_status, sourceProfile?.marital_status)) {
            score += weights.marital;
        }

        // 4. Profession
        totalWeight += weights.profession;
        if (isMatch(targetPrefs.preferred_profession, sourceProfile?.profession)) {
            score += weights.profession;
        }

        // 5. Community
        totalWeight += weights.community;
        if (isMatch(targetPrefs.preferred_community, sourceProfile?.community)) {
            score += weights.community;
        }

        return Math.round((score / totalWeight) * 100);
    };

    // Calculate Mutual Match Score (Average of both ways)
    const scoreAtoB = calculateScore(user.profile, matchPrefs, user.profile);
    const scoreBtoA = calculateScore(currentUser?.profile, user.preferences, currentUser?.profile);
    const mutualScore = Math.round((scoreAtoB + scoreBtoA) / 2);

    const matchBreakdown = `Score Breakdown:\n- Religion: ${weights.religion}%\n- Community: ${weights.community}%\n- Age: ${weights.age}%\n- Marital: ${weights.marital}%\n- Profession: ${weights.profession}%`;

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-green bg-green/10 border-green/20';
        if (score >= 50) return 'text-orange-500 bg-orange-500/10 border-orange-500/20';
        return 'text-red-500 bg-red-500/10 border-red-500/20';
    };

    const age = user.profile?.age || user.age || user.profile?.profile?.age;
    const isAgeMatch = !matchPrefs?.min_age || (age && age >= matchPrefs.min_age && age <= (matchPrefs.max_age || 100));
    const isReligionMatch = isMatch(matchPrefs?.preferred_religion, user.profile?.religion);
    const isCasteMatch = isMatch(matchPrefs?.preferred_caste, user.profile?.caste);
    const isMaritalMatch = isMatch(matchPrefs?.preferred_marital_status, user.profile?.marital_status);
    const isCityMatch = isMatch(matchPrefs?.preferred_cities, user.profile?.city) || isMatch(matchPrefs?.preferred_cities, user.city);

    return (
        <div className="rounded-xl border border-stroke bg-white shadow-sm hover:shadow-md transition-all dark:border-dark-3 dark:bg-dark-2 overflow-hidden text-black dark:text-white">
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
                            {age || 'N/A'} yrs • {user.profile?.height_cm || 'N/A'} cm
                        </span>
                        {user.profile?.community && (
                            <span className="text-[11px] font-bold text-green bg-green/10 px-2 py-0.5 rounded">
                                {user.profile.community}
                            </span>
                        )}
                        <span className="text-[11px] font-bold text-primary">
                            {user.profile?.city || 'N/A'}
                        </span>
                    </div>
                    <p className="text-[11px] text-dark-6 mt-1 font-medium truncate italic opacity-80">
                        {user.profile?.profession || 'No Profession'} • {user.profile?.highest_education || 'No Education'}
                    </p>
                    
                    {/* Quick compatibility matrix */}
                    <div className="flex flex-wrap gap-1 mt-2">
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 ${isAgeMatch ? 'bg-green/10 text-green dark:bg-green/20' : 'bg-red-500/10 text-red-500'}`} title={`Age Preference: ${isAgeMatch ? 'Matched' : 'Mismatched'}`}>
                            🎂 Age {isAgeMatch ? '✓' : '×'}
                        </span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 ${isReligionMatch ? 'bg-green/10 text-green dark:bg-green/20' : 'bg-red-500/10 text-red-500'}`} title={`Religion: ${isReligionMatch ? 'Matched' : 'Mismatched'}`}>
                            🕌 Religion {isReligionMatch ? '✓' : '×'}
                        </span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 ${isCasteMatch ? 'bg-green/10 text-green dark:bg-green/20' : 'bg-red-500/10 text-red-500'}`} title={`Caste: ${isCasteMatch ? 'Matched' : 'Mismatched'}`}>
                            🎨 Caste {isCasteMatch ? '✓' : '×'}
                        </span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 ${isMaritalMatch ? 'bg-green/10 text-green dark:bg-green/20' : 'bg-red-500/10 text-red-500'}`} title={`Marital Status: ${isMaritalMatch ? 'Matched' : 'Mismatched'}`}>
                            💍 Marital {isMaritalMatch ? '✓' : '×'}
                        </span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 ${isCityMatch ? 'bg-green/10 text-green dark:bg-green/20' : 'bg-red-500/10 text-red-500'}`} title={`City: ${isCityMatch ? 'Matched' : 'Mismatched'}`}>
                            📍 City {isCityMatch ? '✓' : '×'}
                        </span>
                    </div>
                </div>
                <div className="flex flex-col gap-2 shrink-0">
                    <button
                        onClick={onAdd}
                        disabled={processing}
                        className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-white hover:bg-primary-dark transition shadow-lg shadow-primary/20 hover:shadow-primary/40 active:scale-95 disabled:opacity-50"
                    >
                        {processing ? '...' : 'ADD MATCH'}
                    </button>
                    <div className="flex gap-1">
                        <button
                            onClick={onCompare}
                            className="flex-1 text-center rounded-lg border border-primary px-2 py-1.5 text-[10px] font-black text-primary hover:bg-primary/5 transition-all"
                        >
                            COMPARE
                        </button>
                        <Link
                            href={`/admin/users/${user.user_id}`}
                            target="_blank"
                            className="text-center rounded-lg border border-stroke px-2 py-1.5 text-[10px] font-black text-dark-5 hover:bg-gray-50 dark:border-dark-3 dark:text-dark-6 transition-all"
                        >
                            PROFILE
                        </Link>
                        <button
                            onClick={() => setExpanded(!expanded)}
                            className={`p-1.5 rounded-lg border transition-all ${expanded ? 'bg-primary border-primary text-white' : 'border-stroke hover:bg-gray-50 dark:border-dark-3 text-dark-5'}`}
                        >
                            <svg className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" /></svg>
                        </button>
                    </div>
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
