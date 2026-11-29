'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { settingsService, SystemSetting } from '@/services/api';
import { useToast } from '@/hooks/useToast';

export default function PlatformSettingsPage() {
    const [settings, setSettings] = useState<SystemSetting[]>([]);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [history, setHistory] = useState<any[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const { showSuccess, showError } = useToast();

    // Local state for the form
    const [formData, setFormData] = useState({
        android_latest_version: '',
        android_min_version: '',
        ios_latest_version: '',
        ios_min_version: '',
        play_store_url: '',
        app_store_url: '',
        is_force_update_enabled: false
    });

    const fetchSettings = async () => {
        try {
            setLoading(true);
            const response = await settingsService.getAllSettings();
            if (response.success && response.data) {
                setSettings(response.data);
                
                // Map settings to form state
                const mappedData = { ...formData };
                response.data.forEach(s => {
                    if (s.setting_key in mappedData) {
                        if (s.setting_key === 'is_force_update_enabled') {
                            mappedData[s.setting_key] = s.setting_value === '1';
                        } else {
                            // @ts-ignore
                            mappedData[s.setting_key] = s.setting_value;
                        }
                    }
                });
                setFormData(mappedData);
            }
        } catch (error: any) {
            showError(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        try {
            setLoadingHistory(true);
            const response = await settingsService.getVersionHistory();
            if (response.success && response.data) {
                setHistory(response.data);
            }
        } catch (error: any) {
            showError("Could not fetch version history");
        } finally {
            setLoadingHistory(false);
        }
    };

    useEffect(() => {
        fetchSettings();
        fetchHistory();
    }, []);

    const handleSaveAll = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setIsSaving(true);
            const response = await settingsService.updateAppVersions(formData);

            if (response.success) {
                showSuccess('App versions updated and history recorded!');
                fetchSettings();
                fetchHistory();
            } else {
                showError(response.message || 'Error updating settings');
            }
        } catch (error: any) {
            showError(error.message || 'Error updating settings');
        } finally {
            setIsSaving(false);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target as HTMLInputElement;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value
        }));
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            </div>
        );
    }

    return (
        <>
            <Breadcrumb pageName="App Update Management" />

            <div className="mb-6">
                <h2 className="text-xl font-bold text-dark dark:text-white">🚀 Version Control & Force Update</h2>
                <p className="text-dark-5 mt-1">Manage app versions and store links for Android and iOS devices.</p>
            </div>

            <form onSubmit={handleSaveAll} className="space-y-6 mb-12">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Android Settings Card */}
                    <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark p-6">
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-stroke dark:border-strokedark">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green/10 text-green">
                                <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M17.523 15.3414C18.1721 15.3414 18.6975 14.816 18.6975 14.1669V11.5161C18.6975 10.867 18.1721 10.3416 17.523 10.3416C16.8739 10.3416 16.3485 10.867 16.3485 11.5161V14.1669C16.3485 14.816 16.8739 15.3414 17.523 15.3414ZM6.47702 15.3414C7.12613 15.3414 7.65154 14.816 7.65154 14.1669V11.5161C7.65154 10.867 7.12613 10.3416 6.47702 10.3416C5.82791 10.3416 5.3025 10.867 5.3025 11.5161V14.1669C5.3025 14.816 5.82791 15.3414 6.47702 15.3414ZM17.9158 9.54922L19.5393 6.73711C19.6457 6.5529 19.5824 6.31688 19.3982 6.21051C19.2141 6.10414 18.978 6.16738 18.8717 6.3516L17.218 9.21586C15.7533 8.54754 14.12 8.16914 12.4082 8.16914C10.6965 8.16914 9.0631 8.54754 7.59837 9.21586L5.94462 6.3516C5.83825 6.16738 5.60223 6.10414 5.41812 6.21051C5.23391 6.31688 5.17066 6.5529 5.27703 6.73711L6.90056 9.54922C4.05374 11.0805 2.11572 14.055 2.11572 17.4789H22.7001C22.7001 14.055 20.7629 11.0805 17.9158 9.54922Z" />
                                </svg>
                            </div>
                            <h3 className="font-bold text-dark dark:text-white text-lg">Android Details</h3>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">Latest Version Name</label>
                                <input
                                    type="text"
                                    name="android_latest_version"
                                    value={formData.android_latest_version}
                                    onChange={handleChange}
                                    placeholder="e.g. 1.0.17"
                                    className="w-full rounded-lg border border-stroke bg-white px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">Minimum Allowed Version</label>
                                <input
                                    type="text"
                                    name="android_min_version"
                                    value={formData.android_min_version}
                                    onChange={handleChange}
                                    placeholder="e.g. 1.0.15"
                                    className="w-full rounded-lg border border-stroke bg-white px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">Play Store URL</label>
                                <input
                                    type="text"
                                    name="play_store_url"
                                    value={formData.play_store_url}
                                    onChange={handleChange}
                                    placeholder="https://play.google.com/store/apps/details?id=..."
                                    className="w-full rounded-lg border border-stroke bg-white px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                                />
                            </div>
                        </div>
                    </div>

                    {/* iOS Settings Card */}
                    <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark p-6">
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-stroke dark:border-strokedark">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-dark/10 text-dark dark:bg-white/10 dark:text-white">
                                <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.1 2.48-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.31-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.24-1.99 1.1-3.15-1.02.04-2.26.67-2.99 1.54-.64.73-1.21 1.92-1.06 3.06 1.12.09 2.24-.62 2.95-1.45z" />
                                </svg>
                            </div>
                            <h3 className="font-bold text-dark dark:text-white text-lg">iOS Details</h3>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">Latest Version Name</label>
                                <input
                                    type="text"
                                    name="ios_latest_version"
                                    value={formData.ios_latest_version}
                                    onChange={handleChange}
                                    placeholder="e.g. 1.0.17"
                                    className="w-full rounded-lg border border-stroke bg-white px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">Minimum Allowed Version</label>
                                <input
                                    type="text"
                                    name="ios_min_version"
                                    value={formData.ios_min_version}
                                    onChange={handleChange}
                                    placeholder="e.g. 1.0.15"
                                    className="w-full rounded-lg border border-stroke bg-white px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                                />
                            </div>
                            <div>
                                <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">App Store URL</label>
                                <input
                                    type="text"
                                    name="app_store_url"
                                    value={formData.app_store_url}
                                    onChange={handleChange}
                                    placeholder="https://apps.apple.com/app/id..."
                                    className="w-full rounded-lg border border-stroke bg-white px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Global Enforcement Card */}
                <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark p-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red/10 text-red">
                                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="font-bold text-dark dark:text-white text-lg">Force Update Enforcement</h3>
                                <p className="text-sm text-dark-5">If enabled, users on any version below the minimum allowed will be blocked until they update.</p>
                            </div>
                        </div>

                        <label className="relative inline-flex cursor-pointer items-center">
                            <input
                                type="checkbox"
                                name="is_force_update_enabled"
                                className="sr-only"
                                checked={formData.is_force_update_enabled}
                                onChange={handleChange}
                            />
                            <div className={`h-8 w-14 rounded-full transition-colors duration-200 ease-in-out ${formData.is_force_update_enabled ? 'bg-red' : 'bg-gray-3 dark:bg-dark-2'}`}>
                                <div className={`mt-1 ml-1 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${formData.is_force_update_enabled ? 'translate-x-6' : 'translate-x-0'}`} />
                            </div>
                        </label>
                    </div>
                </div>

                <div className="flex justify-end pt-4">
                    <button
                        type="submit"
                        disabled={isSaving}
                        className={`inline-flex items-center justify-center rounded-lg bg-primary px-10 py-3.5 text-center font-medium text-white hover:bg-opacity-90 lg:px-8 xl:px-10 ${isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                        {isSaving ? (
                            <>
                                <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-r-transparent"></span>
                                Saving Changes...
                            </>
                        ) : 'Save Configuration'}
                    </button>
                </div>
            </form>

            {/* History Table */}
            <div className="mt-8 rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark p-6">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h3 className="font-bold text-dark dark:text-white text-lg">📜 Version Update History</h3>
                        <p className="text-sm text-dark-5 mt-1">Recently pushed updates to the system.</p>
                    </div>
                    {loadingHistory && <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-r-transparent"></div>}
                </div>

                <div className="max-w-full overflow-x-auto">
                    <table className="w-full table-auto">
                        <thead>
                            <tr className="bg-gray-2 text-left dark:bg-dark-2">
                                <th className="px-4 py-4 font-medium text-dark dark:text-white text-sm">Date & Time</th>
                                <th className="px-4 py-4 font-medium text-dark dark:text-white text-sm">Target (A/I)</th>
                                <th className="px-4 py-4 font-medium text-dark dark:text-white text-sm">Min Allowed (A/I)</th>
                                <th className="px-4 py-4 font-medium text-dark dark:text-white text-sm">Enforced?</th>
                            </tr>
                        </thead>
                        <tbody>
                            {history.length > 0 ? (
                                history.map((h) => (
                                    <tr key={h.history_id} className="border-b border-stroke dark:border-strokedark transition-colors hover:bg-gray-1 dark:hover:bg-dark-3">
                                        <td className="px-4 py-4">
                                            <p className="text-sm text-dark dark:text-white font-medium">
                                                {new Date(h.created_at).toLocaleDateString()}
                                            </p>
                                            <p className="text-xs text-dark-5">
                                                {new Date(h.created_at).toLocaleTimeString()}
                                            </p>
                                        </td>
                                        <td className="px-4 py-4">
                                            <div className="flex flex-col gap-1">
                                                <span className="text-xs font-bold text-green">A: {h.android_latest_version}</span>
                                                <span className="text-xs font-bold text-blue-500">I: {h.ios_latest_version}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4">
                                            <div className="flex flex-col gap-1">
                                                <span className="text-xs text-dark-5">A: {h.android_min_version}</span>
                                                <span className="text-xs text-dark-5">I: {h.ios_min_version}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4">
                                            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${h.is_force_update_enabled ? 'bg-red/10 text-red' : 'bg-gray-3/10 text-dark-5'}`}>
                                                {h.is_force_update_enabled ? 'FORCE' : 'SOFT'}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={4} className="py-8 text-center text-dark-5">No update history found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    );
}

