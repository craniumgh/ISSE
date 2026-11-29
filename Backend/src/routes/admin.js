import express from "express";
import { authenticateAdmin } from "../middleware/auth.js";
import upload from "../utils/multer.js";

//======================= ADMIN CONTROLLERS =======================
import * as authController from "../controller/admin/authController.js";
import * as userManagementController from "../controller/admin/userManagementController.js";
import * as reportsController from "../controller/admin/reportsController.js";
import * as analyticsController from "../controller/admin/analyticsController.js";
import * as notificationController from "../controller/admin/notificationController.js";
import * as settingsController from "../controller/admin/settingsController.js";
import * as roleController from "../controller/admin/roleController.js";
import * as auditController from "../controller/admin/auditController.js";
import * as systemController from "../controller/admin/systemController.js";
import * as promotionController from "../controller/admin/promotionController.js";
import * as supportChatController from "../controller/api/supportChatController.js";
import * as faceVerificationController from "../controller/api/faceVerificationController.js";
import * as contactController from "../controller/api/contactController.js";
import * as isseAdminController from "../controller/admin/isseAdminController.js";
import { requirePermission } from "../middleware/auth.js";
import auditMiddleware from "../middleware/auditMiddleware.js";
import { PERMISSIONS } from "../utils/rolePermissions.js";

const router = express.Router();

// Apply Audit Middleware to all admin routes
// (It internally filters for mutating methods or specific paths)
router.use(auditMiddleware);

// Test Route
router.get("/test", (req, res) => res.send("Admin routes are working"));

// ======================= ISSE GLOBAL ADMIN ROUTES =======================
router.use("/isse", authenticateAdmin);
router.get("/isse/dashboard", isseAdminController.getDashboardStats);

// Applications
router.get("/isse/applications", isseAdminController.getApplications);
router.get("/isse/applications/:id", isseAdminController.getApplicationById);
router.patch("/isse/applications/:id/status", isseAdminController.updateApplicationStatus);
router.put("/isse/applications/:id/status", isseAdminController.updateApplicationStatus);
router.delete("/isse/applications/:id", isseAdminController.deleteApplication);
router.post("/isse/applications/bulk-delete", isseAdminController.bulkDeleteApplications);

// Certificates
router.get("/isse/certificates", isseAdminController.getCertificates);
router.get("/isse/certificates/:id", isseAdminController.getCertificateById);
router.post("/isse/certificates", isseAdminController.createCertificate);
router.put("/isse/certificates/:id", isseAdminController.updateCertificate);
router.delete("/isse/certificates/:id", isseAdminController.deleteCertificate);
router.post("/isse/certificates/bulk-delete", isseAdminController.bulkDeleteCertificates);

// Partnerships
router.get("/isse/partnerships", isseAdminController.getPartnerships);
router.patch("/isse/partnerships/:id/status", isseAdminController.updatePartnershipStatus);
router.put("/isse/partnerships/:id/status", isseAdminController.updatePartnershipStatus);
router.delete("/isse/partnerships/:id", isseAdminController.deletePartnership);
router.post("/isse/partnerships/bulk-delete", isseAdminController.bulkDeletePartnerships);

// Contacts
router.get("/isse/contacts", isseAdminController.getContacts);
router.patch("/isse/contacts/:id/status", isseAdminController.updateContactStatus);
router.put("/isse/contacts/:id/status", isseAdminController.updateContactStatus);
router.delete("/isse/contacts/:id", isseAdminController.deleteContact);
router.post("/isse/contacts/bulk-delete", isseAdminController.bulkDeleteContacts);

// Newsletters
router.get("/isse/newsletters", isseAdminController.getNewsletters);
router.delete("/isse/newsletters/:id", isseAdminController.deleteNewsletter);
router.post("/isse/newsletters/bulk-delete", isseAdminController.bulkDeleteNewsletters);

// Settings
router.get("/isse/settings", isseAdminController.getSettings);
router.put("/isse/settings", isseAdminController.updateSettings);
router.post("/isse/settings", isseAdminController.updateSettings);

