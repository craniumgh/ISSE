'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { settingsService } from '@/services/api/settings.service';
import { PermissionGate } from '@/components/Auth/PermissionGate';
import { useToast } from '@/hooks/useToast';
import { Toast } from '@/components/ui/Toast';
import { FiSave, FiCpu, FiZap, FiActivity, FiEye, FiEyeOff } from 'react-icons/fi';
import { SiGooglecloud, SiOpenai } from 'react-icons/si';

export default function AIManagementPage() {
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    ai_gemini_api_key: '',
    ai_openai_api_key: '',
    ai_active_provider: 'gemini' as 'gemini' | 'openai'
  });
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showOpenAIKey, setShowOpenAIKey] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await settingsService.getAISettings();
      if (response.success && response.data) {
        setSettings({
          ai_gemini_api_key: response.data.ai_gemini_api_key || '',
          ai_openai_api_key: response.data.ai_openai_api_key || '',
          ai_active_provider: response.data.ai_active_provider || 'gemini'
        });
      }
    } catch (error: any) {
      showError(error.message || 'Failed to fetch AI settings');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const response = await settingsService.updateAISettings(settings);
      if (response.success) {
        showSuccess('AI Configuration updated successfully');
      } else {
        showError(response.message || 'Failed to update settings');
      }
    } catch (error: any) {
      showError(error.message || 'An error occurred during save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
      </div>
    );
  }

  return (
    <PermissionGate permission="manage_system_settings">
      <Breadcrumb pageName="🤖 AI API Management" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Gemini Configuration */}
        <div className="rounded-[10px] bg-white p-7 shadow-1 dark:bg-gray-dark dark:shadow-card">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-light-6 text-blue dark:bg-blue/20">
                <SiGooglecloud size={24} />
              </div>
              <div>
                <h3 className="text-xl font-bold text-dark dark:text-white">Gemini AI</h3>
                <p className="text-sm text-dark-5 dark:text-dark-6">Google's most capable AI model</p>
              </div>
            </div>
            <div className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${settings.ai_active_provider === 'gemini' ? 'bg-green-light-6 text-green' : 'bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6'}`}>
              <FiActivity /> {settings.ai_active_provider === 'gemini' ? 'Active' : 'Inactive'}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-2.5 block font-medium text-dark dark:text-white">
                Gemini API Key
              </label>
              <div className="relative">
                <input
                  type={showGeminiKey ? "text" : "password"}
                  placeholder="Enter your Gemini API Key"
                  value={settings.ai_gemini_api_key}
                  onChange={(e) => setSettings({ ...settings, ai_gemini_api_key: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-3 pl-6 pr-12 text-dark outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey(!showGeminiKey)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-dark-5 hover:text-primary dark:text-dark-6 dark:hover:text-primary"
                  aria-label={showGeminiKey ? "Hide key" : "Show key"}
                >
                  {showGeminiKey ? <FiEyeOff size={20} /> : <FiEye size={20} />}
                </button>
              </div>
              <p className="mt-2 text-xs text-dark-5">
                Required for AI Matching and Kundli Analysis.
              </p>
            </div>

            <button
              onClick={() => setSettings({ ...settings, ai_active_provider: 'gemini' })}
              className={`flex w-full items-center justify-center gap-2 rounded-lg py-3 px-4 transition-all ${
                settings.ai_active_provider === 'gemini'
                  ? 'bg-primary text-white cursor-default'
                  : 'bg-gray-2 text-dark hover:bg-gray-3 dark:bg-dark-3 dark:text-white'
              }`}
              disabled={settings.ai_active_provider === 'gemini'}
            >
              {settings.ai_active_provider === 'gemini' ? 'Currently Active Provider' : 'Set as Active Provider'}
            </button>
          </div>
        </div>

        {/* ChatGPT Configuration */}
        <div className="rounded-[10px] bg-white p-7 shadow-1 dark:bg-gray-dark dark:shadow-card">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-green-light-6 text-green dark:bg-green/20">
                <SiOpenai size={24} />
              </div>
              <div>
                <h3 className="text-xl font-bold text-dark dark:text-white">OpenAI (ChatGPT)</h3>
                <p className="text-sm text-dark-5 dark:text-dark-6">Advanced LLM by OpenAI</p>
              </div>
            </div>
            <div className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${settings.ai_active_provider === 'openai' ? 'bg-green-light-6 text-green' : 'bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6'}`}>
              <FiActivity /> {settings.ai_active_provider === 'openai' ? 'Active' : 'Inactive'}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-2.5 block font-medium text-dark dark:text-white">
                OpenAI API Key
              </label>
              <div className="relative">
                <input
                  type={showOpenAIKey ? "text" : "password"}
                  placeholder="Enter your OpenAI API Key"
                  value={settings.ai_openai_api_key}
                  onChange={(e) => setSettings({ ...settings, ai_openai_api_key: e.target.value })}
                  className="w-full rounded-lg border border-stroke bg-transparent py-3 pl-6 pr-12 text-dark outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowOpenAIKey(!showOpenAIKey)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-dark-5 hover:text-primary dark:text-dark-6 dark:hover:text-primary"
                  aria-label={showOpenAIKey ? "Hide key" : "Show key"}
                >
                  {showOpenAIKey ? <FiEyeOff size={20} /> : <FiEye size={20} />}
                </button>
              </div>
              <p className="mt-2 text-xs text-dark-5">
                Used as an alternative for AI-driven features.
              </p>
            </div>

            <button
              onClick={() => setSettings({ ...settings, ai_active_provider: 'openai' })}
              className={`flex w-full items-center justify-center gap-2 rounded-lg py-3 px-4 transition-all ${
                settings.ai_active_provider === 'openai'
                  ? 'bg-primary text-white cursor-default'
                  : 'bg-gray-2 text-dark hover:bg-gray-3 dark:bg-dark-3 dark:text-white'
              }`}
              disabled={settings.ai_active_provider === 'openai'}
            >
              {settings.ai_active_provider === 'openai' ? 'Currently Active Provider' : 'Set as Active Provider'}
            </button>
          </div>
        </div>
      </div>

      {/* Global Actions */}
      <div className="mt-8 flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 rounded-lg bg-primary px-10 py-4 font-bold text-white transition-all hover:bg-opacity-90 disabled:bg-opacity-50"
        >
          {saving ? (
            <>
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-solid border-white border-r-transparent"></div>
              Saving Changes...
            </>
          ) : (
            <>
              <FiSave /> Save AI Configuration
            </>
          )}
        </button>
      </div>

      {/* Info Section */}
      <div className="mt-8 rounded-[10px] bg-blue-light-7 p-6 border-l-4 border-blue dark:bg-blue/10">
        <div className="flex gap-4">
          <div className="text-blue">
            <FiZap size={24} />
          </div>
          <div>
            <h4 className="mb-2 font-bold text-dark dark:text-white">Configuration Note</h4>
            <ul className="list-disc pl-5 text-sm text-dark-5 dark:text-dark-6 space-y-1">
              <li>Changes take effect immediately across all platform features.</li>
              <li>Ensure your API keys have sufficient quota/credits to prevent service interruption.</li>
              <li>The "Active Provider" determines which engine is used for generating matches and analyzing profiles.</li>
              <li>Currency settings for matches are currently handled within individual subscription plans.</li>
            </ul>
          </div>
        </div>
      </div>
      {/* Toast Notification */}
      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={hideToast}
      />
    </PermissionGate>
  );
}
