'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { settingsService, SystemSetting } from '@/services/api';
import { useToast } from '@/hooks/useToast';

export default function FeatureControlPage() {
    const [settings, setSettings] = useState<SystemSetting[]>([]);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState<string | null>(null);
    const { showSuccess, showError } = useToast();

    const fetchSettings = async () => {
        try {
            setLoading(true);
            const response = await settingsService.getAllSettings();
            if (response.success && response.data) {
                setSettings(response.data);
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

    const handleToggle = async (key: string, newValue: string) => {
        try {
            setUpdating(key);
            const response = await settingsService.updateSetting(key, newValue);

            if (response.success) {
                showSuccess(`Feature updated successfully`);
                // Update local state robustly
                setSettings(prev => {
                    const exists = prev.some(s => s.setting_key === key);
                    if (exists) {
                        return prev.map(s => s.setting_key === key ? { ...s, setting_value: newValue } : s);
                    } else {
                        // If it somehow wasn't in the list, add it
                        return [...prev, {
                            setting_id: Date.now(), // temporary ID
                            setting_key: key,
                            setting_value: newValue,
                            description: 'Auto-added setting',
                            updated_at: new Date().toISOString()
                        }];
                    }
                });
            }
        } catch (error: any) {
            showError(error);
        } finally {
            setUpdating(null);
        }
    };

    const isManualSearchEnabled = settings.find(s => s.setting_key === 'is_manual_search_enabled')?.setting_value === '1';

    return (
        <>
            <Breadcrumb pageName="⚙️ Feature Controls" />

            <div className="mb-6">
                <h2 className="text-xl font-bold text-dark dark:text-white">Global Feature Management</h2>
                <p className="text-dark-5 mt-1">Enable or disable core application features dynamically.</p>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Manual Search Toggle Card */}
                    <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark dark:shadow-card border border-stroke dark:border-strokedark">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                </div>
                                <h3 className="font-bold text-dark dark:text-white text-lg">Manual Search</h3>
                            </div>

                            {/* Modern Toggle Switch */}
                            <label className="relative inline-flex cursor-pointer items-center">
                                <input
                                    type="checkbox"
                                    className="sr-only"
                                    checked={isManualSearchEnabled}
                                    onChange={(e) => handleToggle('is_manual_search_enabled', e.target.checked ? '1' : '0')}
                                    disabled={updating === 'is_manual_search_enabled'}
                                />
                                <div className={`h-7 w-12 rounded-full transition-colors duration-200 ease-in-out ${isManualSearchEnabled ? 'bg-primary' : 'bg-gray-3 dark:bg-dark-2'}`}>
                                    <div className={`mt-1 ml-1 h-5 w-5 rounded-full bg-white transition-transform duration-200 ease-in-out ${isManualSearchEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                                </div>
                            </label>
                        </div>

                        <p className="text-sm text-dark-5 leading-relaxed">
                            Controls whether users can manually search for profiles and send interests outside of their automated AI-generated matches.
                        </p>

                        <div className="mt-6 flex items-center justify-between pt-4 border-t border-stroke dark:border-strokedark">
                            <span className="text-xs font-medium text-dark-6">Status:</span>
                            <span className={`text-xs font-black uppercase ${isManualSearchEnabled ? 'text-green' : 'text-red'}`}>
                                {isManualSearchEnabled ? '● Enabled' : '○ Disabled'}
                            </span>
                        </div>
                    </div>

                    {/* Additional features can be added here easily */}
                </div>
            )}
        </>
    );
}
