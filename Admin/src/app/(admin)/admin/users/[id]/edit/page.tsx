'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import { userService, User, UserProfile, UserPreferences, UserKundli } from '@/services/api/user.service';
import { Toast } from '@/components/ui/Toast';
import { useToast } from '@/hooks/useToast';
import { EDUCATION_OPTIONS } from '@/constants/education-options';
import { OCCUPATION_OPTIONS } from '@/constants/occupation-options';
import { INCOME_PREFERENCE_OPTIONS } from '@/constants/income-options';
import { COMMUNITY_OPTIONS } from '@/constants/community-options';
import { CASTE_OPTIONS } from '@/constants/caste-options';
import SelectMulti from '@/components/FormElements/SelectMulti';

type EditTabType = 'basic' | 'physical' | 'location' | 'family' | 'education' | 'lifestyle' | 'kundli' | 'preferences';

const inputClass =
  'w-full rounded-lg border border-stroke bg-white px-4 py-3 text-sm font-medium text-dark outline-none transition focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white dark:focus:border-primary';
const selectClass =
  'w-full rounded-lg border border-stroke bg-white px-4 py-3 text-sm font-medium text-dark outline-none transition focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white dark:focus:border-primary';
const labelClass = 'mb-1.5 block text-sm font-medium text-dark-4 dark:text-dark-6';

