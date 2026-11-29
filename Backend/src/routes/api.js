import express from "express";
import upload from "../utils/multer.js";
import {
  getCurrentClient,
  getCurrentClientIncludingSuspended,
  getCurrentFreelancer,
  getCurrentFreelancerIncludingSuspended,
  isUserId,
  requireActiveFreelancer,
} from "../middleware/kdAuth.js";
import { authenticateAdmin, requirePermission } from "../middleware/auth.js";
import { PERMISSIONS } from "../utils/rolePermissions.js";

// Import Controllers
import * as userController from "../controller/api/userController.js";
import * as freelancerController from "../controller/api/freelancerController.js";
import * as categoryController from "../controller/api/categoryController.js";
import * as serviceController from "../controller/api/serviceController.js";
import * as portfolioController from "../controller/api/portfolioController.js";
import * as jobsController from "../controller/api/jobsController.js";
import * as jobApplicationController from "../controller/api/jobApplicationController.js";
import * as supportChatController from "../controller/api/supportChatController.js";
import * as aadharController from "../controller/api/aadharController.js";
import * as faceVerificationController from "../controller/api/faceVerificationController.js";
import * as addressController from "../controller/api/addressController.js";
import * as serviceBookingController from "../controller/api/serviceBookingController.js";
import * as transactionController from "../controller/api/transactionController.js";
import * as reviewController from "../controller/api/reviewController.js";
import * as dashboardController from "../controller/api/dashboardController.js";
import * as adminController from "../controller/api/adminController.js";
import * as notificationController from "../controller/api/notificationController.js";
import * as invoiceController from "../controller/api/invoiceController.js";
import * as settingsController from "../controller/admin/settingsController.js";
import * as kdChatModel from "../models/kdChat.js";
import db from "../config/db.js";
import { uploadToBunny } from "../utils/bunnyUploader.js";
import { UserNotificationService } from "../utils/notificationService.js";
import { getGlobalSocketIO } from "../utils/socketManager.js";
import * as marketingController from "../controller/api/marketingController.js";
import * as contactController from "../controller/api/contactController.js";
import * as onboardingController from "../controller/api/onboardingController.js";
import * as activityLogController from "../controller/api/activityLogController.js";
import * as reportController from "../controller/api/reportController.js";
import * as isseController from "../controller/api/isseController.js";
const router = express.Router();

// ======================== ISSE GLOBAL PUBLIC ROUTES ========================
router.post(["/v1/isse/apply", "/isse/apply"], isseController.submitApplication);
router.post(["/v1/isse/partnerships", "/isse/partnerships"], isseController.submitPartnership);
router.post(["/v1/isse/contacts", "/isse/contacts"], isseController.submitContact);
router.post(["/v1/isse/newsletters", "/isse/newsletters"], isseController.subscribeNewsletter);
router.get(["/v1/isse/settings", "/isse/settings"], isseController.getPublicSettings);
router.get(["/v1/isse/certificates/:certificateNo/verify", "/isse/certificates/:certificateNo/verify"], isseController.verifyCertificate);

router.get("/v1/settings/app-version", settingsController.getPublicAppVersionPolicy);
router.get("/settings/app-version", settingsController.getPublicAppVersionPolicy);
router.get("/v1/settings/public", settingsController.getPublicSystemSettings);
router.get("/settings/public", settingsController.getPublicSystemSettings);
router.get("/v1/settings/platform-config", settingsController.getPublicSystemSettings);
router.get("/settings/platform-config", settingsController.getPublicSystemSettings);
router.post("/device-token/register", notificationController.registerDeviceTokenController);
router.post("/v1/device-token/register", notificationController.registerDeviceTokenController);
router.post("/device-token/unregister", notificationController.unregisterDeviceTokenController);
router.post("/v1/device-token/unregister", notificationController.unregisterDeviceTokenController);
router.post("/v1/marketing/track-install", marketingController.trackInstallController);
router.post("/v1/marketing/sync-funnels", marketingController.syncFunnelsManualController);
router.post("/v1/contact/submit", contactController.submitContactEnquiry);
router.post("/contact/submit", contactController.submitContactEnquiry);
router.post(["/v1/activity-log", "/activity-log"], activityLogController.logUserActivityController);
router.get("/v1/admin/activity-logs/:id", authenticateAdmin, activityLogController.getUserActivityLogsController);
router.post(["/logout", "/v1/logout"], (req, res) => {
  res.clearCookie("token");
  return res.status(200).json({ success: true, message: "Logged out successfully" });
});

// ======================== 0. CANONICAL ONBOARDING ROUTES ========================
const onboardingRouter = express.Router();
onboardingRouter.get("/state", isUserId, onboardingController.getOnboardingStateController);
onboardingRouter.post("/step", isUserId, onboardingController.updateOnboardingStepController);
router.use("/v1/onboarding", onboardingRouter);


// ======================== 1. EMPLOYER ROUTES ========================
const employerRouter = express.Router();

employerRouter.post("/sendOtp", userController.userLoginController);
employerRouter.post("/verifyOtp", userController.verifyOtpController);
employerRouter.post("/googleLogin", userController.googleLoginController);
employerRouter.patch("/profile", getCurrentClient, userController.userProfileUpdateController);
employerRouter.patch("/refund-account", getCurrentClient, userController.updateUserRefundAccountController);
employerRouter.get("/wallet", getCurrentClient, transactionController.customerGetWalletController);
employerRouter.get("/wallet/transactions", getCurrentClient, transactionController.customerGetWalletTransactionsController);
employerRouter.post("/wallet/withdraw", getCurrentClient, transactionController.customerCreateWalletWithdrawalController);
employerRouter.patch("/language", getCurrentClient, userController.updateUserLanguageController);
employerRouter.patch("/fcm", getCurrentClient, userController.updateUserFcmController);
employerRouter.get("/reviews", getCurrentClient, reviewController.getMyClientReviewsController);
employerRouter.get("/profile", getCurrentClientIncludingSuspended, userController.getMyProfileController);
employerRouter.get("/public/:id", getCurrentFreelancer, requireActiveFreelancer, userController.getClientPublicProfileController);
employerRouter.delete("/profile", getCurrentClient, userController.deleteUserProfileController);
employerRouter.post("/deleteProfile/:id", getCurrentClient, userController.deleteUserProfileController);
employerRouter.put("/image", getCurrentClient, upload.single("image"), userController.updateProfileImageController);
employerRouter.post("/sendEmail", getCurrentClient, userController.sendEmailOtpController);
employerRouter.post("/emailVerify", getCurrentClient, userController.verifyEmailOtpController);
employerRouter.get("/aadhar", getCurrentClient, aadharController.verifyClientAadharController);
employerRouter.get("/aadhar/complete", aadharController.aadharCompleteLandingController);
employerRouter.get("/aadhar/return", aadharController.aadharCompleteLandingController);
employerRouter.post("/aadhar/webhook/:id", aadharController.clientAadharWebhookController);
employerRouter.post("/face-verification/challenge", getCurrentClient, faceVerificationController.createClientFaceChallengeController);
employerRouter.post("/face-verification/selfie", getCurrentClient, upload.single("image"), faceVerificationController.submitClientFaceSelfieController);
employerRouter.get("/face-verification/status", getCurrentClient, faceVerificationController.getMyFaceVerificationStatusController);
employerRouter.post(
  "/employerAcceptAgreement",
  getCurrentClient,
  upload.single("image"),
  userController.userAcceptAgreementController
);
employerRouter.put(
  "/employerAcceptAgreement",
  getCurrentClient,
  upload.single("image"),
  userController.userAcceptAgreementController
);
employerRouter.post(
  "/userAcceptAgreement",
  getCurrentClient,
  upload.single("image"),
  userController.userAcceptAgreementController
);
employerRouter.put(
  "/userAcceptAgreement",
  getCurrentClient,
  upload.single("image"),
  userController.userAcceptAgreementController
);