//=======================    AUTH ROUTES   =======================
router.post("/login", authController.admin_login);
router.post("/register", authController.admin_register);
router.post("/forgot-password", authController.forgot_password);
router.get("/reset-password", authController.forgot_password_page);
router.post("/reset-password", authController.reset_password);
router.get("/success-reset", authController.render_success_reset);
router.get("/profile", authenticateAdmin, authController.get_profile);
router.put("/profile", authenticateAdmin, authController.update_profile);
router.post("/change-password", authenticateAdmin, authController.change_password);
router.put("/change-password", authenticateAdmin, authController.change_password);
router.get("/admins", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), authController.get_all_admins);
router.put("/admin/status", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), authController.update_admin_status);

//======================= NOTIFICATION ROUTES =======================
router.get("/notifications", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS), notificationController.get_notifications);
router.put("/notifications/:notification_id/read", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS), notificationController.mark_notification_as_read);
router.put("/notifications/read-all", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS), notificationController.mark_all_notifications_as_read);
router.post("/notifications/bulk-read", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS), notificationController.bulk_mark_as_read);
router.delete("/notifications/:notification_id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS), notificationController.delete_notification);
router.post("/notifications/bulk-delete", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS), notificationController.bulk_delete_notifications);
router.get("/notifications/unread-count", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS), notificationController.get_unread_notification_count);

//======================= EMPLOYER MANAGEMENT ROUTES =======================
router.get("/employers", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYERS), userManagementController.get_all_users);
router.get("/employers/statistics", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYERS), userManagementController.get_user_management_statistics);
router.get("/employers/funnel", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), userManagementController.get_onboarding_funnel_stats);
router.post("/employers/approve", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.approve_user);
router.post("/employers/reject", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.reject_user);
router.post("/employers/approve-photos", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.approve_photo);
router.post("/employers/reject-photos", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.reject_photo);
router.post("/employers/suspend", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.suspend_user);
router.post("/employers/hold", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.hold_user);
router.post("/employers/block", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.block_user);
router.post("/employers/unblock", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.unblock_user);
router.delete("/employers/:user_id/photos/:photo_id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.delete_user_photo);
router.post("/employers/:user_id/photos/replace-primary", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), upload.single("photo"), userManagementController.replace_primary_photo);
router.post("/employers/:user_id/photos/:photo_id/replace", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), upload.single("photo"), userManagementController.replace_user_photo);
router.post("/employers/:user_id/photos/set-primary", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.set_primary_photo);
router.post("/employers/upload-photo", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), upload.single("photo"), userManagementController.upload_user_photo);
router.post("/employers/restore", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.restore_user);
router.get("/employers-deleted", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYERS), userManagementController.get_deleted_users);
router.post("/employers/:user_id/increase-verification-attempts", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.increase_verification_attempts);
router.post("/employers/:user_id/bypass-verification", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.bypass_verification);
router.post("/employers/:user_id/reset-verification", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.reset_verification);
router.get("/employers/:user_id/control-center", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYERS), userManagementController.get_user_control_center);
router.get("/employers/:user_id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYERS), userManagementController.get_user_details);
router.put("/employers/:user_id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), userManagementController.update_user_details);

// Legacy user routes kept temporarily for old admin builds.
router.get("/users", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_USERS), userManagementController.get_all_users);
router.get("/users/statistics", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_USERS), userManagementController.get_user_management_statistics);
router.get("/users/funnel", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), userManagementController.get_onboarding_funnel_stats);
router.get("/users/:user_id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_USERS), userManagementController.get_user_details);
router.put("/users/:user_id", authenticateAdmin, requirePermission(PERMISSIONS.EDIT_USERS), userManagementController.update_user_details);
router.post("/users/approve", authenticateAdmin, requirePermission(PERMISSIONS.APPROVE_USERS), userManagementController.approve_user);
router.post("/users/reject", authenticateAdmin, requirePermission(PERMISSIONS.REJECT_USERS), userManagementController.reject_user);
router.post("/users/approve-photos", authenticateAdmin, requirePermission(PERMISSIONS.APPROVE_PHOTOS), userManagementController.approve_photo);
router.post("/users/reject-photos", authenticateAdmin, requirePermission(PERMISSIONS.REJECT_PHOTOS), userManagementController.reject_photo);
router.post("/users/suspend", authenticateAdmin, requirePermission(PERMISSIONS.SUSPEND_USERS), userManagementController.suspend_user);
router.post("/users/block", authenticateAdmin, requirePermission(PERMISSIONS.BLOCK_USERS), userManagementController.block_user);
router.post("/users/unblock", authenticateAdmin, requirePermission(PERMISSIONS.BLOCK_USERS), userManagementController.unblock_user);
router.delete("/users/:user_id/photos/:photo_id", authenticateAdmin, requirePermission(PERMISSIONS.DELETE_PHOTOS), userManagementController.delete_user_photo);
router.post("/users/:user_id/photos/replace-primary", authenticateAdmin, requirePermission(PERMISSIONS.EDIT_USERS), upload.single("photo"), userManagementController.replace_primary_photo);
router.post("/users/:user_id/photos/:photo_id/replace", authenticateAdmin, requirePermission(PERMISSIONS.EDIT_USERS), upload.single("photo"), userManagementController.replace_user_photo);
router.post("/users/:user_id/photos/set-primary", authenticateAdmin, requirePermission(PERMISSIONS.EDIT_USERS), userManagementController.set_primary_photo);
router.post("/users/upload-photo", authenticateAdmin, requirePermission(PERMISSIONS.EDIT_USERS), upload.single("photo"), userManagementController.upload_user_photo);

router.post("/users/restore", authenticateAdmin, requirePermission(PERMISSIONS.RESTORE_USERS), userManagementController.restore_user);
router.get("/users-deleted", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_DELETED_USERS), userManagementController.get_deleted_users);
router.post("/users/:user_id/increase-verification-attempts", authenticateAdmin, requirePermission(PERMISSIONS.EDIT_USERS), userManagementController.increase_verification_attempts);
router.post("/users/:user_id/bypass-verification", authenticateAdmin, requirePermission(PERMISSIONS.EDIT_USERS), userManagementController.bypass_verification);
router.post("/users/:user_id/reset-verification", authenticateAdmin, requirePermission(PERMISSIONS.EDIT_USERS), userManagementController.reset_verification);
router.get("/users/:user_id/control-center", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_USERS), userManagementController.get_user_control_center);
//======================= REPORTS ROUTES ======================
router.get("/reports/platform", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), auditController.get_platform_report);
router.get("/reports", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_REPORTS), reportsController.get_all_reports);
router.get("/reports/:report_id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_REPORTS), reportsController.get_report_details);
router.post("/reports/review", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_REPORTS), reportsController.review_report);
router.post("/reports/dismiss", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_REPORTS), reportsController.dismiss_report);

