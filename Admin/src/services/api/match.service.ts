import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse, API_CONFIG } from "./config";

// Types
import { Match, UserForMatch } from "@/types/match";
import { UserManualMatch } from "@/types/manual-match";
export type { Match, UserManualMatch, UserForMatch };

export interface MutualMatch {
  mutual_match_id: number;
  user1_id: number;
  user2_id: number;
  user1_email: string;
  user2_email: string;
  user1_name: string;
  user2_name: string;
  matched_at: string;
  chat_enabled: boolean;
  chat_started: number;
  last_message_at: string | null;
  user1_profile_pic?: string | null;
  user2_profile_pic?: string | null;
}

export interface MatchDetails {
  match: {
    match_id: number;
    user_id: number;
    matched_user_id: number;
    match_date: string;
    match_day: string;
    batch_number: number;
    compatibility_score: number;
    combined_score: number;
    match_factors: {
      age_match: boolean;
      religion_match: boolean;
      city_match?: boolean;
      education_match?: boolean;
      relaxation_tier?: number;
      tier_penalty?: number;
      minimum_score_required?: number;
      score_passed_minimum?: boolean;
      failed_strict_fields?: string[];
      relaxed_fields?: string[];
      controlled_fallback_checks?: Record<string, boolean>;
    };
    match_status: string;
    created_at: string;
  };
  user1: {
    user_id: number;
    email: string;
    mobile_number: string;
    profile: {
      full_name: string;
      age: number;
      city: string;
      gender?: string;
      religion?: string;
      community?: string;
      profession?: string;
      highest_education?: string;
    };
  };
  user2: {
    user_id: number;
    email: string;
    mobile_number: string;
    profile: {
      full_name: string;
      age: number;
      city: string;
      gender?: string;
      religion?: string;
      community?: string;
      profession?: string;
      highest_education?: string;
    };
  };
  actions: Array<{
    action_id: number;
    match_id: number;
    user_id: number;
    action_type: string;
    created_at: string;
  }>;
}

export interface MatchStatistics {
  total_matches: number;
  total_mutual_matches: number;
  total_likes: number;
  total_dislikes: number;
  average_compatibility_score: string;
  matches_by_status: Array<{
    match_status: string;
    count: number;
  }>;
  matches_by_day: Array<{
    match_day: string;
    count: number;
  }>;
  recent_batches: Array<{
    batch_number: number;
    count: number;
    match_date: string;
  }>;
  date_range: {
    start_date: string;
    end_date: string;
  };
}

export interface MatchLog {
  match_id: number;
  user_id: number;
  matched_user_id: number;
  match_date: string;
  match_day: string;
  batch_number: number;
  compatibility_score: number;
  combined_score: number;
  match_status: string;
  created_at: string;
  user_email: string;
  matched_user_email: string;
  user_name: string;
  matched_user_name: string;
}

export interface MatchFilters {
  user_id?: number;
  match_date?: string;
  match_day?: string;
  match_status?: string;
  batch_number?: number;
  limit?: number;
  offset?: number;
}

export interface MutualMatchFilters {
  limit?: number;
  offset?: number;
  start_date?: string;
  end_date?: string;
}

export interface MatchLogFilters {
  batch_number?: number;
  match_date?: string;
  limit?: number;
  offset?: number;
}

export interface StatisticsFilters {
  start_date?: string;
  end_date?: string;
  batch_number?: number;
  user_id?: number;
}

// Manual Match Types


// Match Action Types
export interface MatchAction {
  action_id: number;
  match_id: number;
  user_id: number;
  matched_user_id: number;
  action_type: string;
  action_date: string;
  reject_reason: string | null;
  match_date: string;
  match_day: string;
  compatibility_score: string;
  combined_score: string;
  action_taker_email: string;
  action_taker_mobile: string;
  action_taker_name: string;
  action_taker_age: number | null;
  action_taker_city: string;
  action_taker_photo: string | null;
  recipient_email: string;
  recipient_mobile: string;
  recipient_name: string;
  recipient_age: number | null;
  recipient_city: string;
  recipient_photo: string | null;
  recipient_response: string | null;
  recipient_response_date: string | null;
  mutual_match_id: number | null;
}

export interface MatchActionsData {
  total: number;
  limit: number;
  offset: number;
  filters: Record<string, any>;
  actions: MatchAction[];
}