const formatDateOnly = (value: unknown): string => {
  if (!value) return '';
  const str = String(value).trim();

  // If already in YYYY-MM-DD format, return as-is
  const datePrefix = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (datePrefix) return datePrefix[1];

  // Handle DD-MM-YYYY format (common in India)
  const ddmmyyyyMatch = str.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (ddmmyyyyMatch) {
    const [, day, month, year] = ddmmyyyyMatch;
    return `${year}-${month}-${day}`;
  }

  // For other date formats, use timezone-safe parsing
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return '';

  // Use UTC methods to avoid timezone offset issues
  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Separate function for displaying dates in form inputs without re-processing
const formatDateForDisplay = (value: unknown): string => {
  if (!value) return '';
  const str = String(value).trim();

  // If already in YYYY-MM-DD format, return as-is for date input
  const datePrefix = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (datePrefix) {
    return datePrefix[1];
  }

  // Try to parse and format safely
  try {
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return '';

    // Use local timezone methods to get the correct date for India timezone
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  } catch {
    return '';
  }
};

// --- Astrological Constants ---
const RASHIS = {
  'MESH': 'Mesh (Aries)',
  'VRISHABH': 'Vrishabh (Taurus)',
  'MITHUN': 'Mithun (Gemini)',
  'KARK': 'Kark (Cancer)',
  'SINGH': 'Singh (Leo)',
  'KANYA': 'Kanya (Virgo)',
  'TULA': 'Tula (Libra)',
  'VRISHCHIK': 'Vrishchik (Scorpio)',
  'DHANU': 'Dhanu (Sagittarius)',
  'MAKAR': 'Makar (Capricorn)',
  'KUMBH': 'Kumbh (Aquarius)',
  'MEEN': 'Meen (Pisces)',
};

const NAKSHATRAS = {
  'ASHWINI': 'Ashwini',
  'BHARANI': 'Bharani',
  'KRITTIKA': 'Krittika',
  'ROHINI': 'Rohini',
  'MRIGASHIRA': 'Mrigashira',
  'ARDRA': 'Ardra',
  'PUNARVASU': 'Punarvasu',
  'PUSHYA': 'Pushya',
  'ASHLESHA': 'Ashlesha',
  'MAGHA': 'Magha',
  'PURVA_PHALGUNI': 'Purva Phalguni',
  'UTTARA_PHALGUNI': 'Uttara Phalguni',
  'HASTA': 'Hasta',
  'CHITRA': 'Chitra',
  'SWATI': 'Swati',
  'VISHAKHA': 'Vishakha',
  'ANURADHA': 'Anuradha',
  'JYESHTHA': 'Jyeshtha',
  'MOOLA': 'Moola',
  'PURVA_ASHADHA': 'Purva Ashadha',
  'UTTARA_ASHADHA': 'Uttara Ashadha',
  'SHRAVANA': 'Shravana',
  'DHANISHTA': 'Dhanishta',
  'SHATABHISHA': 'Shatabhisha',
  'PURVA_BHADRAPADA': 'Purva Bhadrapada',
  'UTTARA_BHADRAPADA': 'Uttara Bhadrapada',
  'REVATI': 'Revati',
};

const CASTES = CASTE_OPTIONS.map(c => c.label); // Legacy support if needed, but we'll use CASTE_OPTIONS directly

const GANAS = {
  'DEV': 'Dev (Deva)',
  'MANUSHYA': 'Manushya (Human)',
  'RAKSHASA': 'Rakshasa (Demon)',
};

export default function EditUserPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const userId = params?.id ? parseInt(params.id as string) : null;
  const fromTab = searchParams.get('tab');

  const { toast, showSuccess, showError, hideToast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<Partial<UserProfile>>({});
  const [preferencesData, setPreferencesData] = useState<Partial<UserPreferences>>({});
  const [kundliData, setKundliData] = useState<Partial<UserKundli>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<EditTabType>((fromTab as EditTabType) || 'basic');
  
  // Manual entry states for 'OTHER' selections
  const [manualFields, setManualFields] = useState({
    community: '',
    caste: '',
    preferred_community: '',
    preferred_caste: '',
  });

  const fetchUser = useCallback(async () => {
    if (!userId) return;
    try {
      setLoading(true);
      setError(null);
      const response = await userService.getUserDetails(userId);
      if (response.success && response.data) {
        setUser(response.data);
        if (response.data.profile) {
          setFormData(response.data.profile);
        }
        if (response.data.preferences) {
          const preferences = { ...response.data.preferences };
          // Convert database 0/1 to boolean for strict/match preferences
          if ('require_kundli_match' in preferences) {
            const rkm = preferences.require_kundli_match;
            preferences.require_kundli_match = rkm === true || String(rkm) === '1' || String(rkm).toLowerCase() === 'true';
          }
          if ('religion_strict' in preferences) {
            const rs = preferences.religion_strict;
            preferences.religion_strict = rs === true || String(rs) === '1' || String(rs).toLowerCase() === 'true';
          }
          if ('marital_status_strict' in preferences) {
            const mss = preferences.marital_status_strict;
            preferences.marital_status_strict = mss === true || String(mss) === '1' || String(mss).toLowerCase() === 'true';
          }
          if ('age_strict' in preferences) {
            const as = preferences.age_strict;
            preferences.age_strict = as === true || String(as) === '1' || String(as).toLowerCase() === 'true';
          }
          setPreferencesData(preferences);
        }
        if (response.data.kundli) {
          const kundli = { ...response.data.kundli };
          // Keep is_manglik as string
          if ('is_manglik' in kundli) {
            kundli.is_manglik = String(kundli.is_manglik || '');
          }
          setKundliData(kundli);
        }

        // Initialize manual fields for 'OTHER' values
        const profileData = response.data.profile;
        const prefsData = response.data.preferences;
        
        const profile: UserProfile = (profileData || {}) as UserProfile;
        const prefs: UserPreferences = (prefsData || {}) as UserPreferences;
        
        const getOtherValue = (val: string | null | undefined, options: any[]) => {
          if (!val) return '';
          const parts = val.split(',').map(s => s.trim());
          const otherParts = parts.filter(p => !options.some(opt => opt.value === p.toUpperCase()));
          return otherParts.join(', ');
        };

        const hasOtherValue = (val: string | null | undefined, options: any[]) => {
          if (!val) return false;
          const parts = val.split(',').map(s => s.trim());
          return parts.some(p => !options.some(opt => opt.value === p.toUpperCase()));
        };

        const formatMultiValue = (val: string | null | undefined, options: any[]) => {
          if (!val) return '';
          const parts = val.split(',').map(s => s.trim());
          const formatted = parts.map(p => {
            const opt = options.find(o => o.value === p.toUpperCase());
            return opt ? opt.value : 'OTHER';
          });
          return Array.from(new Set(formatted)).join(', ');
        };

        setManualFields({
          community: getOtherValue(profile.community, COMMUNITY_OPTIONS),
          caste: hasOtherValue(profile.caste, CASTE_OPTIONS) ? profile.caste || '' : '',
          preferred_community: getOtherValue(prefs.preferred_community, COMMUNITY_OPTIONS),
          preferred_caste: hasOtherValue(prefs.preferred_caste, CASTE_OPTIONS) ? prefs.preferred_caste || '' : '',
        });

        // For multi-select fields (community), we reformat the string to include 'OTHER' if needed
        if (profile.community) {
          setFormData(p => ({ ...p, community: formatMultiValue(profile.community, COMMUNITY_OPTIONS) }));
        }
        if (prefs.preferred_community) {
          setPreferencesData(p => ({ ...p, preferred_community: formatMultiValue(prefs.preferred_community, COMMUNITY_OPTIONS) }));
        }

        // For single-select fields (caste), we still use the 'OTHER' logic
        if (hasOtherValue(profile.caste, CASTE_OPTIONS)) setFormData(p => ({ ...p, caste: 'OTHER' }));
        if (hasOtherValue(prefs.preferred_caste, CASTE_OPTIONS)) setPreferencesData(p => ({ ...p, preferred_caste: 'OTHER' }));

      } else {
        setError(response.message || 'User not found');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePreferencesChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setPreferencesData((prev) => ({ ...prev, [name]: checked }));
      return;
    }
    setPreferencesData((prev) => ({ ...prev, [name]: value }));
  };
  
  const handleKundliChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setKundliData((prev) => ({ ...prev, [name]: checked }));
      return;
    }
    setKundliData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;

    setSaving(true);
    try {
      const dataToSave = { ...formData };
      const preferencesToSave = { ...preferencesData };
      const kundliToSave = { ...kundliData };

      const cleanValue = (val: any) => {
        if (val === null || val === undefined) return null;
        if (typeof val === 'string' && val.trim() === '') return null;
        return val;
      };

      Object.keys(dataToSave).forEach((key) => {
        // @ts-ignore
        dataToSave[key] = cleanValue(dataToSave[key]);
      });
      Object.keys(preferencesToSave).forEach((key) => {
        // @ts-ignore
        preferencesToSave[key] = cleanValue(preferencesToSave[key]);
      });
      Object.keys(kundliToSave).forEach((key) => {
        // @ts-ignore
        kundliToSave[key] = cleanValue(kundliToSave[key]);
      });

      // ENUM mapping fixes
      if (
        dataToSave.family_values &&
        typeof dataToSave.family_values === 'string' &&
        dataToSave.family_values.toLowerCase() === 'orthodox'
      ) {
        dataToSave.family_values = 'traditional';
      }
      if (dataToSave.diet && typeof dataToSave.diet === 'string') {
        const d = dataToSave.diet.toLowerCase();
        if (d === 'veg') dataToSave.diet = 'vegetarian';
        if (d === 'non_veg' || d === 'non-vegetarian') dataToSave.diet = 'non_vegetarian';
      }
      if (dataToSave.smoking && typeof dataToSave.smoking === 'string') {
        const s = dataToSave.smoking.toLowerCase();
        if (s === 'no') dataToSave.smoking = 'never';
        if (s === 'yes') dataToSave.smoking = 'regularly';
      }
      if (dataToSave.drinking && typeof dataToSave.drinking === 'string') {
        const dr = dataToSave.drinking.toLowerCase();
        if (dr === 'no') dataToSave.drinking = 'never';
        if (dr === 'yes') dataToSave.drinking = 'regularly';
      }
      // Handle date_of_birth with timezone safety
      if (dataToSave.date_of_birth) {
        const originalDate = dataToSave.date_of_birth;
        const formattedDate = formatDateOnly(dataToSave.date_of_birth);
        console.log('Date processing:', { original: originalDate, formatted: formattedDate });
        dataToSave.date_of_birth = formattedDate;
      } else {
        (dataToSave as any).date_of_birth = null;
      }

      // Handle birth_date for kundli
      if (kundliToSave.birth_date) {
        kundliToSave.birth_date = formatDateOnly(kundliToSave.birth_date);
      }

      // Map manual fields back to payload if 'OTHER' is selected
      if (dataToSave.community?.includes('OTHER')) {
        const comms = dataToSave.community.split(',').map(s => s.trim());
        const filtered = comms.filter(c => c !== 'OTHER');
        if (manualFields.community) filtered.push(manualFields.community);
        dataToSave.community = filtered.join(', ');
      }
      if (dataToSave.caste === 'OTHER') dataToSave.caste = manualFields.caste;
      if (preferencesToSave.preferred_community?.includes('OTHER')) {
        const comms = preferencesToSave.preferred_community.split(',').map(s => s.trim());
        const filtered = comms.filter(c => c !== 'OTHER');
        if (manualFields.preferred_community) filtered.push(manualFields.preferred_community);
        preferencesToSave.preferred_community = filtered.join(', ');
      }
      if (preferencesToSave.preferred_caste === 'OTHER') preferencesToSave.preferred_caste = manualFields.preferred_caste;

      // Validate preferred_gender vs own gender
      if (
        dataToSave.gender &&
        preferencesToSave.preferred_gender &&
        dataToSave.gender.toLowerCase() === preferencesToSave.preferred_gender.toLowerCase()
      ) {
        showError("Preferred gender cannot be the same as the user's gender.");
        setSaving(false);
        return;
      }

      const response = await userService.updateUserDetails(userId, {
        profile: dataToSave,
        preferences: preferencesToSave,
        kundli: kundliToSave,
      });
      if (response.success) {
        showSuccess('Profile updated successfully');
        setTimeout(() => {
          router.push(`/admin/users/${userId}${fromTab ? `?tab=${fromTab}` : ''}`);
        }, 1200);
      } else {
        showError(response.message || 'Failed to update profile');
      }
    } catch (err: any) {
      showError(err.message || 'An error occurred while saving');
    } finally {
      setSaving(false);
    }
  };

  const tabs: { id: EditTabType; label: string; emoji: string }[] = [
    { id: 'basic', label: 'Basic Info', emoji: '👤' },
    { id: 'physical', label: 'Physical Attributes', emoji: '📏' },
    { id: 'location', label: 'Location', emoji: '📍' },
    { id: 'family', label: 'Family', emoji: '👨‍👩‍👧' },
    { id: 'education', label: 'Education & Career', emoji: '🎓' },
    { id: 'lifestyle', label: 'Lifestyle', emoji: '🌿' },
    { id: 'kundli', label: 'Kundli', emoji: '☸️' },
    { id: 'preferences', label: 'Partner Preferences', emoji: '💞' },
  ];

  // ─── Loading ──────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <Breadcrumb pageName="Edit User Profile" />
          <Link
            href={`/admin/users/${userId}${fromTab ? `?tab=${fromTab}` : ''}`}
            className="rounded-lg border border-stroke bg-white px-4 py-2.5 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-2 transition"
          >
            ← Back to User Profile
          </Link>
        </div>
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent" />
            <p className="mt-4 text-dark-5 dark:text-dark-6">Loading user profile...</p>
          </div>
        </div>
      </>
    );
  }

  // ─── Error ────────────────────────────────────────────────────────────────
  if (error || !user) {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <Breadcrumb pageName="Edit User Profile" />
          <Link
            href={fromTab ? `/admin/users?tab=${fromTab}` : "/admin/users"}
            className="rounded-lg border border-stroke bg-white px-4 py-2.5 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-2 transition"
          >
            ← Back to Users
          </Link>
        </div>
        <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-800">
          <p className="text-sm text-red-600 dark:text-red-400">{error || 'User not found'}</p>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <Breadcrumb pageName="✏️ Edit User Profile" />
          <p className="mt-1 text-sm text-dark-4 dark:text-dark-6">
            Editing profile for{' '}
            <span className="font-semibold text-dark dark:text-white">
              {user.full_name || user.email}
            </span>
          </p>
        </div>
        <Link
          href={`/admin/users/${userId}${fromTab ? `?tab=${fromTab}` : ''}`}
          className="rounded-lg border border-stroke bg-white px-4 py-2.5 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-2 transition"
        >
          ← Back to User Profile
        </Link>
      </div>

      {/* Main Form Card */}
      <form onSubmit={handleSubmit}>
        <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">

          {/* Tab Navigation */}
          <div className="border-b border-stroke dark:border-dark-3">
            <div className="flex overflow-x-auto custom-scrollbar gap-1 p-3 sm:p-4 whitespace-nowrap">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${activeTab === tab.id
                    ? 'bg-primary text-white shadow-md'
                    : 'bg-gray-2 text-dark-4 hover:bg-gray-3 dark:bg-dark-2 dark:text-dark-6 dark:hover:bg-dark-3'
                    }`}
                >
                  {tab.emoji} {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Form Content */}
          <div className="p-6 sm:p-8">

            {/* ── Basic Info ─────────────────────────────────── */}
            {activeTab === 'basic' && (
              <div>
                <h3 className="mb-6 text-lg font-semibold text-dark dark:text-white border-b border-stroke dark:border-dark-3 pb-3">
                  👤 Basic Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Full Name</label>
                    <input
                      type="text"
                      name="full_name"
                      value={formData.full_name || ''}
                      onChange={handleChange}
                      placeholder="Enter full name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Nick Name</label>
                    <input
                      type="text"
                      name="nickname"
                      value={formData.nickname || ''}
                      onChange={handleChange}
                      placeholder="Enter common/display name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Gender</label>
                    <select name="gender" value={formData.gender || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Date of Birth</label>
                    <input
                      type="date"
                      name="date_of_birth"
                      value={formatDateForDisplay(formData.date_of_birth)}
                      onChange={handleChange}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Marital Status</label>
                    <select name="marital_status" value={formData.marital_status || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Status</option>
                      <option value="never_married">Never Married</option>
                      <option value="divorced_no_kids">Divorced (no kids)</option>
                      <option value="divorced_with_kids">Divorced (with kids)</option>
                      <option value="widowed_no_kids">Widowed (no kids)</option>
                      <option value="widowed_with_kids">Widowed (with kids)</option>
                      <option value="separated_no_kids">Separated (no kids)</option>
                      <option value="separated_with_kids">Separated (with kids)</option>
                      <option value="annulled">Annulled</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Religion</label>
                    <input
                      type="text"
                      name="religion"
                      value={formData.religion || ''}
                      onChange={handleChange}
                      placeholder="e.g. Hindu"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <SelectMulti
                      label="Community"
                      options={COMMUNITY_OPTIONS.filter((c) => !c.isHeader)}
                      values={
                        formData.community
                          ? formData.community
                              .split(',')
                              .map((s) => s.trim())
                              .filter((s) => s !== '')
                          : []
                      }
                      onChange={(selected) =>
                        setFormData((prev) => ({
                          ...prev,
                          community: selected.join(', '),
                        }))
                      }
                      placeholder="Select Communities"
                    />
                    {formData.community?.split(',').map(s => s.trim()).includes('OTHER') && (
                      <input
                        type="text"
                        placeholder="Enter manual community name"
                        value={manualFields.community}
                        onChange={(e) => setManualFields(p => ({ ...p, community: e.target.value }))}
                        className={`${inputClass} mt-2`}
                      />
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Caste</label>
                    <select
                      name="caste"
                      value={formData.caste || ''}
                      onChange={handleChange}
                      className={selectClass}
                    >
                      <option value="">Select Caste</option>
                      {CASTE_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {formData.caste === 'OTHER' && (
                      <input
                        type="text"
                        placeholder="Enter caste name"
                        value={manualFields.caste}
                        onChange={(e) => setManualFields(p => ({ ...p, caste: e.target.value }))}
                        className={`${inputClass} mt-2`}
                      />
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Sub Caste</label>
                    <input
                      type="text"
                      name="sub_caste"
                      value={formData.sub_caste || ''}
                      onChange={handleChange}
                      placeholder="Enter sub-caste"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Mother Tongue</label>
                    <input
                      type="text"
                      name="mother_tongue"
                      value={formData.mother_tongue || ''}
                      onChange={handleChange}
                      placeholder="e.g. Hindi"
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>About Me</label>
                    <textarea
                      name="about_me"
                      rows={4}
                      value={formData.about_me || ''}
                      onChange={handleChange}
                      placeholder="Write something about yourself..."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Hobbies</label>
                    <input
                      type="text"
                      name="hobbies"
                      value={formData.hobbies || ''}
                      onChange={handleChange}
                      placeholder="e.g. Reading, Cooking"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Interests</label>
                    <input
                      type="text"
                      name="interests"
                      value={formData.interests || ''}
                      onChange={handleChange}
                      placeholder="e.g. Music, Travel"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── Physical Attributes ─────────────────────────── */}
            {activeTab === 'physical' && (
              <div>
                <h3 className="mb-6 text-lg font-semibold text-dark dark:text-white border-b border-stroke dark:border-dark-3 pb-3">
                  📏 Physical Attributes
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Height (cm)</label>
                    <input
                      type="number"
                      name="height_cm"
                      value={formData.height_cm || ''}
                      onChange={handleChange}
                      placeholder="e.g. 170"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Weight (kg)</label>
                    <input
                      type="number"
                      name="weight_kg"
                      value={formData.weight_kg || ''}
                      onChange={handleChange}
                      placeholder="e.g. 65"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Body Type</label>
                    <select name="body_type" value={formData.body_type || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Body Type</option>
                      <option value="slim">Slim</option>
                      <option value="average">Average</option>
                      <option value="athletic">Athletic</option>
                      <option value="heavy">Heavy</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Complexion</label>
                    <select name="complexion" value={formData.complexion || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Complexion</option>
                      <option value="fair">Fair</option>
                      <option value="very_fair">Very Fair</option>
                      <option value="wheatish">Wheatish</option>
                      <option value="dark">Dark</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Gotra</label>
                    <input
                      type="text"
                      name="gotra"
                      value={formData.gotra || ''}
                      onChange={handleChange}
                      placeholder="Enter Gotra"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Physical Disabilities</label>
                    <input
                      type="text"
                      name="physical_disabilities"
                      value={formData.physical_disabilities || ''}
                      onChange={handleChange}
                      placeholder="e.g. None"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Chronic Illness</label>
                    <input
                      type="text"
                      name="chronic_illness"
                      value={formData.chronic_illness || ''}
                      onChange={handleChange}
                      placeholder="e.g. None"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── Location ────────────────────────────────────── */}
            {activeTab === 'location' && (
              <div>
                <h3 className="mb-6 text-lg font-semibold text-dark dark:text-white border-b border-stroke dark:border-dark-3 pb-3">
                  📍 Location Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className={labelClass}>Address</label>
                    <input
                      type="text"
                      name="address"
                      value={formData.address || ''}
                      onChange={handleChange}
                      placeholder="Street address"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>City</label>
                    <input
                      type="text"
                      name="city"
                      value={formData.city || ''}
                      onChange={handleChange}
                      placeholder="e.g. Mumbai"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>State</label>
                    <input
                      type="text"
                      name="state"
                      value={formData.state || ''}
                      onChange={handleChange}
                      placeholder="e.g. Maharashtra"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Country</label>
                    <input
                      type="text"
                      name="country"
                      value={formData.country || ''}
                      onChange={handleChange}
                      placeholder="e.g. India"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Pincode</label>
                    <input
                      type="text"
                      name="pincode"
                      value={formData.pincode || ''}
                      onChange={handleChange}
                      placeholder="e.g. 400001"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Home Town</label>
                    <input
                      type="text"
                      name="home_town"
                      value={formData.home_town || ''}
                      onChange={handleChange}
                      placeholder="Enter home town"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Locality</label>
                    <input
                      type="text"
                      name="locality"
                      value={formData.locality || ''}
                      onChange={handleChange}
                      placeholder="Enter locality/area"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── Family ──────────────────────────────────────── */}
            {activeTab === 'family' && (
              <div>
                <h3 className="mb-6 text-lg font-semibold text-dark dark:text-white border-b border-stroke dark:border-dark-3 pb-3">
                  👨‍👩‍👧 Family Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Father's Name</label>
                    <input
                      type="text"
                      name="father_name"
                      value={formData.father_name || ''}
                      onChange={handleChange}
                      placeholder="Enter father's name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Father's Occupation</label>
                    <input
                      type="text"
                      name="father_occupation"
                      value={formData.father_occupation || ''}
                      onChange={handleChange}
                      placeholder="Enter father's occupation"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Mother's Name</label>
                    <input
                      type="text"
                      name="mother_name"
                      value={formData.mother_name || ''}
                      onChange={handleChange}
                      placeholder="Enter mother's name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Mother's Occupation</label>
                    <input
                      type="text"
                      name="mother_occupation"
                      value={formData.mother_occupation || ''}
                      onChange={handleChange}
                      placeholder="Enter mother's occupation"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Number of Siblings</label>
                    <input
                      type="number"
                      name="siblings"
                      value={formData.siblings ?? 0}
                      onChange={handleChange}
                      min={0}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Family Type</label>
                    <select name="family_type" value={formData.family_type || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Family Type</option>
                      <option value="nuclear">Nuclear</option>
                      <option value="joint">Joint</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Family Values</label>
                    <select name="family_values" value={formData.family_values || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Values</option>
                      <option value="traditional">Traditional</option>
                      <option value="moderate">Moderate</option>
                      <option value="liberal">Liberal</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Lives with Family</label>
                    <select name="lives_with_family" value={formData.lives_with_family || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Option</option>
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                      <option value="prefer_not_to_say">Prefer not to say</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ── Education & Career ──────────────────────────── */}
            {activeTab === 'education' && (
              <div>
                <h3 className="mb-6 text-lg font-semibold text-dark dark:text-white border-b border-stroke dark:border-dark-3 pb-3">
                  🎓 Education & Career
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Highest Education</label>
                    <select
                      name="highest_education"
                      value={formData.highest_education || ''}
                      onChange={handleChange}
                      className={selectClass}
                    >
                      <option value="">Select Education</option>
                      {EDUCATION_OPTIONS.map((opt) => (
                        <option 
                          key={opt.value} 
                          value={opt.value} 
                          disabled={opt.isHeader}
                          style={opt.isHeader ? { fontWeight: 'bold', color: '#666' } : {}}
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Education Details</label>
                    <input
                      type="text"
                      name="education_details"
                      value={formData.education_details || ''}
                      onChange={handleChange}
                      placeholder="College / University"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Profession</label>
                    <select
                      name="profession"
                      value={formData.profession || ''}
                      onChange={handleChange}
                      className={selectClass}
                    >
                      <option value="">Select Profession</option>
                      {OCCUPATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Occupation Details</label>
                    <input
                      type="text"
                      name="occupation_details"
                      value={formData.occupation_details || ''}
                      onChange={handleChange}
                      placeholder="Company / Organisation"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Annual Income</label>
                    <select name="annual_income" value={formData.annual_income || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Income Range</option>
                      <option value="ZERO">Zero</option>
                      <option value="LESS_THAN_2">&lt; 2 L</option>
                      <option value="BETWEEN_2_5">2–5 L</option>
                      <option value="BETWEEN_5_10">5–10 L</option>
                      <option value="BETWEEN_10_20">10–20 L</option>
                      <option value="BETWEEN_20_50">20–50 L</option>
                      <option value="BETWEEN_50_100">50 L – 1 Cr</option>
                      <option value="BETWEEN_100_500">1 Cr – 5 Cr</option>
                      <option value="ABOVE_500">5 Cr+</option>
                      <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ── Lifestyle ───────────────────────────────────── */}
            {activeTab === 'lifestyle' && (
              <div>
                <h3 className="mb-6 text-lg font-semibold text-dark dark:text-white border-b border-stroke dark:border-dark-3 pb-3">
                  🌿 Lifestyle Preferences
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Diet</label>
                    <select name="diet" value={formData.diet || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Diet</option>
                      <option value="vegetarian">Vegetarian</option>
                      <option value="non_vegetarian">Non-Vegetarian</option>
                      <option value="vegan">Vegan</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="jain">Jain</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Smoking</label>
                    <select name="smoking" value={formData.smoking || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Option</option>
                      <option value="never">Never</option>
                      <option value="regularly">Regularly</option>
                      <option value="socially">Socially</option>
                      <option value="occasionally">Occasionally</option>
                      <option value="trying_to_quit">Trying to Quit</option>
                      <option value="quit_long_ago">Quit Long Time Ago</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Drinking</label>
                    <select name="drinking" value={formData.drinking || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Option</option>
                      <option value="never">Never</option>
                      <option value="regularly">Regularly</option>
                      <option value="socially">Socially</option>
                      <option value="occasionally">Occasionally</option>
                      <option value="trying_to_quit">Trying to Quit</option>
                      <option value="quit_long_ago">Quit Long Time Ago</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Energy Style</label>
                    <select name="energy_style" value={formData.energy_style || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Option</option>
                      <option value="introvert">Introvert</option>
                      <option value="extrovert">Extrovert</option>
                      <option value="ambivert">Ambivert</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Permanent Tattoo</label>
                    <select name="has_permanent_tattoo" value={formData.has_permanent_tattoo || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Option</option>
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Pet Friendly</label>
                    <select name="pet_friendly" value={formData.pet_friendly || ''} onChange={handleChange} className={selectClass}>
                      <option value="">Select Option</option>
                      <option value="yes">Yes</option>
                      <option value="neutral">Neutral</option>
                      <option value="no">No</option>
                    </select>
                  </div>

                </div>
              </div>
            )}

            {/* ── Kundli ─────────────────────────────────── */}
            {activeTab === 'kundli' && (
              <div>
                <h3 className="mb-6 text-lg font-semibold text-dark dark:text-white border-b border-stroke dark:border-dark-3 pb-3">
                  ☸️ Kundli & Astrological Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Birth Date</label>
                    <input
                      type="date"
                      name="birth_date"
                      value={formatDateForDisplay(kundliData.birth_date)}
                      onChange={handleKundliChange}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Birth Time</label>
                    <input
                      type="time"
                      name="birth_time"
                      value={kundliData.birth_time || ''}
                      onChange={handleKundliChange}
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Birth Place (Full String)</label>
                    <input
                      type="text"
                      name="birth_place"
                      value={kundliData.birth_place || ''}
                      onChange={handleKundliChange}
                      placeholder="e.g. Mumbai, Maharashtra, India"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Birth City</label>
                    <input
                      type="text"
                      name="birth_city"
                      value={kundliData.birth_city || ''}
                      onChange={handleKundliChange}
                      placeholder="e.g. Mumbai"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Birth State</label>
                    <input
                      type="text"
                      name="birth_state"
                      value={kundliData.birth_state || ''}
                      onChange={handleKundliChange}
                      placeholder="e.g. Maharashtra"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Manglik Status</label>
                    <select
                      name="is_manglik"
                      value={kundliData.is_manglik || ''}
                      onChange={(e) => {
                        setKundliData(prev => ({ ...prev, is_manglik: e.target.value }));
                      }}
                      className={selectClass}
                    >
                      <option value="">Select Status</option>
                      <option value="manglik">Manglik</option>
                      <option value="non_manglik">Non-Manglik</option>
                      <option value="anshik_manglik">Anshik Manglik</option>
                      <option value="prefer_not_to_say">Prefer not to say</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Gana</label>
                    <select name="gana" value={kundliData.gana || ''} onChange={handleKundliChange} className={selectClass}>
                      <option value="">Select Gana</option>
                      {Object.entries(GANAS).map(([key, val]) => (
                        <option key={key} value={key}>{val}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Rashi</label>
                    <select name="rashi" value={kundliData.rashi || ''} onChange={handleKundliChange} className={selectClass}>
                      <option value="">Select Rashi</option>
                      {Object.entries(RASHIS).map(([key, val]) => (
                        <option key={key} value={key}>{val}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Nakshatra</label>
                    <select name="nakshatra" value={kundliData.nakshatra || ''} onChange={handleKundliChange} className={selectClass}>
                      <option value="">Select Nakshatra</option>
                      {Object.entries(NAKSHATRAS).map(([key, val]) => (
                        <option key={key} value={key}>{val}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Charan</label>
                    <select name="charan" value={kundliData.charan || ''} onChange={handleKundliChange} className={selectClass}>
                      <option value="">Select Charan</option>
                      {[1, 2, 3, 4].map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Manglik Details (Optional)</label>
                    <input
                      type="text"
                      name="manglik_details"
                      value={kundliData.manglik_details || ''}
                      onChange={handleKundliChange}
                      placeholder="Any additional details about manglik status"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── Partner Preferences ───────────────────────────── */}
            {activeTab === 'preferences' && (
              <div>
                <h3 className="mb-6 text-lg font-semibold text-dark dark:text-white border-b border-stroke dark:border-dark-3 pb-3">
                  💞 Partner Preferences
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className={labelClass}>Minimum Age</label>
                    <input
                      type="number"
                      name="min_age"
                      value={preferencesData.min_age ?? ''}
                      onChange={handlePreferencesChange}
                      placeholder="e.g. 22"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Maximum Age</label>
                    <input
                      type="number"
                      name="max_age"
                      value={preferencesData.max_age ?? ''}
                      onChange={handlePreferencesChange}
                      placeholder="e.g. 32"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Minimum Height (cm)</label>
                    <input
                      type="number"
                      name="min_height_cm"
                      value={preferencesData.min_height_cm ?? ''}
                      onChange={handlePreferencesChange}
                      placeholder="e.g. 155"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Maximum Height (cm)</label>
                    <input
                      type="number"
                      name="max_height_cm"
                      value={preferencesData.max_height_cm ?? ''}
                      onChange={handlePreferencesChange}
                      placeholder="e.g. 185"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Gender</label>
                    <select
                      name="preferred_gender"
                      value={preferencesData.preferred_gender || ''}
                      onChange={handlePreferencesChange}
                      className={selectClass}
                    >
                      <option value="">No Preference (Any)</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Cities (comma separated)</label>
                    <input
                      type="text"
                      name="preferred_cities"
                      value={preferencesData.preferred_cities || ''}
                      onChange={handlePreferencesChange}
                      placeholder="Ahmedabad, Mumbai"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred States (comma separated)</label>
                    <input
                      type="text"
                      name="preferred_states"
                      value={preferencesData.preferred_states || ''}
                      onChange={handlePreferencesChange}
                      placeholder="Gujarat, Maharashtra"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Countries</label>
                    <input
                      type="text"
                      name="preferred_countries"
                      value={preferencesData.preferred_countries || ''}
                      onChange={handlePreferencesChange}
                      placeholder="India"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Education</label>
                    <input
                      type="text"
                      name="preferred_education"
                      value={preferencesData.preferred_education || ''}
                      onChange={handlePreferencesChange}
                      placeholder="Bachelor, Master"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Profession (CSV of keys)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        name="preferred_profession"
                        value={preferencesData.preferred_profession || ''}
                        onChange={handlePreferencesChange}
                        placeholder="SOFTWARE_ENGINEER, DOCTOR"
                        className={inputClass}
                      />
                      <select
                        className="rounded-lg border border-stroke bg-white px-2 py-3 text-sm outline-none dark:border-dark-3 dark:bg-dark-2 w-1/3"
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const current = preferencesData.preferred_profession || '';
                          const list = current.split(',').map(s => s.trim()).filter(s => s !== '');
                          if (!list.includes(val)) {
                            list.push(val);
                            setPreferencesData(prev => ({ ...prev, preferred_profession: list.join(',') }));
                          }
                          e.target.value = '';
                        }}
                      >
                        <option value="">+ Add</option>
                        {OCCUPATION_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                    <p className="mt-1 text-xs text-dark-5">Select from dropdown to add to list</p>
                  </div>
                  <div>
                    <label className={labelClass}>Minimum Income Preference</label>
                    <select
                      name="min_income"
                      value={preferencesData.min_income || ''}
                      onChange={handlePreferencesChange}
                      className={selectClass}
                    >
                      <option value="">No Preference</option>
                      {INCOME_PREFERENCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Maximum Income Preference</label>
                    <select
                      name="max_income"
                      value={preferencesData.max_income || ''}
                      onChange={handlePreferencesChange}
                      className={selectClass}
                    >
                      <option value="">No Preference</option>
                      {INCOME_PREFERENCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Marital Status</label>
                    <input
                      type="text"
                      name="preferred_marital_status"
                      value={preferencesData.preferred_marital_status || ''}
                      onChange={handlePreferencesChange}
                      placeholder="never_married"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Religion</label>
                    <input
                      type="text"
                      name="preferred_religion"
                      value={preferencesData.preferred_religion || ''}
                      onChange={handlePreferencesChange}
                      placeholder="Hindu"
                      className={inputClass}
                    />
                  </div>
                   <div>
                    <SelectMulti
                      label="Preferred Community"
                      options={COMMUNITY_OPTIONS.filter((c) => !c.isHeader)}
                      values={
                        preferencesData.preferred_community
                          ? preferencesData.preferred_community
                              .split(',')
                              .map((s) => s.trim())
                              .filter((s) => s !== '')
                          : []
                      }
                      onChange={(selected) =>
                        setPreferencesData((prev) => ({
                          ...prev,
                          preferred_community: selected.join(', '),
                        }))
                      }
                      placeholder="Select Community Preferences"
                    />
                    {preferencesData.preferred_community?.split(',').map(s => s.trim()).includes('OTHER') && (
                      <input
                        type="text"
                        placeholder="Enter manual community name"
                        value={manualFields.preferred_community}
                        onChange={(e) => setManualFields(p => ({ ...p, preferred_community: e.target.value }))}
                        className={`${inputClass} mt-2`}
                      />
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Caste</label>
                    <select
                      name="preferred_caste"
                      value={preferencesData.preferred_caste || ''}
                      onChange={handlePreferencesChange}
                      className={selectClass}
                    >
                      <option value="">Select Caste Preference</option>
                      {CASTE_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {preferencesData.preferred_caste === 'OTHER' && (
                      <input
                        type="text"
                        placeholder="Enter caste name"
                        value={manualFields.preferred_caste}
                        onChange={(e) => setManualFields(p => ({ ...p, preferred_caste: e.target.value }))}
                        className={`${inputClass} mt-2`}
                      />
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Mother Tongue</label>
                    <input
                      type="text"
                      name="preferred_mother_tongue"
                      value={preferencesData.preferred_mother_tongue || ''}
                      onChange={handlePreferencesChange}
                      placeholder="Gujarati"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Complexion</label>
                    <input
                      type="text"
                      name="preferred_complexion"
                      value={preferencesData.preferred_complexion || ''}
                      onChange={handlePreferencesChange}
                      placeholder="fair, wheatish"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Body Type</label>
                    <input
                      type="text"
                      name="preferred_body_type"
                      value={preferencesData.preferred_body_type || ''}
                      onChange={handlePreferencesChange}
                      placeholder="average, athletic"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Diet</label>
                    <input
                      type="text"
                      name="preferred_diet"
                      value={preferencesData.preferred_diet || ''}
                      onChange={handlePreferencesChange}
                      placeholder="vegetarian"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Smoking</label>
                    <input
                      type="text"
                      name="preferred_smoking"
                      value={preferencesData.preferred_smoking || ''}
                      onChange={handlePreferencesChange}
                      placeholder="never"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Drinking</label>
                    <input
                      type="text"
                      name="preferred_drinking"
                      value={preferencesData.preferred_drinking || ''}
                      onChange={handlePreferencesChange}
                      placeholder="socially"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Family Type</label>
                    <input
                      type="text"
                      name="preferred_family_type"
                      value={preferencesData.preferred_family_type || ''}
                      onChange={handlePreferencesChange}
                      placeholder="nuclear"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Family Values</label>
                    <input
                      type="text"
                      name="preferred_family_values"
                      value={preferencesData.preferred_family_values || ''}
                      onChange={handlePreferencesChange}
                      placeholder="moderate"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Pet Friendly</label>
                    <select
                      name="preferred_pet_friendly"
                      value={preferencesData.preferred_pet_friendly || ''}
                      onChange={handlePreferencesChange}
                      className={selectClass}
                    >
                      <option value="">Any</option>
                      <option value="yes">Yes</option>
                      <option value="neutral">Neutral</option>
                      <option value="no">No</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Preferred Energy Style</label>
                    <select
                      name="preferred_energy_style"
                      value={preferencesData.preferred_energy_style || ''}
                      onChange={handlePreferencesChange}
                      className={selectClass}
                    >
                      <option value="">Any</option>
                      <option value="introvert">Introvert</option>
                      <option value="extrovert">Extrovert</option>
                      <option value="ambivert">Ambivert</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── Sticky Save Bar ─────────────────────────────────── */}
          <div className="sticky bottom-0 z-10 flex items-center justify-between gap-4 border-t border-stroke bg-white px-6 py-4 dark:border-dark-3 dark:bg-gray-dark shadow-[0_-2px_10px_rgba(0,0,0,0.06)]">
            <p className="text-sm text-dark-4 dark:text-dark-6">
              {saving ? (
                <span className="inline-flex items-center gap-2 text-primary">
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-solid border-primary border-r-transparent" />
                  Saving changes...
                </span>
              ) : (
                'Make changes above, then click Save.'
              )}
            </p>
            <div className="flex gap-3">
              <Link
                href={`/admin/users/${userId}`}
                className="rounded-lg border border-stroke px-5 py-2.5 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-opacity-90 transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-solid border-white border-r-transparent" />
                    Saving...
                  </>
                ) : (
                  '💾 Save Changes'
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Toast */}
      <Toast open={toast.open} message={toast.message} type={toast.type} onClose={hideToast} />
    </>
  );
}