//======================= DASHBOARD ROUTES =======================
router.get("/dashboard/stats/activities", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_DASHBOARD), reportsController.get_recent_activities);
router.get("/dashboard/stats", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_DASHBOARD), reportsController.get_dashboard_stats);
router.get("/employers/:user_id/activity", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYERS), reportsController.get_user_activity);
router.get("/users/:user_id/activity", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_USERS), reportsController.get_user_activity);

//======================= ANALYTICS ROUTES =======================
router.get("/analytics/overview", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_overview_analytics);
router.get("/analytics/executive-overview", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_executive_overview);
router.get("/analytics/users", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_user_analytics);
router.get("/analytics/marketplace", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_marketplace_analytics);
router.get("/analytics/revenue-control", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_revenue_analytics);
router.get("/analytics/funnels", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_funnel_analytics);
router.get("/analytics/retention-control", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_retention_analytics);
router.get("/analytics/operations-control", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_operations_analytics);
router.get("/analytics/platform-control", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_platform_analytics);
router.get("/analytics/matching-control", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_matching_analytics);
router.get("/analytics/action-center", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PLATFORM_REPORTS), analyticsController.get_action_center_analytics);

//======================= DOCUMENTS ROUTES =======================
router.post("/documents/verify", authenticateAdmin, requirePermission(PERMISSIONS.VERIFY_DOCUMENTS), reportsController.verify_document);
router.get("/documents/pending", authenticateAdmin, requirePermission(PERMISSIONS.VERIFY_DOCUMENTS), reportsController.get_pending_documents);
router.get("/face-verifications", authenticateAdmin, requirePermission(PERMISSIONS.VERIFY_DOCUMENTS), faceVerificationController.listAdminFaceVerificationAttemptsController);
router.post("/face-verifications/:attemptId/review", authenticateAdmin, requirePermission(PERMISSIONS.VERIFY_DOCUMENTS), faceVerificationController.reviewFaceVerificationAttemptController);