export interface MatchActionsFilters {
  user_id?: number;
  matched_user_id?: number;
  action_type?: string;
  batch_number?: number;
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

// Manual Match Action Types
export interface UserManualMatchAction {
  action_id: number;
  manual_match_id: number;
  user_id: number;
  matched_user_id: number;
  action_type: string;
  action_date: string;
  match_date: string;
  admin_note: string | null;
  action_taker_email: string;
  action_taker_mobile: string;
  action_taker_name: string;
  action_taker_age: number | null;
  action_taker_city: string;
  action_taker_photo: string | null;
  recipient_email: string;
  recipient_mobile: string;
  recipient_name: string;
  recipient_age: number | null;
  recipient_city: string;
  recipient_photo: string | null;
  recipient_response: string | null;
  recipient_response_date: string | null;
  mutual_match_id: number | null;
}

export interface UserManualMatchActionsData {
  total: number;
  limit: number;
  offset: number;
  filters: Record<string, any>;
  actions: UserManualMatchAction[];
}

export interface UserManualMatchActionsFilters {
  user_id?: number;
  matched_user_id?: number;
  action_type?: string;
  batch_number?: number;
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

// Search Action Types (Manual Search)
export interface SearchAction {
  action_id: number;
  user_id: number;
  matched_id: number;
  action_type: string;
  action_date: string;
  action_taker_email: string;
  action_taker_mobile: string;
  action_taker_name: string;
  action_taker_age: number | null;
  action_taker_city: string;
  action_taker_photo: string | null;
  recipient_email: string;
  recipient_mobile: string;
  recipient_name: string;
  recipient_age: number | null;
  recipient_city: string;
  recipient_photo: string | null;
  recipient_response: string | null;
  recipient_response_date: string | null;
  mutual_match_id: number | null;
}

export interface SearchActionsData {
  total: number;
  limit: number;
  offset: number;
  filters: Record<string, any>;
  actions: SearchAction[];
}

export interface SearchActionsFilters {
  user_id?: number;
  matched_id?: number;
  action_type?: string;
  action_date?: string;
  batch_number?: number;
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

// Chat Types
export interface ChatMessage {
  message_id: number;
  mutual_match_id: number;
  sender_id: number;
  receiver_id: number;
  message_type: string;
  message_text: string;
  media_url: string | null;
  is_read: number;
  read_at: string | null;
  is_deleted_by_sender: number;
  is_deleted_by_receiver: number;
  sent_at: string;
  sender_name: string;
  receiver_name: string;
  sender_photo: string | null;
  receiver_photo: string | null;
}

export interface ChatData {
  mutual_match: {
    mutual_match_id: number;
    user1_id: number;
    user2_id: number;
    matched_at: string;
    match_status: string;
    chat_started: number;
    first_message_at: string | null;
    last_message_at: string | null;
  };
  total: number;
  limit: number;
  offset: number;
  messages: ChatMessage[];
}

// Match Management Service
export const matchService = {
  // Get all matches with filters
  getMatches: async (filters?: MatchFilters): Promise<ApiResponse<{
    total: number;
    limit: number;
    offset: number;
    matches: Match[];
  }>> => {
    return await apiClient.get(API_ENDPOINTS.MATCHES_LIST, filters);
  },

  // Get mutual matches
  getMutualMatches: async (filters?: MutualMatchFilters): Promise<ApiResponse<{
    total: number;
    limit: number;
    offset: number;
    matches: MutualMatch[];
  }>> => {
    return await apiClient.get(API_ENDPOINTS.MATCHES_MUTUAL, filters);
  },

  // Get match details
  getMatchDetails: async (matchId: number): Promise<ApiResponse<MatchDetails>> => {
    return await apiClient.get(API_ENDPOINTS.MATCH_DETAILS(matchId));
  },

  // Get match statistics
  getMatchStatistics: async (filters?: StatisticsFilters): Promise<ApiResponse<MatchStatistics>> => {
    return await apiClient.get(API_ENDPOINTS.MATCHES_STATISTICS, filters);
  },

  // Get match logs
  getMatchLogs: async (filters?: MatchLogFilters): Promise<ApiResponse<{
    total: number;
    logs: MatchLog[];
  }>> => {
    return await apiClient.get(API_ENDPOINTS.MATCHES_LOGS, filters);
  },
  // Get users available for matching
  getUsersForMatches: async (): Promise<ApiResponse<any[]>> => {
    return await apiClient.get('/admin/users/for-matches');
  },

  // Add a new AI match manually
  addMatch: async (data: { user_id: number; matched_user_id: number }): Promise<ApiResponse<any>> => {
    return await apiClient.post('/admin/matches/ai/add', data);
  },

  // Delete an AI match
  deleteMatch: async (matchId: number): Promise<ApiResponse<any>> => {
    return await apiClient.delete(`/admin/matches/ai/${matchId}`);
  },

  // Manual Match Management
  // Get manual matches for a specific user (GET)
  getUserManualMatchesByUser: async (userId: number): Promise<ApiResponse<UserManualMatch[]>> => {
    return await apiClient.get(`/admin/matches/manual/user/${userId}`);
  },

  // Create manual match for a specific user (POST)
  createUserManualMatchForUser: async (userId: number, data: { matched_user_id: number }): Promise<ApiResponse<any>> => {
    return await apiClient.post(`/admin/matches/manual/user/${userId}`, data);
  },

  // Create a manual match
  createUserManualMatch: async (data: { user_id: number; matched_user_id: number; admin_note?: string }): Promise<ApiResponse<any>> => {
    return await apiClient.post('/admin/matches/manual', data);
  },

  // Delete a manual match
  deleteUserManualMatch: async (manualMatchId: number, data: { user_id: number; matched_user_id: number }): Promise<ApiResponse<any>> => {
    // Since apiClient.delete doesn't support body, we'll use fetch directly through the request method
    const endpoint = `/admin/matches/manual/${manualMatchId}`;
    const token = typeof window !== 'undefined' ? (localStorage.getItem('admin_token') || localStorage.getItem('token')) : null;

    const response = await fetch(`${apiClient['baseURL']}${endpoint}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify(data)
    });

    return await response.json();
  },

  // Get match actions
  getMatchActions: async (filters?: MatchActionsFilters): Promise<ApiResponse<MatchActionsData>> => {
    return await apiClient.get(API_ENDPOINTS.MATCHES_ACTIONS, filters);
  },

  // Get manual match actions
  getUserManualMatchActions: async (filters?: UserManualMatchActionsFilters): Promise<ApiResponse<UserManualMatchActionsData>> => {
    return await apiClient.get(API_ENDPOINTS.MATCHES_MANUAL_ACTIONS, filters);
  },

  // Get search actions (manual search)
  getSearchActions: async (filters?: SearchActionsFilters): Promise<ApiResponse<SearchActionsData>> => {
    return await apiClient.get(API_ENDPOINTS.MATCHES_SEARCH_ACTIONS, filters);
  },

  // Get chat messages for a mutual match
  getMutualMatchChats: async (mutualMatchId: number, params?: { limit?: number; offset?: number }): Promise<ApiResponse<ChatData>> => {
    return await apiClient.get(`/admin/matches/mutual/${mutualMatchId}/chats`, params);
  },

  // Trigger AI match generation manually
  triggerAiMatchGeneration: async (userId?: number): Promise<ApiResponse<{ jobStarted: boolean }>> => {
    return await apiClient.post(API_ENDPOINTS.MATCHES_AI_TRIGGER, userId ? { user_id: userId } : {});
  },

  // Get current AI match generation background job status
  getAiMatchStatus: async (): Promise<ApiResponse<{
    status: 'idle' | 'running' | 'completed' | 'failed';
    userId: number | null;
    total: number;
    processed: number;
    percentage: number;
    message: string;
    startedAt: string | null;
    completedAt: string | null;
    error: string | null;
  }>> => {
    return await apiClient.get('/admin/matches/ai-status');
  },

  // Simulate AI matching process for a user
  simulateAiMatching: async (userId: number, settings?: any): Promise<ApiResponse<{
    total_eligible: number;
    filtered_results: number;
    tier_counts: {
      tier1: number;
      tier2: number;
      tier3: number;
      tier4: number;
    };
    matches: Array<{
      user_id: number;
      full_name: string;
      profile_pic: string | null;
      age: number;
      city: string;
      lifestyle_score: number;
      personality_score: number;
      kundli_score: number;
      combined_score: number;
      relaxation_tier: number;
      match_factors: any;
    }>;
  }>> => {
    return await apiClient.post('/admin/matches/ai-simulate', { user_id: userId, settings: settings || {} });
  },

  // Download compatibility report CSV securely using authentication headers
  downloadCompatibilityReport: async (): Promise<void> => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('admin_token') || localStorage.getItem('token')) : null;
    const url = `${API_CONFIG.BASE_URL}/admin/reports/compatibility/download`;

    if (typeof window !== 'undefined') {
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const blob = await response.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `compatibility_report_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(downloadUrl);
      } catch (err) {
        console.error("Failed to download compatibility report:", err);
        throw err;
      }
    }
  },