employerRouter.post("/activity-log", getCurrentClientIncludingSuspended, activityLogController.logUserActivityController);
employerRouter.post("/v1/activity-log", getCurrentClientIncludingSuspended, activityLogController.logUserActivityController);

// Admin employer routes
employerRouter.get("/admin/list", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYERS), adminController.adminGetAllUsersController);
employerRouter.get("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYERS), adminController.adminGetUserByIdController);
employerRouter.put("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), adminController.adminUpdateUserController);
employerRouter.delete("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), adminController.adminHardDeleteUserController);
employerRouter.post("/admin/multi-delete", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), adminController.adminMultiDeleteUsersController);
employerRouter.put("/admin/status/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), adminController.adminUpdateUserStatusController);
employerRouter.post("/admin/verification/:id", authenticateAdmin, requirePermission(PERMISSIONS.VERIFY_DOCUMENTS), adminController.adminUpdateClientVerificationController);
employerRouter.put("/admin/employer/image/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), upload.single("image"), adminController.adminUpdateUserImageController);
employerRouter.put("/admin/user/image/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYERS), upload.single("image"), adminController.adminUpdateUserImageController);

employerRouter.post("/report", getCurrentClientIncludingSuspended, reportController.submitReportController);
employerRouter.post("/report-user", getCurrentClientIncludingSuspended, reportController.submitReportController);
employerRouter.get("/reports/booking/:bookingId", getCurrentClientIncludingSuspended, reportController.getBookingReportStatusController);

router.use("/v1/client", employerRouter);
router.use("/client", employerRouter);
router.use("/v1/employer", employerRouter);
router.use("/employer", employerRouter);
// Backward compatibility for existing mobile/admin builds while clients migrate.
router.use("/v1/user", employerRouter);
router.use("/user", employerRouter);

// Direct root report routes
router.post(["/user/report", "/v1/user/report", "/client/report", "/v1/client/report", "/report"], isUserId, reportController.submitReportController);
router.get(["/user/reports/booking/:bookingId", "/v1/user/reports/booking/:bookingId", "/booking/report/:bookingId"], isUserId, reportController.getBookingReportStatusController);

// ======================== 2. YAAR ROUTES ========================
const freelancerRouter = express.Router();

freelancerRouter.post("/sendOtp", freelancerController.freelancerLoginController);
freelancerRouter.post("/verifyOtp", freelancerController.freelancerVerifyOtpController);
freelancerRouter.post("/googleLogin", freelancerController.freelancerGoogleLoginController);
freelancerRouter.patch("/profile", getCurrentFreelancerIncludingSuspended, freelancerController.freelancerProfileUpdateController);
freelancerRouter.patch("/language", getCurrentFreelancerIncludingSuspended, freelancerController.updateFreelancerLanguageController);
freelancerRouter.patch(
  "/profile/category",
  getCurrentFreelancerIncludingSuspended,
  freelancerController.freelancerProfileCategoryUpdateController
);
freelancerRouter.patch("/fcm", getCurrentFreelancer, freelancerController.updateFreelancerFcmController);
freelancerRouter.get("/profile", getCurrentFreelancerIncludingSuspended, freelancerController.getFreelancerMyProfileController);
freelancerRouter.delete("/profile", getCurrentFreelancer, freelancerController.deleteFreelancerProfileController);
freelancerRouter.post("/deleteProfile/:id", getCurrentFreelancer, freelancerController.deleteFreelancerProfileController);
freelancerRouter.put("/image", getCurrentFreelancerIncludingSuspended, upload.single("image"), freelancerController.updateProfileImageController);
freelancerRouter.put("/pancard", getCurrentFreelancer, upload.single("image"), freelancerController.updatePanImageController);
freelancerRouter.put(
  "/aadhar/front",
  getCurrentFreelancer,
  upload.single("image"),
  freelancerController.updateAadharFrontImageController
);
freelancerRouter.put(
  "/aadhar/back",
  getCurrentFreelancer,
  upload.single("image"),
  freelancerController.updateAadharBackImageController
);
freelancerRouter.patch("/bankAccount", getCurrentFreelancer, freelancerController.updatebankAccountController);
freelancerRouter.put("/withdrawRequest", getCurrentFreelancer, freelancerController.withDrawApplicationController);
freelancerRouter.get("/earnings/withdraw-details", getCurrentFreelancer, freelancerController.getFreelancerWithdrawDetailsController);
freelancerRouter.post("/earnings/withdraw", getCurrentFreelancer, freelancerController.withDrawApplicationController);
freelancerRouter.get("/earnings/withdraw-status", getCurrentFreelancer, freelancerController.getFreelancerWithdrawStatusController);
freelancerRouter.get("/earnings/withdraw-status/:id", getCurrentFreelancer, freelancerController.getFreelancerWithdrawStatusController);
freelancerRouter.post("/wallet/withdraw", getCurrentFreelancer, freelancerController.withDrawApplicationController);
freelancerRouter.get("/aadhar", getCurrentFreelancer, aadharController.verifyAadharController);
freelancerRouter.get("/aadhar/complete", aadharController.aadharCompleteLandingController);
freelancerRouter.get("/aadhar/return", aadharController.aadharCompleteLandingController);
freelancerRouter.post("/aadhar/webhook/:id", aadharController.aadharWebhookController);
freelancerRouter.post("/aadharVerify", getCurrentFreelancer, freelancerController.aadharPanVerifyController);
freelancerRouter.post("/face-verification/challenge", getCurrentFreelancer, faceVerificationController.createExpertFaceChallengeController);
freelancerRouter.post("/face-verification/selfie", getCurrentFreelancer, upload.single("image"), faceVerificationController.submitExpertFaceSelfieController);
freelancerRouter.get("/face-verification/status", getCurrentFreelancer, faceVerificationController.getMyFaceVerificationStatusController);
freelancerRouter.post("/sendEmail", getCurrentFreelancer, freelancerController.sendEmailOtpController);
freelancerRouter.post("/emailVerify", getCurrentFreelancer, freelancerController.verifyEmailOtpController);
freelancerRouter.post("/addBlackOut", getCurrentFreelancer, freelancerController.addBlackoutDatesController);
freelancerRouter.post(
  "/change/instantBookingStatus",
  getCurrentFreelancer,
  freelancerController.changeInstantBookingStatusController
);
freelancerRouter.post(
  "/freelancerAcceptAgreement",
  getCurrentFreelancer,
  upload.single("image"),
  freelancerController.freelancerAcceptAgreementController
);
freelancerRouter.put(
  "/freelancerAcceptAgreement",
  getCurrentFreelancer,
  upload.single("image"),
  freelancerController.freelancerAcceptAgreementController
);
freelancerRouter.post(
  "/preview-complete",
  getCurrentFreelancer,
  freelancerController.markPreviewedController
);
freelancerRouter.post(
  "/submit-for-approval",
  getCurrentFreelancer,
  freelancerController.submitForApprovalController
);

// Yaar Earnings & Wallet routes
freelancerRouter.get("/earnings", getCurrentFreelancer, freelancerController.getFreelancerEarningsController);
freelancerRouter.get("/wallet", getCurrentFreelancer, freelancerController.getFreelancerEarningsController);
freelancerRouter.get("/earnings/transactions", getCurrentFreelancer, freelancerController.getFreelancerEarningsController);
freelancerRouter.get("/earnings/transactions/:id", getCurrentFreelancer, freelancerController.getFreelancerTransactionDetailController);
freelancerRouter.get("/earnings/payouts", getCurrentFreelancer, freelancerController.getFreelancerPayoutHistoryController);
freelancerRouter.get("/earnings/payout-history", getCurrentFreelancer, freelancerController.getFreelancerPayoutHistoryController);
freelancerRouter.get("/payouts", getCurrentFreelancer, freelancerController.getFreelancerPayoutHistoryController);
freelancerRouter.get("/reviews", getCurrentFreelancer, reviewController.getMyFreelancerReviewsController);


// User-facing expert endpoints
freelancerRouter.get("/all", freelancerController.userGetAllFreelancersController);
freelancerRouter.get("/freelancerDetails/:id", freelancerController.userGetFreelancerByIdController);
freelancerRouter.post("/activity-log", getCurrentFreelancerIncludingSuspended, activityLogController.logUserActivityController);
freelancerRouter.post("/v1/activity-log", getCurrentFreelancerIncludingSuspended, activityLogController.logUserActivityController);

// Admin expert endpoints
freelancerRouter.get("/admin/list", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_FREELANCERS), adminController.adminGetAllFreelancersController);
freelancerRouter.get("/admin/locations", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_FREELANCERS), adminController.adminGetFreelancerLocationsController);
freelancerRouter.get("/admin/work-summary/:id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_FREELANCERS), adminController.adminGetFreelancerWorkSummaryController);
freelancerRouter.get("/admin/details/:id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_FREELANCERS), adminController.adminGetFreelancerByIdController);
freelancerRouter.post("/admin/verification/:id", authenticateAdmin, requirePermission(PERMISSIONS.VERIFY_DOCUMENTS), adminController.adminUpdateFreelancerVerificationController);
freelancerRouter.put("/admin/status/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminUpdateFreelancerStatusController);
freelancerRouter.put("/admin/activity-approval/:id/:activityId", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminApproveOrRejectActivityChangesController);
freelancerRouter.patch("/admin/freelancer/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminUpdateFreelancerController);
freelancerRouter.put("/admin/freelancer/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminUpdateFreelancerController);
freelancerRouter.patch("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminUpdateFreelancerController);
freelancerRouter.delete("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminHardDeleteFreelancerController);
freelancerRouter.post("/admin/multi-delete", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminMultiDeleteFreelancersController);
freelancerRouter.put("/admin/freelancer/image/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), upload.single("image"), adminController.adminUpdateFreelancerImageController);
freelancerRouter.post("/report", getCurrentFreelancerIncludingSuspended, reportController.submitReportController);
freelancerRouter.post("/report-user", getCurrentFreelancerIncludingSuspended, reportController.submitReportController);
freelancerRouter.get("/reports/booking/:bookingId", getCurrentFreelancerIncludingSuspended, reportController.getBookingReportStatusController);

router.use("/v1/yaar", freelancerRouter);
router.use("/yaar", freelancerRouter);
router.use("/v1/freelancer", freelancerRouter);
router.use("/freelancer", freelancerRouter);
router.use("/v1/expert", freelancerRouter);
router.use("/expert", freelancerRouter);

// ======================== 2.1 ADMIN GLOBAL SEARCH ROUTE ========================
// Dedicated search endpoint — searches clients + yaars in parallel DB queries.
// Auth: authenticateAdmin  |  No permission gate (all admins can search)
router.get(
  "/v1/admin/search",
  authenticateAdmin,
  adminController.adminGlobalSearchController
);

// DigiLocker verification & return routes
const legacyAadharRouter = express.Router();
legacyAadharRouter.get("/", isUserId, (req, res, next) => {
  const role = String(req.role || req.user?.role || req.headers['user-type'] || '').toLowerCase();
  if (role === 'freelancer' || role === 'expert' || role === 'yaar') {
    return aadharController.verifyAadharController(req, res, next);
  }
  return aadharController.verifyClientAadharController(req, res, next);
});
legacyAadharRouter.get("/complete", aadharController.aadharCompleteLandingController);
legacyAadharRouter.get("/return", aadharController.aadharCompleteLandingController);
legacyAadharRouter.post("/webhook/:id", aadharController.aadharWebhookController);
legacyAadharRouter.post("/user/webhook/:id", aadharController.clientAadharWebhookController);
router.use("/v1/aadhar", legacyAadharRouter);
router.use("/aadhar", legacyAadharRouter);
router.use("/v1/addhar", legacyAadharRouter);
router.use("/addhar", legacyAadharRouter);

// Direct landing routes on router to prevent any mount mismatches
router.get("/v1/aadhar/complete", aadharController.aadharCompleteLandingController);
router.get("/v1/aadhar/return", aadharController.aadharCompleteLandingController);
router.get("/aadhar/complete", aadharController.aadharCompleteLandingController);
router.get("/aadhar/return", aadharController.aadharCompleteLandingController);
router.get("/v1/addhar/complete", aadharController.aadharCompleteLandingController);
router.get("/v1/addhar/return", aadharController.aadharCompleteLandingController);
router.get("/addhar/complete", aadharController.aadharCompleteLandingController);
router.get("/addhar/return", aadharController.aadharCompleteLandingController);

// ======================== 3. CATEGORY ROUTES ========================
const categoryRouter = express.Router();

categoryRouter.get("/", categoryController.userGetAllController);
categoryRouter.get("/popularServices", categoryController.getPopularCategoriesWithServicesController);

// Admin category endpoints
categoryRouter.get("/admin/", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_CATEGORIES), adminController.adminGetAllCategoriesController);
categoryRouter.put("/reorder", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CATEGORIES), adminController.adminReorderCategoriesController);
categoryRouter.post("/reorder", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CATEGORIES), adminController.adminReorderCategoriesController);
categoryRouter.put("/admin/reorder", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CATEGORIES), adminController.adminReorderCategoriesController);
categoryRouter.post("/admin/reorder", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CATEGORIES), adminController.adminReorderCategoriesController);
categoryRouter.post("/", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CATEGORIES), upload.single("image"), adminController.adminCreateCategoryController);
categoryRouter.patch("/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CATEGORIES), adminController.adminUpdateCategoryController);
categoryRouter.put("/status/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CATEGORIES), adminController.adminUpdateCategoryStatusController);
categoryRouter.put("/image/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_CATEGORIES), upload.single("image"), adminController.adminUpdateCategoryImageController);

router.use("/v1/activities", categoryRouter);
router.use("/v1/category", categoryRouter);

// ======================== 4. SERVICE ROUTES ========================
const serviceRouter = express.Router();

// Admin service endpoints (declared first to prevent :id wildcard from capturing them)
serviceRouter.get("/admin/all", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_FREELANCE_SERVICES), adminController.adminGetAllServicesController);
serviceRouter.post("/admin", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCE_SERVICES), adminController.adminCreateServiceController);
serviceRouter.post("/admin/images/upload", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCE_SERVICES), upload.single("image"), adminController.adminUploadServiceImageController);
serviceRouter.get("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_FREELANCE_SERVICES), adminController.adminGetServiceByIdController);
serviceRouter.put("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCE_SERVICES), adminController.adminUpdateServiceController);
serviceRouter.patch("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCE_SERVICES), adminController.adminPatchServiceController);
serviceRouter.delete("/admin/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCE_SERVICES), adminController.adminDeleteServiceController);

// User-facing service endpoints (named paths first)
serviceRouter.get("/user/byCategory", serviceController.getServiceByCategoryIdController);
serviceRouter.get("/freelance/byId/:freelancerId", serviceController.getServicesByFreelancerController);
serviceRouter.get("/user/search", serviceController.searchServicesController);

serviceRouter.post("/", getCurrentFreelancer, serviceController.createServiceController);
serviceRouter.get("/", getCurrentFreelancer, serviceController.getMyServiceController);
serviceRouter.get("/mine/:serviceId", getCurrentFreelancer, serviceController.getMyServiceByIdController);
serviceRouter.put("/images/:serviceId", getCurrentFreelancer, upload.single("image"), serviceController.addServiceImagesController);
serviceRouter.patch("/:serviceId", getCurrentFreelancer, serviceController.editServiceController);
serviceRouter.get("/:id", serviceController.getServiceByIdController);
serviceRouter.delete("/:serviceId", getCurrentFreelancer, serviceController.deleteServiceController);

router.use("/v1/offerings", serviceRouter);
router.use("/v1/service", serviceRouter);

// ======================== 5. PORTFOLIO ROUTES ========================
const portfolioRouter = express.Router();

portfolioRouter.get("/", getCurrentFreelancer, portfolioController.getMyPortfoliosController);
portfolioRouter.post("/", getCurrentFreelancer, portfolioController.createPortfolioController);
portfolioRouter.put("/images/:id", getCurrentFreelancer, upload.single("image"), portfolioController.uploadPortfolioImageController);
portfolioRouter.put("/:id", getCurrentFreelancer, upload.single("image"), portfolioController.uploadPortfolioImageController);
portfolioRouter.delete("/:id", getCurrentFreelancer, portfolioController.deletePortfolioController);

// Admin portfolio endpoints
portfolioRouter.post("/admin/status/:portfolioId", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminUpdatePortfolioStatusController);
portfolioRouter.patch("/admin/:portfolioId", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), upload.single("image"), adminController.adminUpdatePortfolioController);
portfolioRouter.delete("/admin/:portfolioId", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_FREELANCERS), adminController.adminDeletePortfolioController);

router.use("/v1/portfolio", portfolioRouter);

// ======================== 6. JOBS ROUTES ========================
const jobsRouter = express.Router();

// User endpoints
jobsRouter.post('/', getCurrentClient, jobsController.createJobController);
jobsRouter.get('/', getCurrentClient, jobsController.getMyJobsController);
jobsRouter.put('/status/:id', getCurrentClient, jobsController.updateJobStatusController);
jobsRouter.get('/myJob/:id', getCurrentClient, jobsController.getMyJobByIdController);
jobsRouter.patch('/myJob/:id', getCurrentClient, jobsController.updateMyJobByIdController);
jobsRouter.get('/myInstantJobs', getCurrentClient, jobsController.getMyInstantJobController);
jobsRouter.post('/create/instant', getCurrentClient, jobsController.createInstantJobController);

// Yaar endpoints
jobsRouter.get('/all', jobsController.getAllJobsController);
jobsRouter.get('/recentJobs', jobsController.getRecentJobsController);
jobsRouter.get('/all/freelancer', getCurrentFreelancer, requireActiveFreelancer, jobsController.getFreelancerAllJobsController);
jobsRouter.get('/freelancer/instant', getCurrentFreelancer, requireActiveFreelancer, jobsController.getFreelancerInstantJobsController);
jobsRouter.get('/freelancer/:id', getCurrentFreelancer, requireActiveFreelancer, jobsController.getFreelancerJobByIdController);

// Admin endpoints
jobsRouter.get('/admin/all', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYER_JOBS), jobsController.getAllJobsAdminController);
jobsRouter.get('/admin/details/:id', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_EMPLOYER_JOBS), jobsController.adminJobDetailsByIdController);
jobsRouter.put('/admin/status/:id', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYER_JOBS), jobsController.updateJobStatusController);
jobsRouter.patch('/admin/:id', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYER_JOBS), jobsController.adminUpdateJobByIdController);
jobsRouter.delete('/admin/:id', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_EMPLOYER_JOBS), jobsController.adminDeleteJobController);
jobsRouter.get('/admin/instant/booking', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INSTANT_BOOKINGS), jobsController.adminGetInstanyJobsController);
jobsRouter.put('/admin/instant/status/:id', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_INSTANT_BOOKINGS), jobsController.adminChangeJobStatusController);
jobsRouter.patch('/admin/instant/:id', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_INSTANT_BOOKINGS), jobsController.adminUpdateInstantJobController);