//======================= SUPPORT MANAGEMENT ROUTES =======================
router.get("/support/conversations", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_CHAT_SUPPORT), supportChatController.getAllConversations);
router.get("/support/conversations/:convId/messages", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_CHAT_SUPPORT), supportChatController.getConversationMessages);
router.post("/support/conversations/:convId/messages", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CHAT_SUPPORT), supportChatController.sendAdminMessage);
router.post("/support/conversations/:convId/close", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CHAT_SUPPORT), supportChatController.closeConversation);
router.post("/support/conversations/:convId/status", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CHAT_SUPPORT), supportChatController.updateConversationStatus);
router.post("/support/conversations/user/:userId", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CHAT_SUPPORT), supportChatController.createConversationForUser);
router.post("/support/conversations/:userType/:userId", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CHAT_SUPPORT), supportChatController.createConversationForActor);
router.post("/support/attachments", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CHAT_SUPPORT), upload.single("file"), supportChatController.uploadSupportAttachment);
router.patch("/support/messages/:messageId", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CHAT_SUPPORT), supportChatController.editMessage);
router.delete("/support/messages/:messageId", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CHAT_SUPPORT), supportChatController.deleteMessage);

//======================= AUDIT & REPORTS ROUTES =======================
router.get("/audit/logs", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS), auditController.get_audit_logs);
router.get("/audit/summary", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS), auditController.get_audit_summary);
router.get("/audit/admin/:admin_id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS), auditController.get_admin_actions);
router.get("/audit/user-timeline/:user_id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS), auditController.get_user_timeline);
router.get("/audit/security", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS), auditController.get_security_events);
router.post("/audit/security/:event_id/resolve", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), auditController.resolve_security_event);
router.get("/audit/export", authenticateAdmin, requirePermission(PERMISSIONS.EXPORT_AUDIT_LOGS), auditController.export_audit_logs);

//======================= SYSTEM SETTINGS ROUTES =======================
router.get("/settings/app-version", settingsController.getPublicAppVersionPolicy);
router.get("/settings", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_SYSTEM_SETTINGS), settingsController.getAllSettings);
router.get("/settings/version-history", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_SYSTEM_SETTINGS), settingsController.getVersionHistory);
router.put("/settings/app-versions", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SYSTEM_SETTINGS), settingsController.updateAppVersions);
router.put("/settings", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SYSTEM_SETTINGS), settingsController.updateSetting);
router.post("/settings/toggle-manual-search", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SYSTEM_SETTINGS), settingsController.toggleManualSearch);

//======================= SYSTEM ADMINISTRATION ROUTES =======================
router.get("/system/logs", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_SYSTEM_LOGS), systemController.getPm2Logs);
router.get("/system/status", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_SYSTEM_LOGS), systemController.getSystemStatus);

//======================= RBAC & ROLE MANAGEMENT ROUTES =======================
router.get("/roles/config", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), roleController.get_permission_config);
router.get("/roles/defaults", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), roleController.get_role_defaults);
router.put("/roles/update", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), roleController.update_admin_rbac);
router.put("/roles/admin/:admin_id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), roleController.update_admin);
router.delete("/roles/admin/:admin_id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), roleController.delete_admin);
router.post("/roles/create", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_ADMINS), authController.admin_register);

//======================= PROMOTION & BROADCAST ROUTES =======================
router.post("/promotions/broadcast", authenticateAdmin, requirePermission(PERMISSIONS.SEND_BROADCASTS), promotionController.broadcast_notification);
router.post("/promotions/send-user", authenticateAdmin, promotionController.send_user_notification);
router.get("/promotions/history", authenticateAdmin, requirePermission(PERMISSIONS.SEND_BROADCASTS), promotionController.get_broadcast_history);

//======================= CONTACT ENQUIRIES ROUTES =======================
router.get("/contact-enquiries", authenticateAdmin, contactController.getContactEnquiriesAdmin);
router.patch("/contact-enquiries/:id/status", authenticateAdmin, contactController.updateContactEnquiryStatusAdmin);

//======================= ADMIN NOTES ROUTES =======================
router.get("/notes/:targetType/:targetId", authenticateAdmin, userManagementController.get_admin_notes);
router.post("/notes/:targetType/:targetId", authenticateAdmin, userManagementController.create_admin_note);
router.delete("/notes/:noteId", authenticateAdmin, userManagementController.delete_admin_note);

export default router;

