import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

export interface SystemSetting {
    setting_id: number;
    setting_key: string;
    setting_value: string;
    description: string;
    updated_at: string;
}

export const settingsService = {
    // Get all system settings (Admin)
    getAllSettings: async (): Promise<ApiResponse<SystemSetting[]>> => {
        return await apiClient.get(API_ENDPOINTS.SETTINGS_LIST);
    },

    // Update a setting (Admin)
    updateSetting: async (key: string, value: string): Promise<ApiResponse> => {
        return await apiClient.put(API_ENDPOINTS.SETTING_UPDATE, { key, value });
    },

    // Toggle manual search (Admin)
    toggleManualSearch: async (enabled: boolean): Promise<ApiResponse> => {
        return await apiClient.post(API_ENDPOINTS.TOGGLE_MANUAL_SEARCH, { enabled });
    },

    // Update all app versions at once (Admin)
    updateAppVersions: async (data: any): Promise<ApiResponse> => {
        return await apiClient.put('/admin/settings/app-versions', data);
    },

    // Get version history (Admin)
    getVersionHistory: async (): Promise<ApiResponse<any[]>> => {
        return await apiClient.get('/admin/settings/version-history');
    },

    // Get manual search status (Public/Mobile)
    getManualSearchStatus: async (): Promise<ApiResponse<{ is_enabled: boolean }>> => {
        return await apiClient.get(API_ENDPOINTS.MANUAL_SEARCH_STATUS);
    },

    // Simulate Matching with proposed settings (Admin)
    simulateMatching: async (user_id: string | number, settings: any): Promise<ApiResponse<any>> => {
        return await apiClient.post('/admin/matches/ai-simulate', { user_id, settings });
    },

    // Get AI API settings
    getAISettings: async (): Promise<ApiResponse<any>> => {
        return await apiClient.get('/admin/settings/ai');
    },

    // Update AI API settings
    updateAISettings: async (data: {
        ai_gemini_api_key: string;
        ai_openai_api_key: string;
        ai_active_provider: 'gemini' | 'openai';
    }): Promise<ApiResponse> => {
        return await apiClient.put('/admin/settings/ai', data);
    },
};