  // Get compatibility report preview JSON data
  getCompatibilityReport: async (): Promise<ApiResponse<any[]>> => {
    return await apiClient.get('/admin/reports/compatibility/download', { json: 'true' });
  },

  // Get unified match history for a user
  getUserMatchHistory: async (userId: number): Promise<ApiResponse<UserMatchHistoryResponse>> => {
    return await apiClient.get(`/admin/matches/history/${userId}`);
  },
};

export interface MatchHistoryItem {
  id: number;
  type: 'ai' | 'manual';
  match_date: string;
  match_day: string | null;
  batch_number: number | null;
  batch_id: string | null;
  compatibility_score: number | null;
  combined_score: number | null;
  current_status: string;
  matched_user_id: number;
  matched_user_name: string;
  matched_user_gender: string;
  matched_user_city: string;
  matched_user_religion: string;
  matched_user_community: string;
  matched_user_age: number | null;
  matched_user_profile_pic: string | null;
  user_action: string | null;
  action_time: string | null;
  created_at: string;
}

export interface UserMatchHistoryResponse {
  user: {
    user_id: number;
    email: string;
    mobile_number: string;
    full_name: string;
    city: string;
    gender: string;
    religion?: string;
    community?: string;
    primary_photo: string | null;
  };
  matches: MatchHistoryItem[];
}
