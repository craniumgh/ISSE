'use client';
import { useState, useEffect } from 'react';
import { User, UserProfile } from '@/services/api/user.service';
import { BaseModal } from '@/components/ui/BaseModal';
import { EDUCATION_OPTIONS } from '@/constants/education-options';
import { OCCUPATION_OPTIONS } from '@/constants/occupation-options';
import { COMMUNITY_OPTIONS } from '@/constants/community-options';
import { CASTE_OPTIONS } from '@/constants/caste-options';
import SelectMulti from '@/components/FormElements/SelectMulti';

interface EditProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: any) => Promise<void>;
    user: User;
}

export const EditProfileModal = ({ isOpen, onClose, onSave, user }: EditProfileModalProps) => {
    const [formData, setFormData] = useState<Partial<UserProfile>>({});
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState('basic');

    // Manual entry states for 'OTHER' selections
    const [manualFields, setManualFields] = useState({
        community: '',
        caste: '',
    });

    const formatDateOnly = (value: unknown): string => {
        if (!value) return '';
        const str = String(value).trim();
        const datePrefix = str.match(/^(\d{4}-\d{2}-\d{2})/);
        if (datePrefix) return datePrefix[1];

        const parsed = new Date(str);
        if (Number.isNaN(parsed.getTime())) return '';

        const year = parsed.getFullYear();
        const month = String(parsed.getMonth() + 1).padStart(2, '0');
        const day = String(parsed.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    useEffect(() => {
        if (user.profile) {
            console.log('Current User Profile:', user.profile);
            
            const profile = user.profile;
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

            // Initialize manual fields
            setManualFields({
                community: getOtherValue(profile.community, COMMUNITY_OPTIONS),
                caste: hasOtherValue(profile.caste, CASTE_OPTIONS) ? profile.caste || '' : '',
            });

            // Set 'OTHER' in dropdowns if manual value exists
            const updatedProfile = { ...profile };
            if (profile.community) {
                updatedProfile.community = formatMultiValue(profile.community, COMMUNITY_OPTIONS);
            }
            if (hasOtherValue(profile.caste, CASTE_OPTIONS)) {
                updatedProfile.caste = 'OTHER';
            }

            setFormData(updatedProfile);
        }
    }, [user]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            // Create a copy of formData to format fields
            const dataToSave = { ...formData };

            // Helper to clean values
            const cleanValue = (val: any) => {
                if (val === null || val === undefined) return null;
                if (typeof val === 'string') {
                    if (val.trim() === '') return null;
                }
                return val;
            };

            // Clean all fields in the object
            Object.keys(dataToSave).forEach(key => {
                // @ts-ignore
                dataToSave[key] = cleanValue(dataToSave[key]);
            });

            // Mapping for backend compatibility
            if (dataToSave.family_values && typeof dataToSave.family_values === 'string' && dataToSave.family_values.toLowerCase() === 'orthodox') {
                dataToSave.family_values = 'traditional';
            }

            if (dataToSave.diet && typeof dataToSave.diet === 'string') {
                const dietLower = dataToSave.diet.toLowerCase();
                if (dietLower === 'veg') dataToSave.diet = 'vegetarian';
                if (dietLower === 'non_veg' || dietLower === 'non-vegetarian') dataToSave.diet = 'non_vegetarian';
            }

            if (dataToSave.smoking && typeof dataToSave.smoking === 'string') {
                const smokingLower = dataToSave.smoking.toLowerCase();
                if (smokingLower === 'no') dataToSave.smoking = 'never';
                if (smokingLower === 'yes') dataToSave.smoking = 'regularly';
            }

            if (dataToSave.drinking && typeof dataToSave.drinking === 'string') {
                const drinkingLower = dataToSave.drinking.toLowerCase();
                if (drinkingLower === 'no') dataToSave.drinking = 'never';
                if (drinkingLower === 'yes') dataToSave.drinking = 'regularly';
            }

            // `UserProfile.date_of_birth` is `string` (and here we use `Partial<UserProfile>`)
            // so we must not assign `null` (TS expects `string | undefined`).
            dataToSave.date_of_birth = formatDateOnly(dataToSave.date_of_birth) || undefined;

            // Map manual fields back to payload if 'OTHER' is selected
            if (dataToSave.community?.includes('OTHER')) {
                const comms = dataToSave.community.split(',').map(s => s.trim());
                const filtered = comms.filter(c => c !== 'OTHER');
                if (manualFields.community) filtered.push(manualFields.community);
                dataToSave.community = filtered.join(', ');
            }
            if (dataToSave.caste === 'OTHER') dataToSave.caste = manualFields.caste;

            await onSave({ profile: dataToSave });
            onClose();
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const tabs = [
        { id: 'basic', label: 'Basic Info' },
        { id: 'physical', label: 'Physical Attributes' },
        { id: 'location', label: 'Location' },
        { id: 'family', label: 'Family' },
        { id: 'education', label: 'Education & Career' },
        { id: 'lifestyle', label: 'Lifestyle' }
    ];

    return (
        <BaseModal
            isOpen={isOpen}
            onClose={onClose}
            showCloseButton={false}
            containerClassName="max-w-4xl max-h-[90vh] flex flex-col p-0"
        >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-stroke px-6 py-4 dark:border-strokedark">
                <h3 className="text-xl font-semibold text-black dark:text-white">
                    Edit Profile
                </h3>
                <button
                    onClick={onClose}
                    className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                    <svg
                        className="h-6 w-6"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M6 18L18 6M6 6l12 12"
                        />
                    </svg>
                </button>
            </div>

            {/* Tabs */}
            <div className="flex overflow-x-auto border-b border-stroke px-6 dark:border-strokedark custom-scrollbar">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${activeTab === tab.id
                            ? 'border-primary text-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Form Body */}
            <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
                <form id="editProfileForm" onSubmit={handleSubmit}>
                    {/* Basic Info */}
                    {activeTab === 'basic' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    name="full_name"
                                    value={formData.full_name || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Nick Name
                                </label>
                                <input
                                    type="text"
                                    name="nickname"
                                    value={formData.nickname || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Gender
                                </label>
                                <select
                                    name="gender"
                                    value={formData.gender || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Gender</option>
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                    <option value="other">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Date of Birth
                                </label>
                                <input
                                    type="date"
                                    name="date_of_birth"
                                    value={formatDateOnly(formData.date_of_birth)}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Marital Status
                                </label>
                                <select
                                    name="marital_status"
                                    value={formData.marital_status || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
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
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Religion
                                </label>
                                <input
                                    type="text"
                                    name="religion"
                                    value={formData.religion || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                    placeholder="e.g. Hindu"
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
                                        className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary mt-2"
                                    />
                                )}
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Caste
                                </label>
                                <select
                                    name="caste"
                                    value={formData.caste || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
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
                                        className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary mt-2"
                                    />
                                )}
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Sub Caste
                                </label>
                                <input
                                    type="text"
                                    name="sub_caste"
                                    value={formData.sub_caste || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                    placeholder="e.g. Kanya-kubj"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Mother Tongue
                                </label>
                                <input
                                    type="text"
                                    name="mother_tongue"
                                    value={formData.mother_tongue || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                    placeholder="e.g. Hindi"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    About Me
                                </label>
                                <textarea
                                    name="about_me"
                                    rows={4}
                                    value={formData.about_me || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                ></textarea>
                            </div>
                        </div>
                    )}

                    {/* Physical Attributes */}
                    {activeTab === 'physical' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Height (cm)
                                </label>
                                <input
                                    type="number"
                                    name="height_cm"
                                    value={formData.height_cm || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Weight (kg)
                                </label>
                                <input
                                    type="number"
                                    name="weight_kg"
                                    value={formData.weight_kg || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Body Type
                                </label>
                                <select
                                    name="body_type"
                                    value={formData.body_type || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Body Type</option>
                                    <option value="slim">Slim</option>
                                    <option value="average">Average</option>
                                    <option value="athletic">Athletic</option>
                                    <option value="heavy">Heavy</option>
                                </select>
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Complexion
                                </label>
                                <select
                                    name="complexion"
                                    value={formData.complexion || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Complexion</option>
                                    <option value="fair">Fair</option>
                                    <option value="very_fair">Very Fair</option>
                                    <option value="wheatish">Wheatish</option>
                                    <option value="dark">Dark</option>
                                </select>
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Gotra
                                </label>
                                <input
                                    type="text"
                                    name="gotra"
                                    value={formData.gotra || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                    placeholder="Enter Gotra"
                                />
                            </div>
                        </div>
                    )}

                    {/* Location */}
                    {activeTab === 'location' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="md:col-span-2">
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Address
                                </label>
                                <input
                                    type="text"
                                    name="address"
                                    value={formData.address || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    City
                                </label>
                                <input
                                    type="text"
                                    name="city"
                                    value={formData.city || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    State
                                </label>
                                <input
                                    type="text"
                                    name="state"
                                    value={formData.state || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Country
                                </label>
                                <input
                                    type="text"
                                    name="country"
                                    value={formData.country || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Pincode
                                </label>
                                <input
                                    type="text"
                                    name="pincode"
                                    value={formData.pincode || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Home Town
                                </label>
                                <input
                                    type="text"
                                    name="home_town"
                                    value={formData.home_town || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Locality
                                </label>
                                <input
                                    type="text"
                                    name="locality"
                                    value={formData.locality || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                        </div>
                    )}

                    {/* Family */}
                    {activeTab === 'family' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Father's Name
                                </label>
                                <input
                                    type="text"
                                    name="father_name"
                                    value={formData.father_name || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Father's Occupation
                                </label>
                                <input
                                    type="text"
                                    name="father_occupation"
                                    value={formData.father_occupation || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Mother's Name
                                </label>
                                <input
                                    type="text"
                                    name="mother_name"
                                    value={formData.mother_name || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Mother's Occupation
                                </label>
                                <input
                                    type="text"
                                    name="mother_occupation"
                                    value={formData.mother_occupation || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Siblings
                                </label>
                                <input
                                    type="number"
                                    name="siblings"
                                    value={formData.siblings || 0}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Family Type
                                </label>
                                <select
                                    name="family_type"
                                    value={formData.family_type || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Family Type</option>
                                    <option value="nuclear">Nuclear</option>
                                    <option value="joint">Joint</option>
                                </select>
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Family Values
                                </label>
                                <select
                                    name="family_values"
                                    value={formData.family_values || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Values</option>
                                    <option value="traditional">Traditional</option>
                                    <option value="moderate">Moderate</option>
                                    <option value="liberal">Liberal</option>
                                </select>
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Lives with Family
                                </label>
                                <select
                                    name="lives_with_family"
                                    value={formData.lives_with_family || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Option</option>
                                    <option value="yes">Yes</option>
                                    <option value="no">No</option>
                                    <option value="prefer_not_to_say">Prefer not to say</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* Education & Career */}
                    {activeTab === 'education' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Highest Education
                                </label>
                                <select
                                    name="highest_education"
                                    value={formData.highest_education || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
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
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Profession
                                </label>
                                <select
                                    name="profession"
                                    value={formData.profession || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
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
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Annual Income
                                </label>
                                <select
                                    name="annual_income"
                                    value={formData.annual_income || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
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
                    )}

                    {/* Lifestyle */}
                    {activeTab === 'lifestyle' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Diet
                                </label>
                                <select
                                    name="diet"
                                    value={formData.diet || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Diet</option>
                                    <option value="vegetarian">Vegetarian</option>
                                    <option value="non_vegetarian">Non-Vegetarian</option>
                                    <option value="vegan">Vegan</option>
                                    <option value="eggetarian">Eggetarian</option>
                                    <option value="jain">Jain</option>
                                </select>
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Smoking
                                </label>
                                <select
                                    name="smoking"
                                    value={formData.smoking || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Option</option>
                                    <option value="never">Never</option>
                                    <option value="regularly">Regularly</option>
                                    <option value="socially">Socially</option>
                                    <option value="occasionally">Occasionally</option>
                                    <option value="trying_to_quit">Trying to Quit</option>
                                    <option value="quit_long_ago">Quit Long time ago</option>
                                </select>
                            </div>
                            <div>
                                <label className="mb-2 block text-sm font-medium text-black dark:text-white">
                                    Drinking
                                </label>
                                <select
                                    name="drinking"
                                    value={formData.drinking || ''}
                                    onChange={handleChange}
                                    className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 font-medium outline-none transition focus:border-primary active:border-primary dark:border-form-strokedark dark:bg-form-input dark:focus:border-primary"
                                >
                                    <option value="">Select Option</option>
                                    <option value="never">Never</option>
                                    <option value="regularly">Regularly</option>
                                    <option value="socially">Socially</option>
                                    <option value="occasionally">Occasionally</option>
                                    <option value="trying_to_quit">Trying to Quit</option>
                                    <option value="quit_long_ago">Quit Long time ago</option>
                                </select>
                            </div>
                        </div>
                    )}
                </form>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-4 border-t border-stroke px-6 py-4 dark:border-strokedark">
                <button
                    onClick={onClose}
                    className="flex justify-center rounded border border-stroke px-6 py-2 font-medium text-black hover:shadow-1 dark:border-strokedark dark:text-white"
                    type="button"
                >
                    Cancel
                </button>
                <button
                    form="editProfileForm"
                    type="submit"
                    disabled={loading}
                    className="flex justify-center rounded bg-primary px-6 py-2 font-medium text-white hover:bg-opacity-90 disabled:opacity-50"
                >
                    {loading ? 'Saving...' : 'Save Changes'}
                </button>
            </div>
        </BaseModal>
    );
};