router.use("/v1/jobs", jobsRouter);

// ======================== 7. JOB APPLICATION ROUTES ========================
const jobApplicationRouter = express.Router();

jobApplicationRouter.post("/apply/:jobId", getCurrentFreelancer, requireActiveFreelancer, jobApplicationController.applyToJobController);
jobApplicationRouter.get("/applicants/:jobId", getCurrentClient, jobApplicationController.getApplicantsForJobController);
jobApplicationRouter.get("/freelancer", getCurrentFreelancer, requireActiveFreelancer, jobApplicationController.getJobsAppliedByFreelancerController);
jobApplicationRouter.post("/shortlist", getCurrentClient, jobApplicationController.shortlistFreelancerController);
jobApplicationRouter.post("/verifyPayment", jobApplicationController.verifyPaymentController);
jobApplicationRouter.delete("/withdraw/:jobId", getCurrentFreelancer, requireActiveFreelancer, jobApplicationController.withDrawApplicationController);
jobApplicationRouter.get('/freelancer/confirm/:jobId', getCurrentFreelancer, requireActiveFreelancer, jobApplicationController.freelancerAcceptJobController);
jobApplicationRouter.get('/freelancer/reject/:jobId', getCurrentFreelancer, requireActiveFreelancer, jobApplicationController.freelancerRejectJobController);
jobApplicationRouter.post('/freelancer/verifyStartOtp/:bookingId', getCurrentFreelancer, requireActiveFreelancer, jobApplicationController.verifyStartOtpController);
jobApplicationRouter.post('/freelancer/completeOtp/:bookingId', getCurrentFreelancer, requireActiveFreelancer, jobApplicationController.verifyCompletionOtpController);

