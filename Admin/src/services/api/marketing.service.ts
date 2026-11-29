import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

export type MarketingChannel = "push" | "email" | "in_app";
export type MarketingGoal =
  | "paid_conversion"
  | "onboarding_completion"
  | "reactivation"
  | "renewal"
  | "trust_building";

export type MarketingCampaignStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected"
  | "scheduled"
  | "running"
  | "completed"
  | "cancelled";

export type MarketingSegmentType =
  | "all"
  | "free_users"
  | "premium_users"
  | "incomplete_onboarding"
  | "missing_photos"
  | "unverified"
  | "missing_mcq"
  | "inactive_7d"
  | "inactive_30d"
  | "newly_joined"
  | "subscription_expiring"
  | "payment_abandoned"
  | "custom_users";

export interface MarketingSegment {
  type: MarketingSegmentType;
  filters?: {
    languages?: string[];
    cities?: string[];
    genders?: string[];
    user_ids?: Array<string | number>;
    emails?: string[];
    phones?: string[];
  };
}

export interface MarketingTemplatePayload {
  template_id?: number;
  campaign_id?: number;
  language: string;
  variant: string;
  channel: MarketingChannel;
  title: string;
  body: string;
  cta_label?: string | null;
  cta_url?: string | null;
  locked_at?: string | null;
  review_status?: "pending" | "approved" | "rejected";
  review_notes?: string | null;
  reviewed_by?: number | null;
  reviewed_at?: string | null;
}

export interface CreateMarketingCampaignPayload {
  name: string;
  goal: MarketingGoal;
  channels: MarketingChannel[];
  segment: MarketingSegment;
  deep_link?: string | null;
  fallback_url?: string | null;
  scheduled_at?: string | null;
  budget_inr: number;
  templates: MarketingTemplatePayload[];
}

export interface MarketingCampaign {
  campaign_id: number;
  name: string;
  goal: MarketingGoal;
  status: MarketingCampaignStatus;
  channels_json: MarketingChannel[] | string;
  segment_json: MarketingSegment | string;
  audience_count: number;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_by: number;
  approved_by: number | null;
  created_at: string;
  updated_at: string;
  creator_name?: string | null;
  approver_name?: string | null;
  templates?: MarketingTemplatePayload[];
}

export interface MarketingAudiencePreview {
  total_targetable: number;
  eligible_count: number;
  suppressed_count: number;
  language_split: Array<{ language: string; count: number }>;
  channel_counts: Array<{ channel: MarketingChannel; count: number }>;
}

export interface MarketingDashboard {
  summary: {
    total_campaigns: number;
    active_campaigns: number;
    pending_approvals: number;
    cancelled_campaigns: number;
  };
  delivery: {
    total_deliveries: number;
    queued: number;
    processing: number;
    sent: number;
    failed: number;
    blocked: number;
    conversions: number;
    revenue_inr: number;
  };
  recent: MarketingCampaign[];
}

export interface CampaignDeliveryLog {
  delivery_id: number;
  user_id: number;
  channel: string;
  status: string;
  failure_reason: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  title: string;
  body: string;
  email: string | null;
  mobile_number: string | null;
  full_name: string;
  cta_label?: string | null;
  cta_url?: string | null;
  campaign_name?: string | null;
  deep_link?: string | null;
  fallback_url?: string | null;
}

export interface MarketingCampaignAnalytics {
  campaign: MarketingCampaign;
  summary: Record<string, number | string | null>;
  events: Array<{ event_type: string; count: number }>;
  by_language: Array<{ language: string; targeted: number }>;
  deliveries: CampaignDeliveryLog[];
}

export interface EmailTemplateConfig {
  title: string;
  body: string;
  cta_url: string;
}

export interface EmailBrandConfig {
  primary_color: string;
  logo_url: string;
  brand_name: string;
  footer_text: string;
  button_text: string;
  templates?: Record<string, EmailTemplateConfig>;
}

