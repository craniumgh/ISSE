import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

export interface RevenueStat {
  label: string;
  revenue: number;
  subscription_count: number;
}

export interface PlanPerformance {
  plan_name: string;
  total_subscriptions: number;
  total_revenue: number;
  plan_price: number;
}

export interface Demographics {
  gender: { gender: string; count: number }[];
  cities: { city: string; count: number }[];
}

export interface RetentionData {
  summary: {
    total_approved_users: number;
    active_users_30d: number;
    inactive_users_30d: number;
  };
  trend: {
    month: string;
    new_signups: number;
    retained_from_this_month: number;
  }[];
}

export interface FunnelStep {
  step: string;
  count: number;
}

export interface InterestData {
  trends: { date: string; interest_count: number }[];
  top_cities: { city: string; count: number }[];
  sources: { source: string; count: number }[];
}

export interface HeatmapSeries {
  name: string;
  data: { x: string; y: number }[];
}

export interface MatchEfficiency {
  aggregate: {
    total_matches: number;
    interests_sent: number;
    mutual_matches: number;
    sent_rate: string;
    mutual_rate: string;
  };
  score_stats: { bracket: string; total: number; accepted: number }[];
}

export interface RevenueForecast {
  history: { month: string; revenue: number }[];
  forecast: { month: string; revenue: string; is_forecast: boolean }[];
  metrics: {
    avg_monthly: string;
    growth_rate: string;
  };
}

export interface ReportAnalytics {
  status: { status: string; count: number }[];
  types: { type: string; count: number }[];
  actions: { action_taken: string; count: number }[];
  trends: { date: string; count: number }[];
}

export interface AdminPerformance {
  approvals: { admin_name: string; approval_count: number }[];
  docTats: { admin_name: string; avg_tat_hours: number }[];
  manualMatches: { admin_name: string; total_matches: number; accepted_matches: number }[];
}

export interface VerificationTAT {
  docs: { document_type: string; avg_hours: number }[];
  profile_avg: number;
}

export interface DeviceInsights {
  platforms: { platform: string; count: number }[];
  activity: { platform: string; activity_count: number }[];
  models: { model: string; count: number }[];
  versions: { version: string; count: number }[];
  locations: { city: string; count: number }[];
  webSplit: { android_web: number; desktop_web: number; ios_web: number };
  pwaSplit: { android_pwa: number; ios_pwa: number; desktop_pwa: number; normal_web: number };
  browsers: { name: string; count: number }[];
  osList: { name: string; count: number }[];
}

export interface RenewalPrediction {
  upcoming: {
    expiring_7d: number;
    expiring_15d: number;
    expiring_30d: number;
  };
  planWise: { plan_name: string; count: number }[];
  renewal: {
    total_users_with_subs: number;
    renewed_users: number;
  };
}

export interface OnboardingSpeed {
  avg_total_hours: number;
  milestones: { activity_type: string; avg_hours_from_reg: number }[];
}

export interface SuccessPipeline {
  total_mutual: number;
  chat_started: number;
  contact_exchanged: number;
  avg_messages: number;
}

export interface MarketingROI {
  promos: { promo_code: string; usage_count: number; total_revenue: number; total_discount: number }[];
  referrals: { total_referrers: number; total_referred_users: number; successful_referrals: number };
  channelSplit: { channel: string; customer_count: number; revenue: number }[];
}

export interface AIMatchPerformance {
  ratio: { action_type: string; count: number }[];
  reasons: { reject_reason: string; count: number }[];
  accuracy: { score_range: string; accepts: number; rejects: number }[];
}

export interface DashboardSummary {
  total_users: number;
  active_users: number;
  total_revenue: number;
  subscriptions_last_24h: number;
}

export interface VerificationAnalytics {
    summary: {
      total_attempts: number;
      total_expense: number;
      aadhaar_attempts: number;
      aadhaar_expense: number;
      selfie_attempts: number;
      selfie_expense: number;
      success_count: number;
      failed_count: number;
    };
    trend: { date: string; expense: number; attempts: number }[];
    userRanking: { user_id: number; email: string; full_name: string; primary_photo?: string; attempts: number; expense: number }[];
}

export interface ProkeralaAnalytics {
  summary: {
    total_events: number;
    provider_requests: number;
    successful_events: number;
    failed_events: number;
    cache_hits: number;
    credits_estimated: number;
    avg_latency_ms: number;
    premium_report_intents: number;
  };
  daily: {
    date: string;
    provider_requests: number;
    failures: number;
    credits_estimated: number;
    premium_report_intents: number;
  }[];
  endpoints: {
    endpoint: string;
    events: number;
    failures: number;
    credits_estimated: number;
    avg_latency_ms: number;
  }[];
  conversion: {
    generated_advices: number;
    premium_report_intents: number;
    premium_report_conversion_rate: number;
  };
}

export const analyticsService = {
  getRevenue: async (interval: string = 'daily', startDate?: string, endDate?: string): Promise<ApiResponse<RevenueStat[]>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_REVENUE, { interval, startDate, endDate });
  },

  getPlans: async (startDate?: string, endDate?: string): Promise<ApiResponse<PlanPerformance[]>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_PLANS, { startDate, endDate });
  },

  getDemographics: async (): Promise<ApiResponse<Demographics>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_DEMOGRAPHICS);
  },

  getRetention: async (): Promise<ApiResponse<RetentionData>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_RETENTION);
  },

  getFunnel: async (): Promise<ApiResponse<FunnelStep[]>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_FUNNEL);
  },

  getInterests: async (): Promise<ApiResponse<InterestData>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_INTERESTS);
  },

  getHeatmap: async (): Promise<ApiResponse<HeatmapSeries[]>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_HEATMAP);
  },

  getEfficiency: async (): Promise<ApiResponse<MatchEfficiency>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_EFFICIENCY);
  },

  getForecast: async (): Promise<ApiResponse<RevenueForecast>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_FORECAST);
  },

  getReports: async (): Promise<ApiResponse<ReportAnalytics>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_REPORTS);
  },

  getAdminPerformance: async (): Promise<ApiResponse<AdminPerformance>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_ADMIN_PERFORMANCE);
  },

  getTAT: async (): Promise<ApiResponse<VerificationTAT>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_TAT);
  },

  getDevices: async (): Promise<ApiResponse<DeviceInsights>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_DEVICES);
  },

  getRenewals: async (): Promise<ApiResponse<RenewalPrediction>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_RENEWALS);
  },

  getOnboardingSpeed: async (): Promise<ApiResponse<OnboardingSpeed>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_ONBOARDING_SPEED);
  },

  getSuccessPipeline: async (): Promise<ApiResponse<SuccessPipeline>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_SUCCESS_PIPELINE);
  },

  getMarketingROI: async (): Promise<ApiResponse<MarketingROI>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_MARKETING);
  },

  getAIAccuracy: async (): Promise<ApiResponse<AIMatchPerformance>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_AI_ACCURACY);
  },

  getVerificationExpenses: async (startDate?: string, endDate?: string): Promise<ApiResponse<VerificationAnalytics>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_VERIFICATION, { startDate, endDate });
  },

  getProkeralaAnalytics: async (startDate?: string, endDate?: string): Promise<ApiResponse<ProkeralaAnalytics>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_PROKERALA, { startDate, endDate });
  },

  getSummary: async (): Promise<ApiResponse<DashboardSummary>> => {
    return await apiClient.get(API_ENDPOINTS.ANALYTICS_SUMMARY);
  },
};