// Admin job application routes
jobApplicationRouter.get('/admin/all', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_JOB_APPLICATIONS), jobApplicationController.adminGetAllJobController);
jobApplicationRouter.get('/admin/details/:id', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_JOB_APPLICATIONS), jobApplicationController.adminGetJobDetailsController);
jobApplicationRouter.get('/admin/cancel/:jobId', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_JOB_APPLICATIONS), jobApplicationController.adminCancelJobController);

router.use("/v1/jobApplication", jobApplicationRouter);

// ======================== 7.1 CHAT COMPATIBILITY ROUTES ========================
const chatRouter = express.Router();

chatRouter.post("/send-message", isUserId, async (req, res, next) => {
  try {
    const isYaar = req.userType === "Yaar";
    const role = isYaar ? "expert" : "user";
    const {
      conversation_id,
      conversationId: directConvId,
      chatParticipantId: directPartId,
      mutual_match_id,
      receiver_id,
      receiverId: directReceiverId,
      message_text,
      message: directMessage,
      message_type,
      messageType = "text",
      tempId = null,
      booking_id,
      bookingId: directBookingId,
    } = req.body;

    const effectiveMessage = String(message_text || directMessage || "").trim();
    if (!effectiveMessage) {
      return res.status(400).json({ success: false, message: "Message cannot be empty" });
    }

    const partnerId = directReceiverId || receiver_id;
    let effectiveConvId = directConvId || directPartId || conversation_id || mutual_match_id;
    let userId = req.userId;
    let freelancerId = partnerId;

    if (isYaar) {
      userId = partnerId;
      freelancerId = req.userId;
    }

    if (effectiveConvId && (String(effectiveConvId).startsWith("chat_booking_") || String(effectiveConvId).startsWith("booking_"))) {
      const parsed = kdChatModel.parseConversationId(effectiveConvId);
      if (parsed.bookingId) {
        const bookings = await db.query(
          "SELECT userId, freelancerId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
          [parsed.bookingId, parsed.bookingId]
        );
        if (bookings && bookings.length > 0) {
          userId = bookings[0].userId;
          freelancerId = bookings[0].freelancerId;
        }
      }
    } else if (effectiveConvId && String(effectiveConvId).startsWith("chat_")) {
      const parsed = kdChatModel.parseConversationId(effectiveConvId);
      if (parsed.userId) userId = parsed.userId;
      if (parsed.freelancerId) freelancerId = parsed.freelancerId;
    } else if (directBookingId || booking_id) {
      const bId = directBookingId || booking_id;
      effectiveConvId = `chat_booking_${bId}`;
      const bookings = await db.query(
        "SELECT userId, freelancerId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
        [bId, bId]
      );
      if (bookings && bookings.length > 0) {
        userId = bookings[0].userId;
        freelancerId = bookings[0].freelancerId;
      }
    } else if (userId && freelancerId) {
      effectiveConvId = kdChatModel.getConversationId(userId, freelancerId);
    }

    if (!effectiveConvId || !userId || !freelancerId) {
      return res.status(400).json({ success: false, message: "Invalid chat participant IDs" });
    }

    const savedMessage = await kdChatModel.saveMessage({
      chatParticipantId: effectiveConvId,
      userId,
      freelancerId,
      sender: role,
      message: effectiveMessage,
      messageType: message_type || messageType || "text",
      tempId: tempId ? String(tempId) : null,
    });

    const formattedPayload = {
      ...savedMessage,
      conversation_id: effectiveConvId,
      mutual_match_id: effectiveConvId,
      booking_id: directBookingId || booking_id,
      sender_id: savedMessage.senderId,
      receiver_id: savedMessage.receiverId,
      message_text: savedMessage.message,
      sent_at: savedMessage.createdAt,
    };

    // Socket broadcasting
    const io = getGlobalSocketIO();
    if (io) {
      io.to(effectiveConvId).emit("messageSent", formattedPayload);
      io.to(effectiveConvId).emit("newMessage", formattedPayload);
      io.to(effectiveConvId).emit("new_message", formattedPayload);
      io.to(effectiveConvId).emit("message", formattedPayload);
      io.to(effectiveConvId).emit("receiveMessage", formattedPayload);
    }

    // Push notification to recipient
    const recipientId = isYaar ? userId : freelancerId;
    const recipientUserType = isYaar ? "Employer" : "Yaar";
    const senderName = isYaar
      ? [req.freelancer?.firstName, req.freelancer?.lastName].filter(Boolean).join(" ").trim() || "Your Yaar"
      : [req.user?.firstName, req.user?.lastName].filter(Boolean).join(" ").trim() || "A Client";

    UserNotificationService.sendToUser(recipientId, recipientUserType, {
      type: "chat_message",
      title: `💬 New message from ${senderName}`,
      body: effectiveMessage,
      data: {
        type: "chat_message",
        conversationId: effectiveConvId,
        senderId: req.userId,
        bookingId: directBookingId || booking_id,
      },
    }).catch(console.error);

    res.status(200).json({
      success: true,
      message: "Message sent successfully",
      data: formattedPayload,
      result: formattedPayload,
    });
  } catch (error) {
    next(error);
  }
});

