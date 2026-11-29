'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { settingsService, SystemSetting } from '@/services/api';
import { useToast } from '@/hooks/useToast';

export default function MatchingSettingsPage() {
    const [settings, setSettings] = useState<SystemSetting[]>([]);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState<string | null>(null);
    const { showSuccess, showError } = useToast();

    // Matching specific state
    const [lifestyleWeight, setLifestyleWeight] = useState(0.5);
    const [personalityWeight, setPersonalityWeight] = useState(0.3);
    const [kundliWeight, setKundliWeight] = useState(1.0);
    const [maxRejectionDays, setMaxRejectionDays] = useState(21);
    const [fridayVisibilityTime, setFridayVisibilityTime] = useState("16:00");
    const [manualDelayMins, setManualDelayMins] = useState(5);
    const [defaultMaxMatches, setDefaultMaxMatches] = useState(6);
    const [minCombinedScore, setMinCombinedScore] = useState(45);
    const [platformLaunchDate, setPlatformLaunchDate] = useState('2026-04-24');
    const [generationTime, setGenerationTime] = useState("05:00");

    // Filter toggles
    const [religionHard, setReligionHard] = useState(true);
    const [communityHard, setCommunityHard] = useState(true);
    const [maritalStatusHard, setMaritalStatusHard] = useState(true);
    const [genderHard, setGenderHard] = useState(true);
    const [ageHard, setAgeHard] = useState(false);
    const [cityHard, setCityHard] = useState(false);
    const [educationHard, setEducationHard] = useState(false);
    const [professionHard, setProfessionHard] = useState(false);
    const [dietHard, setDietHard] = useState(false);
    const [habitsHard, setHabitsHard] = useState(false);
    const [heightHard, setHeightHard] = useState(false);



    const fetchSettings = async () => {
        try {
            setLoading(true);
            const response = await settingsService.getAllSettings();
            if (response.success && response.data) {
                const data = response.data;
                setSettings(data);
                
                const getVal = (key: string, def: any) => {
                    const row = data.find(s => s.setting_key === key);
                    return row ? row.setting_value : def;
                };

                setLifestyleWeight(parseFloat(getVal('ai_match_lifestyle_weight', '0.5')));
                setPersonalityWeight(parseFloat(getVal('ai_match_personality_weight', '0.3')));
                setKundliWeight(parseFloat(getVal('ai_match_kundli_weight', '1.0')));
                setMaxRejectionDays(parseInt(getVal('ai_match_max_rejection_days', '21')));
                setFridayVisibilityTime(getVal('ai_match_visibility_friday_hour', '16:00').toString());
                setManualDelayMins(parseInt(getVal('ai_match_manual_visibility_delay_mins', '5')));
                setDefaultMaxMatches(parseInt(getVal('ai_match_default_max_matches', '6')));
                setMinCombinedScore(parseInt(getVal('ai_match_min_combined_score', '45')));
                setPlatformLaunchDate(getVal('ai_match_platform_launch_date', '2026-04-24'));
                setGenerationTime(getVal('ai_match_generation_hour', '05:00').toString());

                // Filters
                setReligionHard(getVal('ai_match_hard_filter_religion', '1') !== '0');
                setCommunityHard(getVal('ai_match_hard_filter_community', '1') !== '0');
                setMaritalStatusHard(getVal('ai_match_hard_filter_marital_status', '1') !== '0');
                setGenderHard(getVal('ai_match_hard_filter_gender', '1') !== '0');
                setAgeHard(getVal('ai_match_hard_filter_age', '0') === '1');
                setCityHard(getVal('ai_match_hard_filter_city', '0') === '1');
                setEducationHard(getVal('ai_match_hard_filter_education', '0') === '1');
                setProfessionHard(getVal('ai_match_hard_filter_profession', '0') === '1');
                setDietHard(getVal('ai_match_hard_filter_diet', '0') === '1');
                setHabitsHard(getVal('ai_match_hard_filter_habits', '0') === '1');
                setHeightHard(getVal('ai_match_hard_filter_height', '0') === '1');
            }
        } catch (error: any) {
            showError(error);
        } finally {
            setLoading(false);
        }
    };



    useEffect(() => {
        fetchSettings();
    }, []);

    const handleUpdate = async (key: string, value: string) => {
        try {
            setUpdating(key);
            const response = await settingsService.updateSetting(key, value);
            if (response.success) {
                showSuccess(`${key.replace(/ai_match_hard_filter_/g, '').replace(/_/g, ' ')} updated`);
            }
        } catch (error: any) {
            showError(error);
        } finally {
            setUpdating(null);
        }
    };

    const handleSaveWeights = async () => {
        setUpdating('weights');
        await handleUpdate('ai_match_lifestyle_weight', lifestyleWeight.toString());
        await handleUpdate('ai_match_personality_weight', personalityWeight.toString());
        await handleUpdate('ai_match_kundli_weight', kundliWeight.toString());
        setUpdating(null);
    };

    const FilterToggle = ({ label, value, onChange, id }: any) => (
        <div className="flex items-center justify-between p-4 rounded-xl bg-gray-2 dark:bg-dark-2">
            <div>
                <span className="text-sm font-bold text-dark dark:text-white block">{label}</span>
                <span className="text-[10px] text-dark-5">{value ? "Strict exclusion (Hard)" : "Score contribution (Soft)"}</span>
            </div>
            <label className="relative inline-flex cursor-pointer items-center">
                <input
                    type="checkbox"
                    className="sr-only"
                    checked={value}
                    onChange={(e) => onChange(e.target.checked)}
                />
                <div className={`h-6 w-11 rounded-full transition-colors ${value ? 'bg-primary' : 'bg-gray-4'}`}>
                    <div className={`mt-1 ml-1 h-4 w-4 rounded-full bg-white transition-transform ${value ? 'translate-x-5' : 'translate-x-0'}`} />
                </div>
            </label>
        </div>
    );

    return (
        <>
            <Breadcrumb pageName="🤖 AI Algorithm Settings" />

            <div className="mb-6">
                <h2 className="text-xl font-bold text-dark dark:text-white">Matching Logic Configuration</h2>
                <p className="text-dark-5 mt-1">Fine-tune how AI matches are generated and when they become visible to users.</p>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                </div>
            ) : (
                <div className="space-y-8">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                        {/* Weights Section */}
                        <div className="rounded-2xl bg-white p-7 shadow-1 dark:bg-gray-dark dark:shadow-card border border-stroke dark:border-strokedark">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-primary/10 text-primary">⚖️</div>
                                <h3 className="text-lg font-black text-dark dark:text-white uppercase tracking-tight">Scoring Weights</h3>
                            </div>
                            
                            <div className="space-y-6">
                                <div>
                                    <div className="flex justify-between mb-2">
                                        <label className="text-sm font-bold text-dark dark:text-white">Lifestyle & Preferences (50% default)</label>
                                        <span className="text-sm font-black text-primary">{(lifestyleWeight * 100).toFixed(0)} points</span>
                                    </div>
                                    <input 
                                        type="range" min="0" max="1" step="0.05" 
                                        value={lifestyleWeight} 
                                        onChange={(e) => setLifestyleWeight(parseFloat(e.target.value))}
                                        className="w-full h-2 bg-gray-2 rounded-lg appearance-none cursor-pointer accent-primary"
                                    />
                                </div>

                                <div>
                                    <div className="flex justify-between mb-2">
                                        <label className="text-sm font-bold text-dark dark:text-white">Personality MCQ (30% default)</label>
                                        <span className="text-sm font-black text-primary">{(personalityWeight * 100).toFixed(0)} points</span>
                                    </div>
                                    <input 
                                        type="range" min="0" max="1" step="0.05" 
                                        value={personalityWeight} 
                                        onChange={(e) => setPersonalityWeight(parseFloat(e.target.value))}
                                        className="w-full h-2 bg-gray-2 rounded-lg appearance-none cursor-pointer accent-primary"
                                    />
                                </div>

                                <div>
                                    <div className="flex justify-between mb-2">
                                        <label className="text-sm font-bold text-dark dark:text-white">Kundli Astrology (20% default)</label>
                                        <span className="text-sm font-black text-primary">{(kundliWeight * 20).toFixed(0)} points</span>
                                    </div>
                                    <input 
                                        type="range" min="0" max="2" step="0.1" 
                                        value={kundliWeight} 
                                        onChange={(e) => setKundliWeight(parseFloat(e.target.value))}
                                        className="w-full h-2 bg-gray-2 rounded-lg appearance-none cursor-pointer accent-primary"
                                    />
                                </div>

                                <div className="pt-4 border-t border-stroke dark:border-strokedark flex justify-between items-center">
                                    <div className="text-sm">
                                        <span className="text-dark-5">Total Potential Score: </span>
                                        <span className={`font-black ${(Math.round(lifestyleWeight*100 + personalityWeight*100 + kundliWeight*20)) === 100 ? 'text-green' : 'text-orange-500'}`}>
                                            {Math.round(lifestyleWeight*100 + personalityWeight*100 + kundliWeight*20)}
                                        </span>
                                    </div>
                                    <button 
                                        onClick={handleSaveWeights}
                                        className="bg-primary text-white px-6 py-2 rounded-xl text-sm font-bold hover:shadow-lg transition-all"
                                    >Save Weights</button>
                                </div>
                            </div>
                        </div>

                        {/* Logistics Section */}
                        <div className="rounded-2xl bg-white p-7 shadow-1 dark:bg-gray-dark dark:shadow-card border border-stroke dark:border-strokedark">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-primary/10 text-primary">⏱️</div>
                                <h3 className="text-lg font-black text-dark dark:text-white uppercase tracking-tight">Logistics & Timing</h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-bold text-dark dark:text-white mb-2">Match Repeat Prevention (Days)</label>
                                    <div className="flex gap-2">
                                        <input type="number" value={maxRejectionDays} onChange={(e) => setMaxRejectionDays(parseInt(e.target.value))} className="w-full rounded-xl border border-stroke bg-gray-2 px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white" />
                                        <button onClick={() => handleUpdate('ai_match_max_rejection_days', maxRejectionDays.toString())} className="bg-primary text-white p-2 rounded-xl">💾</button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-dark dark:text-white mb-2">Default Max Matches</label>
                                    <div className="flex gap-2">
                                        <input type="number" value={defaultMaxMatches} onChange={(e) => setDefaultMaxMatches(parseInt(e.target.value))} className="w-full rounded-xl border border-stroke bg-gray-2 px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white" />
                                        <button onClick={() => handleUpdate('ai_match_default_max_matches', defaultMaxMatches.toString())} className="bg-primary text-white p-2 rounded-xl">💾</button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-dark dark:text-white mb-2">Minimum Combined Score</label>
                                    <div className="flex gap-2">
                                        <input type="number" min="0" max="100" value={minCombinedScore} onChange={(e) => setMinCombinedScore(parseInt(e.target.value))} className="w-full rounded-xl border border-stroke bg-gray-2 px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white" />
                                        <button onClick={() => handleUpdate('ai_match_min_combined_score', minCombinedScore.toString())} className="bg-primary text-white p-2 rounded-xl">Save</button>
                                    </div>
                                    <p className="mt-1 text-[10px] text-dark-5">Matches below this score are not saved.</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-dark dark:text-white mb-2">Friday Visibility Time</label>
                                    <div className="flex gap-2">
                                        <input 
                                            type="time" 
                                            value={fridayVisibilityTime} 
                                            onChange={(e) => setFridayVisibilityTime(e.target.value)} 
                                            className="w-full rounded-xl border border-stroke bg-gray-2 px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white" 
                                        />
                                        <button onClick={() => handleUpdate('ai_match_visibility_friday_hour', fridayVisibilityTime)} className="bg-primary text-white p-2 rounded-xl">💾</button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-dark dark:text-white mb-2">Manual Delay (Mins)</label>
                                    <div className="flex gap-2">
                                        <input type="number" value={manualDelayMins} onChange={(e) => setManualDelayMins(parseInt(e.target.value))} className="w-full rounded-xl border border-stroke bg-gray-2 px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white" />
                                        <button onClick={() => handleUpdate('ai_match_manual_visibility_delay_mins', manualDelayMins.toString())} className="bg-primary text-white p-2 rounded-xl">💾</button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-dark dark:text-white mb-2">Platform Launch Date</label>
                                    <div className="flex gap-2">
                                        <input type="date" value={platformLaunchDate} onChange={(e) => setPlatformLaunchDate(e.target.value)} className="w-full rounded-xl border border-stroke bg-gray-2 px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white" />
                                        <button onClick={() => handleUpdate('ai_match_platform_launch_date', platformLaunchDate)} className="bg-primary text-white p-2 rounded-xl">💾</button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-dark dark:text-white mb-2">AI Generation (Boost) Time</label>
                                    <div className="flex gap-2">
                                        <input 
                                            type="time" 
                                            value={generationTime} 
                                            onChange={(e) => setGenerationTime(e.target.value)} 
                                            className="w-full rounded-xl border border-stroke bg-gray-2 px-4 py-2 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white" 
                                        />
                                        <button onClick={() => handleUpdate('ai_match_generation_hour', generationTime)} className="bg-primary text-white p-2 rounded-xl">💾</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Filters Section */}
                    <div className="rounded-2xl bg-white p-7 shadow-1 dark:bg-gray-dark dark:shadow-card border border-stroke dark:border-strokedark">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-primary/10 text-primary">🔌</div>
                            <h3 className="text-lg font-black text-dark dark:text-white uppercase tracking-tight">Hard vs Soft Filters</h3>
                        </div>

                        <div className="space-y-8">
                            {/* Group 1: Basic Essentials */}
                            <div>
                                <h4 className="text-sm font-black text-dark dark:text-white mb-4 flex items-center gap-2">
                                    <span className="h-1.5 w-1.5 rounded-full bg-primary"></span> Basic Essentials
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                                    <FilterToggle label="Gender" value={genderHard} onChange={(v: boolean) => {setGenderHard(v); handleUpdate('ai_match_hard_filter_gender', v ? '1' : '0');}} />
                                    <FilterToggle label="Religion" value={religionHard} onChange={(v: boolean) => {setReligionHard(v); handleUpdate('ai_match_hard_filter_religion', v ? '1' : '0');}} />
                                    <FilterToggle label="Community" value={communityHard} onChange={(v: boolean) => {setCommunityHard(v); handleUpdate('ai_match_hard_filter_community', v ? '1' : '0');}} />
                                    <FilterToggle label="Marital Status" value={maritalStatusHard} onChange={(v: boolean) => {setMaritalStatusHard(v); handleUpdate('ai_match_hard_filter_marital_status', v ? '1' : '0');}} />
                                    <FilterToggle label="Age Range" value={ageHard} onChange={(v: boolean) => {setAgeHard(v); handleUpdate('ai_match_hard_filter_age', v ? '1' : '0');}} />
                                </div>
                            </div>

                            {/* Group 2: Career & Location */}
                            <div>
                                <h4 className="text-sm font-black text-dark dark:text-white mb-4 flex items-center gap-2">
                                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span> Career & Location
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <FilterToggle label="City / Location" value={cityHard} onChange={(v: boolean) => {setCityHard(v); handleUpdate('ai_match_hard_filter_city', v ? '1' : '0');}} />
                                    <FilterToggle label="Education" value={educationHard} onChange={(v: boolean) => {setEducationHard(v); handleUpdate('ai_match_hard_filter_education', v ? '1' : '0');}} />
                                    <FilterToggle label="Profession" value={professionHard} onChange={(v: boolean) => {setProfessionHard(v); handleUpdate('ai_match_hard_filter_profession', v ? '1' : '0');}} />
                                </div>
                            </div>

                            {/* Group 3: Physical & Wellness */}
                            <div>
                                <h4 className="text-sm font-black text-dark dark:text-white mb-4 flex items-center gap-2">
                                    <span className="h-1.5 w-1.5 rounded-full bg-green"></span> Physical & Wellness
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <FilterToggle label="Height Preference" value={heightHard} onChange={(v: boolean) => {setHeightHard(v); handleUpdate('ai_match_hard_filter_height', v ? '1' : '0');}} />
                                    <FilterToggle label="Diet Preferences" value={dietHard} onChange={(v: boolean) => {setDietHard(v); handleUpdate('ai_match_hard_filter_diet', v ? '1' : '0');}} />
                                    <FilterToggle label="Habits (Smoking/Drinking)" value={habitsHard} onChange={(v: boolean) => {setHabitsHard(v); handleUpdate('ai_match_hard_filter_habits', v ? '1' : '0');}} />
                                </div>
                            </div>
                        </div>

                        <div className="mt-8 p-4 bg-orange-500/5 rounded-2xl border border-orange-500/10">
                            <h4 className="text-xs font-black text-orange-500 uppercase mb-2">⚠️ Warning: Hard Filters</h4>
                            <p className="text-xs text-orange-500/80 leading-relaxed">
                                Enabling too many <b>Hard Filters</b> will drastically reduce the number of matches found for each user. Only use Hard filters for absolute deal-breakers.
                            </p>
                        </div>
                    </div>


                </div>
            )}
        </>
    );
}
