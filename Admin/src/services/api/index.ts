// Export all API services
export * from "./config";
export * from "./client";
export * from "./admin.service";
export * from "./user.service";
export * from "./subscription.service";
export * from "./report.service";
export * from "./document.service";
export * from "./dashboard.service";
export * from "./promo-code.service";
export * from "./admin-notification.service";
export * from "./settings.service";
export * from "./system.service";
export * from "./analytics.service";
export * from "./login-lead.service";
export * from "./high-class-profile.service";
export * from "./marketing.service";

// Re-export commonly used services
export { apiClient } from "./client";
export { adminAuthService, adminProfileService, adminManagementService } from "./admin.service";
export { userService } from "./user.service";
export { subscriptionService } from "./subscription.service";
export { promoCodeService } from "./promo-code.service";
export { reportService } from "./report.service";
export { documentService } from "./document.service";
export { dashboardService } from "./dashboard.service";
export { adminNotificationService } from "./admin-notification.service";
export { systemService } from "./system.service";
export { analyticsService } from "./analytics.service";
export { loginLeadService } from "./login-lead.service";
export { highClassProfileService } from "./high-class-profile.service";
export { marketingService } from "./marketing.service";