chatRouter.get(["/:id/messages", "/messages"], isUserId, async (req, res, next) => {
  try {
    const rawId = req.params.id || req.query.conversationId || req.query.conversation_id || req.query.id;
    const role = req.userType === "Yaar" ? "expert" : "user";

    let convId = String(rawId || "");
    if (convId.startsWith("chat_booking_") || convId.startsWith("booking_")) {
      // It is already booking-scoped! Keep it as is
    } else if (!convId.startsWith("chat_") && convId.length > 0) {
      const bookings = await db.query(
        "SELECT _id, userId, freelancerId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
        [convId, convId]
      );
      if (bookings && bookings.length > 0) {
        convId = `chat_booking_${bookings[0]._id}`;
      } else {
        // Check if rawId is the partner user ID
        if (req.userType === "Yaar") {
          const clients = await db.query("SELECT _id FROM tbl_clients WHERE _id = ? LIMIT 1", [convId]);
          if (clients && clients.length > 0) {
            convId = kdChatModel.getConversationId(convId, req.userId);
          }
        } else {
          const yaars = await db.query("SELECT _id FROM tbl_yaars WHERE _id = ? LIMIT 1", [convId]);
          if (yaars && yaars.length > 0) {
            convId = kdChatModel.getConversationId(req.userId, convId);
          }
        }

        if (!convId.startsWith("chat_")) {
          const userConvs = await kdChatModel.listConversations(req.userId, role);
          if (userConvs.length > 0) {
            convId = userConvs[0]._id;
          }
        }
      }
    }

    if (!convId || !convId.startsWith("chat_")) {
      return res.status(200).json({
        success: true,
        data: { messages: [], list: [] },
        result: { messages: [], list: [] },
        messages: [],
      });
    }

    const payload = await kdChatModel.getConversationPayload(convId, role);
    // Automatically mark conversation as read for the requesting user/expert
    await kdChatModel.markConversationSeen(convId, role).catch(console.error);

    const formattedMessages = (payload.messages || []).map((m) => ({
      ...m,
      message_id: m._id,
      conversation_id: convId,
      mutual_match_id: convId,
      sender_id: m.senderId,
      receiver_id: m.receiverId,
      message_text: m.message,
      sent_at: m.createdAt,
      is_read: m.read ? 1 : 0,
    }));

    res.status(200).json({
      success: true,
      data: { ...payload, messages: formattedMessages, list: formattedMessages },
      result: { ...payload, messages: formattedMessages, list: formattedMessages },
      messages: formattedMessages,
    });
  } catch (error) {
    next(error);
  }
});

