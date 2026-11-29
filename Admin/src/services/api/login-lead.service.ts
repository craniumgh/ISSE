import { apiClient } from "./client";
import { API_ENDPOINTS } from "./config";

export type LoginLeadSource = "email" | "mobile";

export interface LoginLead {
  lead_id: number;
  user_id: number | null;
  email: string | null;
  mobile_number: string | null;
  source: LoginLeadSource;
  lead_reason: string;
  account_status: string | null;
  full_name: string | null;
  profile_completed: 0 | 1;
  preferences_completed: 0 | 1;
  has_active_subscription: 0 | 1;
  language: string | null;
  attempt_count: number;
  first_attempt_at: string;
  last_attempt_at: string;
  created_at: string;
  updated_at: string;
}

export interface LoginLeadStats {
  total_leads: number;
  today_leads: number;
  email_leads: number;
  mobile_leads: number;
  missing_subscription_leads: number;
  incomplete_profile_leads: number;
}

export interface LoginLeadPagination {
  total_items: number;
  current_page: number;
  total_pages: number;
  limit: number;
}

export interface LoginLeadListResponse {
  leads: LoginLead[];
  pagination: LoginLeadPagination;
  stats: LoginLeadStats;
}

export interface LoginLeadFilters {
  page?: number;
  limit?: number;
  q?: string;
  source?: "all" | LoginLeadSource;
  reason?: string;
  status?: string;
}

export const loginLeadService = {
  getLoginLeads: async (filters: LoginLeadFilters = {}) => {
    return apiClient.get<LoginLeadListResponse>(API_ENDPOINTS.LOGIN_LEADS, filters);
  },
};
