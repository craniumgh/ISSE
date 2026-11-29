// API Configuration
export const API_CONFIG = {
  BASE_URL: process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000",
  TIMEOUT: 30000,
  HEADERS: {
    "Content-Type": "application/json",
  },
};

// Log API Base URL for debugging (Client-side only)
if (typeof window !== 'undefined') {
  console.log("%c[API] Connecting to:", "color: #E84C6F; font-weight: bold", API_CONFIG.BASE_URL);
}

// API Endpoints
export const API_ENDPOINTS = {
  // Authentication
  ADMIN_REGISTER: "/admin/register",
  ADMIN_LOGIN: "/admin/login",
  ADMIN_LOGOUT: "/admin/logout",

  // Admin Profile
  ADMIN_PROFILE: "/admin/profile",
  ADMIN_UPDATE_PROFILE: "/admin/profile",
  ADMIN_CHANGE_PASSWORD: "/admin/change-password",

  // Admin Management
  ADMINS_LIST: "/admin/admins",
  ADMIN_UPDATE_STATUS: "/admin/admin/status",

  // Dashboard
  DASHBOARD_STATS: "/admin/dashboard/stats",

  // User Management
  USERS_LIST: "/admin/users",
  USERS_ACTIVITY: "/admin/users-activity",
  LOGIN_LEADS: "/admin/login-leads",
  USERS_STATISTICS: "/admin/users/statistics",
  USERS_FUNNEL: "/admin/users/funnel",
  USER_DETAILS: (userId: number) => `/admin/users/${userId}`,
  USER_UPDATE: (userId: number) => `/admin/users/${userId}`,
  USER_ACTIVITY: (userId: number) => `/admin/users/${userId}/activity`,
  USER_APPROVE: "/admin/users/approve",
  USER_REJECT: "/admin/users/reject",
  USER_SUSPEND: "/admin/users/suspend",
  USER_BLOCK: "/admin/users/block",
  USER_UNBLOCK: "/admin/users/unblock",
  USER_RESTORE: "/admin/users/restore",
  USER_DELETE: "/admin/users/delete",
  USER_DELETE_PHOTO: (userId: number, photoId: number) => `/admin/users/${userId}/photos/${photoId}`,
  USER_REPLACE_PRIMARY_PHOTO: (userId: number) => `/admin/users/${userId}/photos/replace-primary`,
  PHOTO_APPROVE: "/admin/users/approve-photos",
  PHOTO_REJECT: "/admin/users/reject-photos",
  USERS_DELETED: "/admin/users-deleted",
  USER_INCREASE_VERIFICATION_ATTEMPTS: (userId: number) => `/admin/users/${userId}/increase-verification-attempts`,
  HIGH_CLASS_PROFILES: "/admin/high-class-profiles",
  HIGH_CLASS_PROFILE_DETAILS: (userId: number) => `/admin/high-class-profiles/${userId}`,
  HIGH_CLASS_PROFILE_REBUILD_SCORES: "/admin/high-class-profiles/rebuild-scores",
  HIGH_CLASS_PROFILE_MARK_STALE: "/admin/high-class-profiles/mark-stale",
  HIGH_CLASS_PROFILE_SETTINGS: "/admin/high-class-profiles/settings",
  HIGH_CLASS_PROFILE_EXPORT: "/admin/high-class-profiles/export",

  // Subscription Plans
  PLANS_LIST: "/admin/subscription-plans",
  PLAN_CREATE: "/admin/subscription-plans",
  PLAN_UPDATE: (planId: number) => `/admin/subscription-plans/${planId}`,
  PLAN_DELETE: (planId: number) => `/admin/subscription-plans/${planId}`,

  // Promo Code Management
  PROMO_CODES_LIST: "/admin/promo-codes",
  PROMO_CODE_CREATE: "/admin/promo-codes",
  PROMO_CODE_DETAILS: (promoId: number) => `/admin/promo-codes/${promoId}`,
  PROMO_CODE_UPDATE: (promoId: number) => `/admin/promo-codes/${promoId}`,
  PROMO_CODE_DELETE: (promoId: number) => `/admin/promo-codes/${promoId}`,

  // Reports Management
  REPORTS_LIST: "/admin/reports",
  REPORT_DETAILS: (reportId: number) => `/admin/reports/${reportId}`,
  REPORT_REVIEW: "/admin/reports/review",
  REPORT_DISMISS: "/admin/reports/dismiss",

  // Documents Verification
  DOCUMENTS_PENDING: "/admin/documents/pending",
  DOCUMENT_VERIFY: "/admin/documents/verify",

  // Match Management
  MATCHES_LIST: "/admin/matches",
  MATCHES_MUTUAL: "/admin/matches/mutual",
  MATCHES_STATISTICS: "/admin/matches/statistics",
  MATCHES_LOGS: "/admin/matches/logs",
  MATCH_DETAILS: (matchId: number) => `/admin/matches/${matchId}`,
  MATCHES_ACTIONS: "/admin/matches/actions",
  MATCHES_SEARCH_ACTIONS: "/admin/matches/search-actions",
  MATCHES_MANUAL_ACTIONS: "/admin/matches/manual-actions",
  MATCHES_AI_TRIGGER: "/admin/matches/ai-trigger",

  // MCQ Management
  MCQ_QUESTIONS: "/admin/mcq/questions",
  MCQ_QUESTION_DETAILS: (questionId: number) => `/admin/mcq/questions/${questionId}`,
  MCQ_ADD: "/admin/mcq/add",
  MCQ_EDIT: (questionId: number) => `/admin/mcq/edit/${questionId}`,
  MCQ_DELETE: (questionId: number) => `/admin/mcq/delete/${questionId}`,
  MCQ_USER_RESULTS: "/admin/mcq/user-results",
  MCQ_USER_DETAILS: (userId: number) => `/admin/mcq/user-results/${userId}`,
  MCQ_INSIGHTS: "/admin/mcq/insights",
  MCQ_STATISTICS: "/admin/mcq/statistics",
  MCQ_COMMON_TRAITS: "/admin/mcq/common-traits",

  // FAQ Management
  FAQ_LIST: "/admin/faq",
  FAQ_DETAILS: (faqId: number) => `/admin/faq/${faqId}`,
  FAQ_STATISTICS: "/admin/faq/statistics",
  FAQ_CREATE: "/admin/faq",
  FAQ_UPDATE: (faqId: number) => `/admin/faq/${faqId}`,
  FAQ_DELETE: (faqId: number) => `/admin/faq/${faqId}`,
  FAQ_TOGGLE_STATUS: (faqId: number) => `/admin/faq/${faqId}/toggle-status`,
  FAQ_REORDER: "/admin/faq/reorder",

  // Testimonial Management
  TESTIMONIAL_LIST: "/admin/testimonials",
  TESTIMONIAL_CREATE: "/admin/testimonials",
  TESTIMONIAL_UPDATE: (id: number) => `/admin/testimonials/${id}`,
  TESTIMONIAL_DELETE: (id: number) => `/admin/testimonials/${id}`,
  TESTIMONIAL_TOGGLE_STATUS: (id: number) => `/admin/testimonials/${id}/toggle-status`,

  // Notifications
  NOTIFICATIONS_LIST: "/admin/notifications",
  NOTIFICATION_READ: (notificationId: number) => `/admin/notifications/${notificationId}/read`,
  NOTIFICATIONS_READ_ALL: "/admin/notifications/read-all",
  NOTIFICATIONS_UNREAD_COUNT: "/admin/notifications/unread-count",

  // Marketing
  MARKETING_DASHBOARD: "/admin/marketing/dashboard",
  MARKETING_SAFETY_STATUS: "/admin/marketing/safety-status",
  MARKETING_CAMPAIGNS: "/admin/marketing/campaigns",
  MARKETING_CAMPAIGN_DETAILS: (campaignId: number) => `/admin/marketing/campaigns/${campaignId}`,
  MARKETING_CAMPAIGN_PREVIEW: "/admin/marketing/campaigns/preview",
  MARKETING_CAMPAIGN_DISPATCH_DUE: "/admin/marketing/campaigns/dispatch-due",
  MARKETING_TEMPLATE_REVIEW: (templateId: number) => `/admin/marketing/templates/${templateId}/review`,
  MARKETING_CAMPAIGN_SUBMIT: (campaignId: number) => `/admin/marketing/campaigns/${campaignId}/submit`,
  MARKETING_CAMPAIGN_APPROVE: (campaignId: number) => `/admin/marketing/campaigns/${campaignId}/approve`,
  MARKETING_CAMPAIGN_REJECT: (campaignId: number) => `/admin/marketing/campaigns/${campaignId}/reject`,
  MARKETING_CAMPAIGN_SCHEDULE: (campaignId: number) => `/admin/marketing/campaigns/${campaignId}/schedule`,
  MARKETING_CAMPAIGN_CANCEL: (campaignId: number) => `/admin/marketing/campaigns/${campaignId}/cancel`,
  MARKETING_CAMPAIGN_ANALYTICS: (campaignId: number) => `/admin/marketing/campaigns/${campaignId}/analytics`,
  MARKETING_BRAND_CONFIG: "/admin/marketing/brand-config",

  // System Settings
  SETTINGS_LIST: "/admin/settings",
  SETTING_UPDATE: "/admin/settings",
  TOGGLE_MANUAL_SEARCH: "/admin/settings/toggle-manual-search",
  MANUAL_SEARCH_STATUS: "/settings/manual-search-status",

  // System Administration
  SYSTEM_LOGS: "/admin/system/logs",
  SYSTEM_STATUS: "/admin/system/status",

  // RBAC & Role Management
  RBAC_CONFIG: "/admin/roles/config",
  RBAC_DEFAULTS: "/admin/roles/defaults",
  RBAC_UPDATE: "/admin/roles/update",
  RBAC_UPDATE_ADMIN: (adminId: number) => `/admin/roles/admin/${adminId}`,
  RBAC_DELETE_ADMIN: (adminId: number) => `/admin/roles/admin/${adminId}`,
  RBAC_CREATE_ADMIN: "/admin/roles/create",

  // Analytics
  ANALYTICS_REVENUE: "/admin/analytics/revenue",
  ANALYTICS_PLANS: "/admin/analytics/plans",
  ANALYTICS_DEMOGRAPHICS: "/admin/analytics/demographics",
  ANALYTICS_SUMMARY: "/admin/analytics/summary",
  ANALYTICS_RETENTION: "/admin/analytics/retention",
  ANALYTICS_FUNNEL: "/admin/analytics/funnel",
  ANALYTICS_INTERESTS: "/admin/analytics/interests",
  ANALYTICS_HEATMAP: "/admin/analytics/heatmap",
  ANALYTICS_EFFICIENCY: "/admin/analytics/efficiency",
  ANALYTICS_FORECAST: "/admin/analytics/forecast",
  ANALYTICS_REPORTS: "/admin/analytics/reports",
  ANALYTICS_ADMIN_PERFORMANCE: "/admin/analytics/admin-performance",
  ANALYTICS_TAT: "/admin/analytics/tat",
  ANALYTICS_DEVICES: "/admin/analytics/devices",
  ANALYTICS_RENEWALS: "/admin/analytics/renewals",
  ANALYTICS_ONBOARDING_SPEED: "/admin/analytics/onboarding-speed",
  ANALYTICS_SUCCESS_PIPELINE: "/admin/analytics/success-pipeline",
  ANALYTICS_MARKETING: "/admin/analytics/marketing",
  ANALYTICS_AI_ACCURACY: "/admin/analytics/ai-accuracy",
  ANALYTICS_VERIFICATION: "/admin/analytics/verification",
  ANALYTICS_PROKERALA: "/admin/analytics/prokerala",
  USER_PHOTO_UPLOAD: "/admin/users/upload-photo",
};

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  status: number;
  message: string;
  data?: T;
}

export interface ApiError {
  status: number;
  message: string;
  errors?: Record<string, string[]>;
}