chatRouter.get("/list", isUserId, async (req, res, next) => {
  try {
    const role = req.userType === "Yaar" ? "expert" : "user";
    const conversations = await kdChatModel.listConversations(req.userId, role);
    res.status(200).json({
      success: true,
      data: conversations,
      result: conversations,
      conversations,
    });
  } catch (error) {
    next(error);
  }
});

const handleMarkRead = async (req, res, next) => {
  try {
    const convId = req.body?.conversationId || req.query?.conversationId || req.body?.conversation_id || req.query?.conversation_id || req.params?.id || req.params?.conversationId;
    if (convId) {
      const role = req.userType === "Yaar" ? "expert" : "user";
      await kdChatModel.markConversationSeen(convId, role);
    }
    res.status(200).json({ success: true, message: "Marked as read" });
  } catch (error) {
    next(error);
  }
};

chatRouter.all("/read", isUserId, handleMarkRead);
chatRouter.all("/markAsRead", isUserId, handleMarkRead);
chatRouter.all("/mark-read", isUserId, handleMarkRead);
chatRouter.all("/read/:id", isUserId, handleMarkRead);

chatRouter.get("/getUserConversations", getCurrentClient, async (req, res, next) => {
  try {
    const conversations = await kdChatModel.listConversations(req.userId, "user");
    res.status(200).json({ result: conversations, conversations });
  } catch (error) {
    next(error);
  }
});

chatRouter.get("/getFreelancerConversations", getCurrentFreelancer, async (req, res, next) => {
  try {
    const conversations = await kdChatModel.listConversations(req.userId, "expert");
    res.status(200).json({ result: conversations, conversations });
  } catch (error) {
    next(error);
  }
});

chatRouter.get("/getUserConversations/:conversationId", getCurrentClient, async (req, res, next) => {
  try {
    if (!kdChatModel.assertParticipantAccess(req.params.conversationId, req.userId, "user")) {
      return res.status(403).json({ message: "You cannot access this conversation" });
    }

    await kdChatModel.markConversationSeen(req.params.conversationId, "user").catch(console.error);
    const payload = await kdChatModel.getConversationPayload(req.params.conversationId, "user");
    res.status(200).json(payload);
  } catch (error) {
    next(error);
  }
});

chatRouter.get("/getFreelancerConversations/:conversationId", getCurrentFreelancer, async (req, res, next) => {
  try {
    if (!kdChatModel.assertParticipantAccess(req.params.conversationId, req.userId, "expert")) {
      return res.status(403).json({ message: "You cannot access this conversation" });
    }

    await kdChatModel.markConversationSeen(req.params.conversationId, "expert").catch(console.error);
    const payload = await kdChatModel.getConversationPayload(req.params.conversationId, "expert");
    res.status(200).json(payload);
  } catch (error) {
    next(error);
  }
});

chatRouter.get("/createUserConversation/:recipientId", getCurrentClient, (req, res) => {
  const conversationId = kdChatModel.getConversationId(req.userId, req.params.recipientId);
  res.status(200).json({ _id: conversationId, conversation: conversationId });
});

chatRouter.get("/createFreelancerConversation/:recipientId", getCurrentFreelancer, (req, res) => {
  const conversationId = kdChatModel.getConversationId(req.params.recipientId, req.userId);
  res.status(200).json({ _id: conversationId, conversation: conversationId });
});

chatRouter.post("/upload", isUserId, upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Attachment file is required" });
    }

    const { url } = await uploadToBunny(req.file.path, req.file.originalname, "chat_attachments");
    return res.status(200).json({
      url,
      name: req.file.originalname,
      mime: req.file.mimetype || "application/octet-stream",
      size: req.file.size || 0,
    });
  } catch (error) {
    next(error);
  }
});

router.use("/v1/chat", chatRouter);
router.use("/chat", chatRouter);

// ======================== 8. USER SUPPORT ROUTES ========================
const supportRouter = express.Router();
supportRouter.get("/conversation", isUserId, supportChatController.getOrCreateConversation);
supportRouter.get("/messages", isUserId, supportChatController.getMessages);
supportRouter.post("/close", isUserId, supportChatController.closeUserConversation);
supportRouter.post("/reopen", isUserId, supportChatController.reopenConversation);
supportRouter.post("/start", isUserId, supportChatController.startMySupportChat);
supportRouter.get("/my", isUserId, supportChatController.getMySupportChats);
supportRouter.get("/chat/:id", isUserId, supportChatController.getMySupportChatById);
supportRouter.post("/message", isUserId, supportChatController.sendUserMessage);
supportRouter.post("/upload", isUserId, upload.single("file"), supportChatController.uploadSupportAttachment);

router.use("/v1/support", supportRouter);
router.use("/support", supportRouter);

// ======================== 9. AADHAAR ROUTES ========================
const aadharRouter = express.Router();
aadharRouter.get("/", getCurrentFreelancer, aadharController.verifyAadharController);
aadharRouter.post("/initiate", getCurrentFreelancer, aadharController.verifyAadharController);
aadharRouter.get("/complete", aadharController.aadharCompleteLandingController);
aadharRouter.get("/return", aadharController.aadharCompleteLandingController);
aadharRouter.post("/webhook/:id", aadharController.aadharWebhookController);
aadharRouter.post("/user/webhook/:id", aadharController.clientAadharWebhookController);

router.use("/v1/aadhar", aadharRouter);
router.use("/aadhar", aadharRouter);
router.use("/v1/verification/aadhaar", aadharRouter);
router.use("/verification/aadhaar", aadharRouter);
router.use("/v1/verification/aadhar", aadharRouter);
router.use("/verification/aadhar", aadharRouter);

