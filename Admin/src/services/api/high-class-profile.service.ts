import { apiClient } from "./client";
import { API_CONFIG, API_ENDPOINTS, ApiResponse } from "./config";

export type HighClassTier = "high_class" | "elite";
export type HighClassGender = "male" | "female" | "other";
export type HighClassSort = "score_desc" | "income_desc" | "newest" | "recently_scored" | "stale_first";

export interface HighClassScoreSettings {
  min_score: number;
  min_income_lpa: number;
  elite_score: number;
  elite_income_lpa: number;
  stale_after_hours: number;
  weights: HighClassFactorScores;
}

export interface HighClassFactorScores {
  income: number;
  profession: number;
  education: number;
  verification: number;
  quality: number;
  age: number;
}

export interface HighClassProfileSummary {
  user_id: number;
  email: string | null;
  mobile_number: string | null;
  account_status: string;
  full_name: string;
  nickname: string | null;
  age: number | null;
  gender: HighClassGender | null;
  city: string | null;
  state: string | null;
  country: string | null;
  highest_education: string | null;
  profession: string | null;
  annual_income: string | null;
  family_type: string | null;
  family_values: string | null;
  profile_visibility: string | null;
  subscription_status: string | null;
  primary_photo_url: string | null;
  score: number;
  tier: HighClassTier;
  income_lpa_min: number | null;
  income_lpa_max: number | null;
  factor_scores: HighClassFactorScores;
  reasons: string[];
  weak_factors: string[];
  settings_snapshot: HighClassScoreSettings;
  source_updated_at: string | null;
  is_stale: boolean;
  calculated_at: string;
  last_login: string | null;
  created_at: string;
}

export interface HighClassProfileDetails extends HighClassProfileSummary {
  profile: {
    full_name: string | null;
    nickname: string | null;
    date_of_birth: string | null;
    age: number | null;
    gender: HighClassGender | null;
    marital_status: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    highest_education: string | null;
    education_details: string | null;
    profession: string | null;
    occupation_details: string | null;
    annual_income: string | null;
    family_type: string | null;
    family_values: string | null;
    about_me: string | null;
    profile_visibility: string | null;
    profile_views: number | null;
  };
  completion: {
    profile_completed: boolean;
    preferences_completed: boolean;
    is_id_verified: boolean;
    photo_count: number;
  };
  photos: Array<{
    photo_id: number;
    user_id: number;
    photo_url: string | null;
    is_primary: 0 | 1;
    is_verified: 0 | 1;
    display_order: number;
    upload_date: string;
  }>;
  documents: Array<{
    document_id: number;
    user_id: number;
    document_type: string;
    verification_status: string;
    verified_at: string | null;
    uploaded_at: string;
  }>;
  history: Array<{
    history_id: number;
    user_id: number;
    old_score: number | null;
    new_score: number;
    old_tier: string | null;
    new_tier: string;
    changed_reasons: string[];
    calculated_by: number | null;
    created_at: string;
  }>;
}

export interface HighClassPagination {
  total_items: number;
  current_page: number;
  total_pages: number;
  limit: number;
}

export interface HighClassStats {
  scored_profiles: number;
  qualified_profiles: number;
  elite_profiles: number;
  high_class_profiles: number;
  stale_profiles: number;
  average_score: number;
  last_calculated_at: string | null;
}

export interface HighClassListResponse {
  profiles: HighClassProfileSummary[];
  pagination: HighClassPagination;
  stats: HighClassStats;
}

export interface HighClassFilters {
  page?: number;
  limit?: number;
  q?: string;
  city?: string;
  gender?: HighClassGender | "all";
  tier?: HighClassTier | "all";
  minScore?: number;
  minIncomeLpa?: number;
  stale?: boolean;
  sort?: HighClassSort;
}

export interface HighClassSettingsResponse {
  settings: HighClassScoreSettings;
  updated_by: number | null;
  updated_at: string | null;
}

export const PRIMARY_ELITE_ADMIN_EMAIL = "amitcarpenter198@gmail.com";

export const isPrimaryEliteAdmin = (email?: string | null) =>
  String(email || "").trim().toLowerCase() === PRIMARY_ELITE_ADMIN_EMAIL;

export const highClassProfileService = {
  getProfiles: async (filters: HighClassFilters = {}): Promise<ApiResponse<HighClassListResponse>> => {
    const cleanedFilters: Record<string, string | number | boolean> = {};

    Object.entries(filters).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "" || value === "all") return;
      cleanedFilters[key] = value;
    });

    return apiClient.get<HighClassListResponse>(API_ENDPOINTS.HIGH_CLASS_PROFILES, cleanedFilters);
  },

  getProfileDetails: async (userId: number): Promise<ApiResponse<HighClassProfileDetails>> => {
    return apiClient.get<HighClassProfileDetails>(API_ENDPOINTS.HIGH_CLASS_PROFILE_DETAILS(userId));
  },

  rebuildScores: async (limit = 10000): Promise<ApiResponse<{ processed: number }>> => {
    return apiClient.post<{ processed: number }>(API_ENDPOINTS.HIGH_CLASS_PROFILE_REBUILD_SCORES, { limit });
  },

  rebuildScoresBatch: async (limit = 5000, afterUserId = 0): Promise<ApiResponse<{
    processed: number;
    changed: number;
    after_user_id: number;
    next_after_user_id: number;
    has_more: boolean;
  }>> => {
    return apiClient.post(API_ENDPOINTS.HIGH_CLASS_PROFILE_REBUILD_SCORES, {
      limit,
      after_user_id: afterUserId,
    });
  },

  markStale: async (): Promise<ApiResponse<{ marked_stale: number }>> => {
    return apiClient.post(API_ENDPOINTS.HIGH_CLASS_PROFILE_MARK_STALE);
  },

  getSettings: async (): Promise<ApiResponse<HighClassSettingsResponse>> => {
    return apiClient.get<HighClassSettingsResponse>(API_ENDPOINTS.HIGH_CLASS_PROFILE_SETTINGS);
  },

  updateSettings: async (settings: HighClassScoreSettings): Promise<ApiResponse<HighClassScoreSettings>> => {
    return apiClient.put<HighClassScoreSettings>(API_ENDPOINTS.HIGH_CLASS_PROFILE_SETTINGS, settings);
  },

  downloadCsv: async (filters: HighClassFilters = {}): Promise<void> => {
    const cleanedFilters: Record<string, string | number | boolean> = {};
    Object.entries(filters).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "" || value === "all") return;
      cleanedFilters[key] = value;
    });

    const token = typeof window !== "undefined"
      ? localStorage.getItem("admin_token") || localStorage.getItem("token")
      : null;
    const queryString = new URLSearchParams(
      Object.entries(cleanedFilters).reduce((acc, [key, value]) => {
        acc[key] = String(value);
        return acc;
      }, {} as Record<string, string>)
    ).toString();
    const response = await fetch(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.HIGH_CLASS_PROFILE_EXPORT}${queryString ? `?${queryString}` : ""}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!response.ok) throw new Error("Failed to export high-class profiles");

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `high_class_profiles_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },
};