export interface MarketingSafetyGate {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
  severity: "critical" | "high" | "medium" | "low";
}

export interface MarketingSafetyStatus {
  ready_for_live_send: boolean;
  failed_critical: number;
  failed_high: number;
  gates: MarketingSafetyGate[];
  config: {
    queue_enabled: boolean;
    delivery_enabled: boolean;
    redis_configured: boolean;
    smtp_configured: boolean;
    tracking_configured: boolean;
    attribution_window_days: number;
  };
}

export const marketingService = {
  getDashboard: async (): Promise<ApiResponse<MarketingDashboard>> => {
    return apiClient.get(API_ENDPOINTS.MARKETING_DASHBOARD);
  },

  getSafetyStatus: async (): Promise<ApiResponse<MarketingSafetyStatus>> => {
    return apiClient.get(API_ENDPOINTS.MARKETING_SAFETY_STATUS);
  },

  listCampaigns: async (params?: {
    status?: MarketingCampaignStatus;
    limit?: number;
    offset?: number;
  }): Promise<ApiResponse<{ campaigns: MarketingCampaign[] }>> => {
    return apiClient.get(API_ENDPOINTS.MARKETING_CAMPAIGNS, params);
  },

  getCampaign: async (campaignId: number): Promise<ApiResponse<MarketingCampaign>> => {
    return apiClient.get(API_ENDPOINTS.MARKETING_CAMPAIGN_DETAILS(campaignId));
  },

  createCampaign: async (
    payload: CreateMarketingCampaignPayload
  ): Promise<ApiResponse<{ campaign_id: number }>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_CAMPAIGNS, payload);
  },

  previewCampaign: async (payload: {
    segment: MarketingSegment;
    channels: MarketingChannel[];
  }): Promise<ApiResponse<MarketingAudiencePreview>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_CAMPAIGN_PREVIEW, payload);
  },

  submitCampaign: async (campaignId: number): Promise<ApiResponse<{ audience_count: number }>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_CAMPAIGN_SUBMIT(campaignId));
  },

  approveCampaign: async (campaignId: number): Promise<ApiResponse<undefined>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_CAMPAIGN_APPROVE(campaignId));
  },

  rejectCampaign: async (campaignId: number, reason: string): Promise<ApiResponse<undefined>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_CAMPAIGN_REJECT(campaignId), { reason });
  },

  scheduleCampaign: async (campaignId: number, scheduledAt: string): Promise<ApiResponse<{ scheduled_at: string }>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_CAMPAIGN_SCHEDULE(campaignId), {
      scheduled_at: scheduledAt,
    });
  },

  dispatchDueCampaigns: async (): Promise<ApiResponse<{ results: Array<{ campaign_id: number; queued: boolean; reason?: string }> }>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_CAMPAIGN_DISPATCH_DUE);
  },

  reviewTemplate: async (
    templateId: number,
    payload: { review_status: "approved" | "rejected"; review_notes?: string | null }
  ): Promise<ApiResponse<undefined>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_TEMPLATE_REVIEW(templateId), payload);
  },

  cancelCampaign: async (campaignId: number, reason: string): Promise<ApiResponse<undefined>> => {
    return apiClient.post(API_ENDPOINTS.MARKETING_CAMPAIGN_CANCEL(campaignId), { reason });
  },

  getCampaignAnalytics: async (
    campaignId: number
  ): Promise<ApiResponse<MarketingCampaignAnalytics>> => {
    return apiClient.get(API_ENDPOINTS.MARKETING_CAMPAIGN_ANALYTICS(campaignId));
  },

  getBrandConfig: async (): Promise<ApiResponse<EmailBrandConfig>> => {
    return apiClient.get(API_ENDPOINTS.MARKETING_BRAND_CONFIG);
  },

  updateBrandConfig: async (payload: EmailBrandConfig): Promise<ApiResponse<EmailBrandConfig>> => {
    return apiClient.put(API_ENDPOINTS.MARKETING_BRAND_CONFIG, payload);
  },
};