// ======================== 10. ADDRESS ROUTES ========================
const addressRouter = express.Router();
addressRouter.get("/suggest", addressController.suggestLocationController);
addressRouter.get("/details", addressController.placeDetailsController);
addressRouter.get("/reverseGeo", addressController.convertLatLonToCityController);
addressRouter.get("/nearbyPlaces", addressController.nearbyPlacesController);
addressRouter.get("/nearbyVenues", addressController.nearbyPlacesController);

router.use("/v1/address", addressRouter);

// ======================== 11. SERVICE BOOKING ROUTES ========================
const serviceBookingRouter = express.Router();

// User
serviceBookingRouter.post('/bookService', getCurrentClient, serviceBookingController.createBookingController);
serviceBookingRouter.post('/verifyPayment', serviceBookingController.verifyPaymentController);
serviceBookingRouter.get('/user', getCurrentClient, serviceBookingController.getUserBookingsController);
serviceBookingRouter.get('/user/active', getCurrentClient, serviceBookingController.getUserActiveBookingsController);
serviceBookingRouter.get('/user/details/:id', serviceBookingController.getUserBookingDetailsController);

// Cancel & Compatibility routes
serviceBookingRouter.post('/cancel', isUserId, serviceBookingController.cancelBookingCompatibilityController);
serviceBookingRouter.post('/cancel/:bookingId', isUserId, serviceBookingController.cancelBookingCompatibilityController);
serviceBookingRouter.post(['/user/cancel', '/user/cancel/:bookingId'], getCurrentClient, serviceBookingController.userCancelBookingController);
serviceBookingRouter.post('/user/dispute/:bookingId', getCurrentClient, serviceBookingController.userRaiseDisputeController);
serviceBookingRouter.post('/startSession/:bookingId', serviceBookingController.startSessionController);
serviceBookingRouter.post('/completeSession/:bookingId', serviceBookingController.completeSessionController);

// Reschedule
serviceBookingRouter.post('/user/reschedule/request/:bookingId', getCurrentClient, (req, res, next) => {
  req.body.bookingId = req.params.bookingId;
  next();
}, serviceBookingController.requestRescheduleController);
serviceBookingRouter.post('/user/reschedule/respond/:bookingId', getCurrentClient, (req, res, next) => {
  req.body.bookingId = req.params.bookingId;
  next();
}, serviceBookingController.respondRescheduleController);

// Yaar
serviceBookingRouter.get('/freelancer', getCurrentFreelancerIncludingSuspended, serviceBookingController.getFreelancerBookingsController);
serviceBookingRouter.get('/freelancer/details/:id', serviceBookingController.getUserBookingDetailsController);
serviceBookingRouter.post(['/freelancer/confirm/:bookingId', '/freelancer/confirm'], getCurrentFreelancerIncludingSuspended, serviceBookingController.freelancerConfirmBookingController);
serviceBookingRouter.post(['/freelancer/cancel', '/freelancer/cancel/:bookingId'], getCurrentFreelancerIncludingSuspended, serviceBookingController.freelancerCancelBookingController);
serviceBookingRouter.post(['/freelancer/verifyStartOtp/:bookingId', '/freelancer/verifyStartOtp'], getCurrentFreelancerIncludingSuspended, (req, res, next) => {
  req.body.bookingId = req.params.bookingId || req.body?.bookingId;
  next();
}, serviceBookingController.verifyStartOtpController);
serviceBookingRouter.post(['/freelancer/completeOtp/:bookingId', '/freelancer/completeOtp'], getCurrentFreelancerIncludingSuspended, (req, res, next) => {
  req.body.bookingId = req.params.bookingId || req.body?.bookingId;
  next();
}, serviceBookingController.verifyCompletionOtpController);
serviceBookingRouter.post('/freelancer/reschedule/request/:bookingId', getCurrentFreelancer, requireActiveFreelancer, (req, res, next) => {
  req.body.bookingId = req.params.bookingId;
  next();
}, serviceBookingController.requestRescheduleController);
serviceBookingRouter.post('/freelancer/reschedule/respond/:bookingId', getCurrentFreelancer, requireActiveFreelancer, (req, res, next) => {
  req.body.bookingId = req.params.bookingId;
  next();
}, serviceBookingController.respondRescheduleController);

// Admin
serviceBookingRouter.get('/admin/all', authenticateAdmin, requirePermission([PERMISSIONS.VIEW_SERVICE_BOOKINGS, PERMISSIONS.VIEW_DISPUTES]), serviceBookingController.adminGetAllController);
serviceBookingRouter.get('/admin/refunds', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PAYMENTS), serviceBookingController.adminListClientRefundRequestsController);
serviceBookingRouter.patch('/admin/refunds/:refundId', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_WITHDRAWALS), serviceBookingController.adminUpdateClientRefundRequestController);
serviceBookingRouter.get('/admin/details/:id', authenticateAdmin, requirePermission([PERMISSIONS.VIEW_SERVICE_BOOKINGS, PERMISSIONS.VIEW_DISPUTES]), serviceBookingController.adminGetDetailsByIdController);
serviceBookingRouter.get('/admin/cancel/:bookingId', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SERVICE_BOOKINGS), serviceBookingController.adminCancelBookingController);
serviceBookingRouter.post('/admin/dispute/:bookingId/settle', authenticateAdmin, requirePermission([PERMISSIONS.MANAGE_SERVICE_BOOKINGS, PERMISSIONS.MANAGE_DISPUTES]), serviceBookingController.adminSettleDisputeController);
serviceBookingRouter.delete('/admin/:id', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SERVICE_BOOKINGS), serviceBookingController.adminDeleteBookingController);
serviceBookingRouter.post('/admin/bulk-delete', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SERVICE_BOOKINGS), serviceBookingController.adminBulkDeleteBookingsController);

// Wildcard / Details routes MUST be at the end
serviceBookingRouter.get(['/details/:id', '/:id'], serviceBookingController.getUserBookingDetailsController);

// Admin Booking Chat View & Moderation
serviceBookingRouter.get('/admin/chat/:bookingId', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_SERVICE_BOOKINGS), serviceBookingController.adminGetBookingChatController);
serviceBookingRouter.patch('/admin/chat/messages/:messageId', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SERVICE_BOOKINGS), serviceBookingController.adminEditBookingChatMessageController);
serviceBookingRouter.delete('/admin/chat/messages/:messageId', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SERVICE_BOOKINGS), serviceBookingController.adminDeleteBookingChatMessageController);
serviceBookingRouter.post('/admin/chat/:bookingId/message', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_SERVICE_BOOKINGS), serviceBookingController.adminSendBookingChatMessageController);

// Generic booking detail route (MUST BE LAST to avoid intercepting named endpoints like /freelancer or /admin)
serviceBookingRouter.get('/:id', isUserId, serviceBookingController.getUserBookingDetailsController);

router.use("/v1/bookings", serviceBookingRouter);
router.use("/v1/serviceBooking", serviceBookingRouter);

// ======================== 12. TRANSACTION ROUTES ========================
const transactionRouter = express.Router();
transactionRouter.get('/freelancer', getCurrentFreelancer, transactionController.freelancerGetAllTransactionsController);
transactionRouter.get('/wallet', getCurrentFreelancer, transactionController.freelancerGetAllWalletTransactionsController);
transactionRouter.get('/customer-wallet', getCurrentClient, transactionController.customerGetWalletController);
transactionRouter.get('/customer-wallet/transactions', getCurrentClient, transactionController.customerGetWalletTransactionsController);
transactionRouter.post('/customer-wallet/withdraw', getCurrentClient, transactionController.customerCreateWalletWithdrawalController);
transactionRouter.get('/user', getCurrentClient, transactionController.userGetAllTransactionsController);
transactionRouter.get('/admin', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PAYMENTS), transactionController.adminGetAllWalletTransactionsController);
transactionRouter.get('/admin/payments', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PAYMENTS), transactionController.adminGetAllPaymentsController);
transactionRouter.get('/admin/freelancer/:freelancerId', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PAYMENTS), transactionController.adminGetFreelancerTransactionsController);
transactionRouter.get('/admin/employer/:employerId', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PAYMENTS), transactionController.adminGetEmployerTransactionsController);
transactionRouter.get('/admin/customer-wallet/:employerId', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PAYMENTS), transactionController.adminGetClientWalletController);
transactionRouter.get('/admin/customer-wallet/:employerId/transactions', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PAYMENTS), transactionController.adminGetClientWalletTransactionsController);
transactionRouter.put('/admin/status/:id', authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_WITHDRAWALS), transactionController.adminChangeStatusController);
transactionRouter.get('/admin/details/:id', authenticateAdmin, requirePermission(PERMISSIONS.VIEW_PAYMENTS), transactionController.adminGetDetailsByIdController);

router.use("/v1/financials", transactionRouter);
router.use("/v1/transactions", transactionRouter);

// ======================== 13. INVOICE ROUTES ========================
const invoiceRouter = express.Router();
invoiceRouter.get("/admin/all", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INVOICES), invoiceController.adminListInvoicesController);
invoiceRouter.get("/admin/template-settings", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INVOICES), invoiceController.adminGetTemplateSettingsController);
invoiceRouter.put("/admin/template-settings/draft", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_INVOICES), invoiceController.adminSaveTemplateDraftController);
invoiceRouter.post("/admin/template-settings/publish", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_INVOICES), invoiceController.adminPublishTemplateSettingsController);
invoiceRouter.get("/admin/preview-bookings", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INVOICES), invoiceController.adminListPreviewBookingsController);
invoiceRouter.get("/admin/preview-booking", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INVOICES), invoiceController.adminPreviewBookingInvoiceController);
invoiceRouter.get("/admin/download-preview-booking", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INVOICES), invoiceController.adminDownloadPreviewInvoiceController);
invoiceRouter.get("/admin/export", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INVOICES), invoiceController.adminExportInvoicesController);
invoiceRouter.get("/admin/details/:id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INVOICES), invoiceController.adminGetInvoiceController);
invoiceRouter.get("/admin/download/:id", authenticateAdmin, requirePermission(PERMISSIONS.VIEW_INVOICES), invoiceController.adminDownloadInvoiceController);
invoiceRouter.post("/admin/regenerate/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_INVOICES), invoiceController.adminRegenerateInvoiceController);
invoiceRouter.post("/admin/resend/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_INVOICES), invoiceController.adminResendInvoiceController);
invoiceRouter.post("/admin/void/:id", authenticateAdmin, requirePermission(PERMISSIONS.MANAGE_INVOICES), invoiceController.adminVoidInvoiceController);
invoiceRouter.get("/", isUserId, invoiceController.listMyInvoicesController);
invoiceRouter.get("/refund/transaction/:transactionId/download", isUserId, invoiceController.downloadMyRefundInvoiceByTransactionController);
invoiceRouter.get("/:id/download", isUserId, invoiceController.downloadMyInvoiceController);
invoiceRouter.post("/:id/resend", isUserId, invoiceController.resendMyInvoiceController);
invoiceRouter.get("/:id", isUserId, invoiceController.getMyInvoiceController);

router.use("/v1/invoices", invoiceRouter);

// ======================== 14. REVIEW ROUTES ========================
const serviceReviewRouter = express.Router();
serviceReviewRouter.post('/', getCurrentClient, reviewController.addServiceReviewController);
serviceReviewRouter.get('/my', getCurrentFreelancer, reviewController.getMyFreelancerReviewsController);
serviceReviewRouter.get('/', getCurrentFreelancer, reviewController.getMyFreelancerReviewsController);
router.use("/v1/serviceReview", serviceReviewRouter);
router.use("/serviceReview", serviceReviewRouter);

const jobReviewRouter = express.Router();
jobReviewRouter.post('/', getCurrentClient, reviewController.addJobReviewController);
router.use("/v1/jobReview", jobReviewRouter);
router.use("/jobReview", jobReviewRouter);

const clientReviewRouter = express.Router();
clientReviewRouter.post('/', getCurrentFreelancerIncludingSuspended, reviewController.addClientReviewController);
clientReviewRouter.get('/my', getCurrentClient, reviewController.getMyClientReviewsController);
clientReviewRouter.get('/', getCurrentClient, reviewController.getMyClientReviewsController);
router.use("/v1/clientReview", clientReviewRouter);
router.use("/clientReview", clientReviewRouter);

// Global aliases for client & yaar reviews
router.get(["/v1/reviews/client", "/reviews/client"], getCurrentClient, reviewController.getMyClientReviewsController);
router.get(["/v1/reviews/yaar", "/reviews/yaar"], getCurrentFreelancer, reviewController.getMyFreelancerReviewsController);


// ======================== 15. DASHBOARD ROUTES ========================
const dashboardRouter = express.Router();
dashboardRouter.get('/user', getCurrentClient, dashboardController.getUserDashboardController);
dashboardRouter.get('/freelancer', getCurrentFreelancerIncludingSuspended, dashboardController.getFreelancerDashboardController);
router.use("/v1/dashboard", dashboardRouter);
router.use("/dashboard", dashboardRouter);

// ======================== 16. NOTIFICATION ROUTES ========================
const notificationRouter = express.Router();
notificationRouter.get("/", isUserId, notificationController.getMyNotificationsController);
notificationRouter.get("/unread-count", isUserId, notificationController.getUnreadNotificationCountController);
notificationRouter.patch("/read-all", isUserId, notificationController.markAllNotificationsReadController);
notificationRouter.put("/read-all", isUserId, notificationController.markAllNotificationsReadController);
notificationRouter.patch("/:notificationId/read", isUserId, notificationController.markNotificationReadController);
notificationRouter.put("/:notificationId/read", isUserId, notificationController.markNotificationReadController);

router.use("/v1/notifications", notificationRouter);
router.use("/notifications", notificationRouter);

export default router;
