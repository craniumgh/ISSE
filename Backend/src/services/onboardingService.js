import crypto from "crypto";
import db from "../config/db.js";

const generateId = () => crypto.randomBytes(12).toString("hex");

const CLIENT_REQUIRED_STEPS = [
  "IDENTITY",
  "PROFILE",
  "FACE_VERIFICATION",
  "ABOUT",
  "LOCATION",
  "INTERESTS",
  "LOOKING_FOR",
  "NOTIFICATIONS",
];

const YAAR_REQUIRED_STEPS = [
  "AGREEMENT",
  "IDENTITY",
  "PROFILE",
  "PHOTOS",
  "FACE_VERIFICATION",
  "ACTIVITIES",
  "OFFERING",
  "PRICING",
  "AVAILABILITY",
  "MEETING_AREAS",
  "PREVIEW",
  "READY",
  "ADMIN_PENDING",
];

const CLIENT_STEP_ROUTES = {
  IDENTITY: "/onboarding/verify-identity",
  PROFILE: "/onboarding/create-profile",
  FACE_VERIFICATION: "/onboarding/face-verification",
  PHOTOS: "/onboarding/add-photos",
  ABOUT: "/onboarding/about-you",
  LOCATION: "/onboarding/location",
  INTERESTS: "/onboarding/interests",
  LOOKING_FOR: "/onboarding/looking-for",
  NOTIFICATIONS: "/onboarding/notifications",
  COMPLETE: "/home",
};

const YAAR_STEP_ROUTES = {
  AGREEMENT: "/yaar-agreement",
  IDENTITY: "/yaar-identity-verification",
  PROFILE: "/yaar-profile-creation",
  PHOTOS: "/yaar-upload-photos",
  FACE_VERIFICATION: "/yaar-face-verification",
  ACTIVITIES: "/yaar-activities",
  OFFERING: "/yaar-create-offering",
  PRICING: "/yaar-set-price",
  AVAILABILITY: "/yaar-set-availability",
  MEETING_AREAS: "/yaar-meeting-areas",
  PREVIEW: "/yaar-profile-preview",
  READY: "/yaar-profile-ready",
  ADMIN_PENDING: "/yaar-admin-approval-pending",
  COMPLETE: "/yaar-home-dashboard",
};

let tableEnsurePromise = null;
export const ensureOnboardingTable = async () => {
  if (tableEnsurePromise) return tableEnsurePromise;
  tableEnsurePromise = (async () => {
    await db.query(`
      CREATE TABLE IF NOT EXISTS tbl_user_onboarding_states (
        user_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
        role ENUM('client', 'yaar') NOT NULL,
        current_step INT NOT NULL DEFAULT 1,
        completed_steps JSON NOT NULL,
        required_steps JSON NOT NULL,
        is_identity_verified BOOLEAN DEFAULT FALSE,
        is_profile_completed BOOLEAN DEFAULT FALSE,
        is_onboarding_complete BOOLEAN DEFAULT FALSE,
        is_published BOOLEAN DEFAULT FALSE,
        resume_route VARCHAR(100) NOT NULL DEFAULT '/onboarding/identity',
        version INT NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_onboarding_role (role),
        INDEX idx_onboarding_complete (is_onboarding_complete)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure client table has interests/looking_for JSON columns if not present
    const clientColumns = await db.query("SHOW COLUMNS FROM tbl_clients");
    const clientColNames = new Set((clientColumns || []).map((c) => c.Field));
    if (!clientColNames.has("interests")) {
      await db.query("ALTER TABLE tbl_clients ADD COLUMN interests JSON NULL AFTER bio");
    }
    if (!clientColNames.has("lookingFor")) {
      await db.query("ALTER TABLE tbl_clients ADD COLUMN lookingFor JSON NULL AFTER interests");
    }
    if (!clientColNames.has("isNotificationsEnabled")) {
      await db.query("ALTER TABLE tbl_clients ADD COLUMN isNotificationsEnabled BOOLEAN DEFAULT FALSE AFTER lookingFor");
    }

    // Ensure yaars table has isAvailableNow / isPreviewed / isReady / admin approval support columns
    const yaarColumns = await db.query("SHOW COLUMNS FROM tbl_yaars");
    const yaarColNames = new Set((yaarColumns || []).map((c) => c.Field));
    if (!yaarColNames.has("isAvailableNow")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN isAvailableNow BOOLEAN DEFAULT FALSE");
    }
    if (!yaarColNames.has("serviceListingSkipped")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN serviceListingSkipped BOOLEAN DEFAULT FALSE");
    }
    if (!yaarColNames.has("price")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN price DECIMAL(10,2) DEFAULT 0.00");
    }
    if (!yaarColNames.has("serviceLocation")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN serviceLocation VARCHAR(500) NULL");
    }
    if (!yaarColNames.has("serviceRadius")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN serviceRadius INT DEFAULT 20");
    }
    if (!yaarColNames.has("serviceRangeType")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN serviceRangeType ENUM('radius', 'city', 'state', 'country') DEFAULT 'radius'");
    }
    if (!yaarColNames.has("blackoutDates")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN blackoutDates JSON NULL");
    }
    if (!yaarColNames.has("schedules")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN schedules JSON NULL");
    }
    if (!yaarColNames.has("expectations")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN expectations TEXT NULL");
    }
    if (!yaarColNames.has("offeringDescription")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN offeringDescription TEXT NULL");
    }
    if (!yaarColNames.has("isPreviewed")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN isPreviewed BOOLEAN DEFAULT FALSE");
    }
    if (!yaarColNames.has("isReady")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN isReady BOOLEAN DEFAULT FALSE");
    }
    if (!yaarColNames.has("activityServices")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN activityServices JSON NULL");
    }
    if (!yaarColNames.has("adminRejectionReason")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN adminRejectionReason TEXT NULL AFTER status");
    }
    if (!yaarColNames.has("updated_at")) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP");
    }
  })().catch((err) => {
    tableEnsurePromise = null;
    throw err;
  });
  return tableEnsurePromise;
};

const isTruthy = (v) => v === true || v === 1 || v === "1" || String(v).toLowerCase() === "true";

export const getClientOnboardingState = async (userId) => {
  await ensureOnboardingTable();

  const [client] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
  if (!client) {
    throw new Error("Client account not found");
  }

  const parseJsonOrList = (val) => {
    if (!val) return [];
    if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
    if (typeof val === "string" && val.trim().length > 0) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
      } catch (_) {}
      return val.split(",").map((s) => s.trim()).filter((s) => s && s !== "[]");
    }
    return [];
  };

  const [passedClientAadhaar] = await db.query(
    `SELECT attempt_id FROM tbl_aadhaar_verification_attempts
     WHERE actor_type = 'client' AND actor_id = ? AND status IN ('completed', 'success', 'passed', 'approved')
     LIMIT 1`,
    [userId]
  ).catch(() => []);

  const [passedClientFace] = await db.query(
    `SELECT attempt_id FROM tbl_face_verification_attempts
     WHERE actor_type = 'client' AND actor_id = ? AND (status IN ('approved', 'passed', 'success') OR match_score >= 50)
     LIMIT 1`,
    [userId]
  ).catch(() => []);

  const isAadhaarVerified = isTruthy(client.isAadharVerified) || isTruthy(client.isVerified);
  const isFaceVerified = isTruthy(client.isSelfieVerified) || Boolean(passedClientFace && passedClientFace.length > 0);
  const isProfileComplete = Boolean(client.firstName && client.gender && client.dob);
  const hasPhotos = Boolean(client.profile);
  const hasBio = Boolean(String(client.bio || "").trim());
  const hasLocation = Boolean(client.city && client.state);
  const hasInterests = parseJsonOrList(client.interests).length > 0;
  const hasLookingFor = parseJsonOrList(client.lookingFor).length > 0;
  const hasNotifications = isTruthy(client.isNotificationsEnabled) || Boolean(client.fcm);

  const completed = [];
  if (isAadhaarVerified) completed.push("IDENTITY");
  if (isProfileComplete) completed.push("PROFILE");
  if (isFaceVerified) completed.push("FACE_VERIFICATION");
  if (hasPhotos) completed.push("PHOTOS");
  if (hasBio) completed.push("ABOUT");
  if (hasLocation) completed.push("LOCATION");
  if (hasInterests) completed.push("INTERESTS");
  if (hasLookingFor) completed.push("LOOKING_FOR");
  if (hasNotifications) completed.push("NOTIFICATIONS");

  // Determine next required step
  let firstIncomplete = CLIENT_REQUIRED_STEPS.find((step) => !completed.includes(step));
  const isComplete = !firstIncomplete;
  const resumeRoute = isComplete ? CLIENT_STEP_ROUTES.COMPLETE : CLIENT_STEP_ROUTES[firstIncomplete];
  const currentStep = isComplete ? CLIENT_REQUIRED_STEPS.length : CLIENT_REQUIRED_STEPS.indexOf(firstIncomplete) + 1;

  // Upsert to DB
  await db.query(
    `INSERT INTO tbl_user_onboarding_states
      (user_id, role, current_step, completed_steps, required_steps, is_identity_verified, is_profile_completed, is_onboarding_complete, is_published, resume_route, version)
     VALUES (?, 'client', ?, ?, ?, ?, ?, ?, FALSE, ?, 1)
     ON DUPLICATE KEY UPDATE
      current_step = VALUES(current_step),
      completed_steps = VALUES(completed_steps),
      is_identity_verified = VALUES(is_identity_verified),
      is_profile_completed = VALUES(is_profile_completed),
      is_onboarding_complete = VALUES(is_onboarding_complete),
      resume_route = VALUES(resume_route),
      updated_at = NOW()`,
    [
      userId,
      currentStep,
      JSON.stringify(completed),
      JSON.stringify(CLIENT_REQUIRED_STEPS),
      isAadhaarVerified,
      isProfileComplete,
      isComplete,
      resumeRoute,
    ]
  );

  return {
    userId,
    role: "client",
    onboardingStatus: isComplete ? "completed" : "in_progress",
    currentStep,
    totalSteps: CLIENT_REQUIRED_STEPS.length,
    completedSteps: completed,
    requiredSteps: CLIENT_REQUIRED_STEPS,
    isIdentityVerified: isAadhaarVerified,
    isProfileCompleted: isProfileComplete,
    isFaceVerified,
    isOnboardingComplete: isComplete,
    resumeRoute,
    profileSnapshot: {
      firstName: client.firstName || "",
      lastName: client.lastName || "",
      gender: client.gender || "",
      dob: client.dob || null,
      city: client.city || "",
      state: client.state || "",
      profileImage: client.profile || "",
      bio: client.bio || "",
    },
  };
};

export const getYaarOnboardingState = async (yaarId) => {
  await ensureOnboardingTable();

  const [yaar] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [yaarId]);
  if (!yaar) {
    throw new Error("Yaar account not found");
  }

  const [passedYaarAadhaar] = await db.query(
    `SELECT attempt_id FROM tbl_aadhaar_verification_attempts
     WHERE actor_type = 'expert' AND actor_id = ? AND status IN ('completed', 'success', 'passed', 'approved')
     LIMIT 1`,
    [yaarId]
  ).catch(() => []);

  const [passedYaarFace] = await db.query(
    `SELECT attempt_id FROM tbl_face_verification_attempts
     WHERE actor_type = 'expert' AND actor_id = ? AND (status IN ('approved', 'passed', 'success') OR match_score >= 50)
     LIMIT 1`,
    [yaarId]
  ).catch(() => []);

  const isAgreementAccepted = isTruthy(yaar.isAgreementAccepted);
  const isAadhaarVerified = isTruthy(yaar.isAadharVerified) || isTruthy(yaar.isVerified);
  const isProfileComplete = Boolean(
    yaar.firstName &&
    yaar.gender &&
    yaar.dob &&
    yaar.city &&
    yaar.bio &&
    String(yaar.bio).trim().length >= 10
  );

  const portfolios = await db.query("SELECT _id FROM tbl_portfolios WHERE freelancerId = ?", [yaarId]);
  const hasPhotos = Boolean(yaar.profile || (portfolios && portfolios.length > 0));

  const isFaceVerified = isTruthy(yaar.isSelfieVerified) || Boolean(passedYaarFace && passedYaarFace.length > 0);

  const activities = await db.query("SELECT categoryId FROM tbl_yaar_categories WHERE freelancerId = ?", [yaarId]);
  const hasActivities = (activities && activities.length > 0) || Boolean(yaar.activities) || Boolean(yaar.interests) || Boolean(yaar.skills);

  const hasOfferings = Boolean(yaar.title || isTruthy(yaar.serviceListingSkipped) || Number(yaar.price) > 0 || (yaar.bio && yaar.bio.trim().length > 0));
  const hasPricing = Boolean(Number(yaar.price) > 0);
  const hasAvailability = Boolean(yaar.serviceLocation || yaar.city || yaar.blackoutDates || isTruthy(yaar.isAvailableNow));
  const hasMeetingAreas = Boolean(yaar.serviceLocation && (yaar.lat || yaar.city));

  const isPreviewed = isTruthy(yaar.isPreviewed) || isTruthy(yaar.status === "pending") || isTruthy(yaar.status === "active");
  const isReady = isTruthy(yaar.isReady) || isTruthy(yaar.status === "pending") || isTruthy(yaar.status === "active");
  const isSubmittedForAdmin = isTruthy(yaar.status === "pending") || isTruthy(yaar.status === "active");
  const isActive = isTruthy(yaar.status === "active");

  const completed = [];
  if (isAgreementAccepted) completed.push("AGREEMENT");
  if (isAadhaarVerified) completed.push("IDENTITY");
  if (isProfileComplete) completed.push("PROFILE");
  if (hasPhotos) completed.push("PHOTOS");
  if (isFaceVerified) completed.push("FACE_VERIFICATION");
  if (hasActivities) completed.push("ACTIVITIES");
  if (hasOfferings) completed.push("OFFERING");
  if (hasPricing) completed.push("PRICING");
  if (hasAvailability) completed.push("AVAILABILITY");
  if (hasMeetingAreas) completed.push("MEETING_AREAS");
  if (isPreviewed) completed.push("PREVIEW");
  if (isReady) completed.push("READY");
  if (isSubmittedForAdmin) completed.push("ADMIN_PENDING");

  let firstIncomplete = YAAR_REQUIRED_STEPS.find((step) => !completed.includes(step));
  const isComplete = isActive;
  const resumeRoute = isActive
    ? YAAR_STEP_ROUTES.COMPLETE
    : firstIncomplete
    ? YAAR_STEP_ROUTES[firstIncomplete]
    : YAAR_STEP_ROUTES.ADMIN_PENDING;

  const currentStep = isComplete
    ? YAAR_REQUIRED_STEPS.length
    : firstIncomplete
    ? YAAR_REQUIRED_STEPS.indexOf(firstIncomplete) + 1
    : YAAR_REQUIRED_STEPS.length;

  await db.query(
    `INSERT INTO tbl_user_onboarding_states
      (user_id, role, current_step, completed_steps, required_steps, is_identity_verified, is_profile_completed, is_onboarding_complete, is_published, resume_route, version)
     VALUES (?, 'yaar', ?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
      current_step = VALUES(current_step),
      completed_steps = VALUES(completed_steps),
      is_identity_verified = VALUES(is_identity_verified),
      is_profile_completed = VALUES(is_profile_completed),
      is_onboarding_complete = VALUES(is_onboarding_complete),
      is_published = VALUES(is_published),
      resume_route = VALUES(resume_route),
      updated_at = NOW()`,
    [
      yaarId,
      currentStep,
      JSON.stringify(completed),
      JSON.stringify(YAAR_REQUIRED_STEPS),
      isAadhaarVerified,
      isProfileComplete,
      isComplete,
      isActive,
      resumeRoute,
    ]
  );

  return {
    userId: yaarId,
    role: "yaar",
    adminStatus: yaar.status || "pending",
    adminRejectionReason: yaar.adminRejectionReason || null,
    onboardingStatus: isComplete ? "completed" : isSubmittedForAdmin ? "pending_approval" : "in_progress",
    currentStep,
    totalSteps: YAAR_REQUIRED_STEPS.length,
    completedSteps: completed,
    requiredSteps: YAAR_REQUIRED_STEPS,
    isAgreementAccepted,
    isIdentityVerified: isAadhaarVerified,
    isProfileCompleted: isProfileComplete,
    hasPhotos,
    isFaceVerified,
    hasActivities,
    hasOfferings,
    hasPricing,
    hasAvailability,
    hasMeetingAreas,
    isPreviewed,
    isReady,
    isSubmittedForAdmin,
    isPublished: isActive,
    isOnboardingComplete: isComplete,
    resumeRoute,
    profileSnapshot: {
      firstName: yaar.firstName || "",
      lastName: yaar.lastName || "",
      displayName: yaar.displayName || "",
      gender: yaar.gender || "",
      dob: yaar.dob || null,
      city: yaar.city || "",
      profileImage: yaar.profile || "",
      title: yaar.title || "",
      bio: yaar.bio || "",
      price: yaar.price || 0,
    },
  };
};

export const updateClientOnboardingStep = async (userId, { step, data = {} }) => {
  await ensureOnboardingTable();

  const updateFields = [];
  const updateParams = [];

  const parseJsonOrList = (val) => {
    if (!val) return [];
    if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
    if (typeof val === "string" && val.trim().length > 0) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
      } catch (_) {}
      return val.split(",").map((s) => s.trim()).filter((s) => s && s !== "[]");
    }
    return [];
  };

  if (step === "FACE_VERIFICATION") {
    updateFields.push("isSelfieVerified = TRUE");
  } else if (step === "INTERESTS" && (data.interests !== undefined || data.activities !== undefined)) {
    const list = parseJsonOrList(data.interests !== undefined ? data.interests : data.activities);
    updateFields.push("interests = ?");
    updateParams.push(JSON.stringify(list));
  } else if (
    step === "LOOKING_FOR" &&
    (data.lookingFor !== undefined ||
      data.looking_for !== undefined ||
      data.company_preferences !== undefined ||
      data.intents !== undefined)
  ) {
    const list = parseJsonOrList(
      data.lookingFor !== undefined
        ? data.lookingFor
        : data.looking_for !== undefined
          ? data.looking_for
          : data.company_preferences !== undefined
            ? data.company_preferences
            : data.intents
    );
    updateFields.push("lookingFor = ?");
    updateParams.push(JSON.stringify(list));
  } else if (step === "NOTIFICATIONS") {
    updateFields.push("isNotificationsEnabled = TRUE");
    if (data.fcm) {
      updateFields.push("fcm = ?");
      updateParams.push(data.fcm);
    }
  } else if (step === "ABOUT" && data.bio) {
    updateFields.push("bio = ?");
    updateParams.push(data.bio);
  } else if (step === "LOCATION") {
    if (data.city) {
      updateFields.push("city = ?");
      updateParams.push(data.city);
    }
    if (data.state) {
      updateFields.push("state = ?");
      updateParams.push(data.state);
    }
    if (data.lat) {
      updateFields.push("lat = ?");
      updateParams.push(data.lat);
    }
    if (data.lon) {
      updateFields.push("lon = ?");
      updateParams.push(data.lon);
    }
  }

  if (updateFields.length > 0) {
    updateParams.push(userId);
    await db.query(`UPDATE tbl_clients SET ${updateFields.join(", ")} WHERE _id = ?`, updateParams);
  }

  return getClientOnboardingState(userId);
};

export const updateYaarOnboardingStep = async (yaarId, { step, data = {} }) => {
  await ensureOnboardingTable();

  const updateFields = [];
  const updateParams = [];

  if (step === "ACTIVITIES" && data.categoryIds && Array.isArray(data.categoryIds)) {
    await db.query("DELETE FROM tbl_yaar_categories WHERE freelancerId = ?", [yaarId]);
    for (const catId of data.categoryIds) {
      await db.query("INSERT IGNORE INTO tbl_yaar_categories (freelancerId, categoryId) VALUES (?, ?)", [yaarId, catId]);
    }
  } else if (step === "OFFERING") {
    if (data.activityServices !== undefined) {
      const actServicesJson = typeof data.activityServices === "string" ? data.activityServices : JSON.stringify(data.activityServices);
      updateFields.push("activityServices = ?");
      updateParams.push(actServicesJson);

      // If array has at least one item, sync first item as canonical primary offering
      if (Array.isArray(data.activityServices) && data.activityServices.length > 0) {
        const first = data.activityServices[0];
        if (first.title || first.serviceTitle) {
          updateFields.push("title = ?");
          updateParams.push(first.title || first.serviceTitle);
        }
        if (first.description || first.serviceDescription) {
          updateFields.push("offeringDescription = ?");
          updateParams.push(first.description || first.serviceDescription);
        }
        if (first.expectations || first.clientExpectations || first.requirements) {
          updateFields.push("expectations = ?");
          updateParams.push(first.expectations || first.clientExpectations || first.requirements);
        }
        if (first.price !== undefined || first.hourlyPrice !== undefined) {
          updateFields.push("price = ?");
          updateParams.push(Number(first.price || first.hourlyPrice));
        }
      }
    }
    if (data.title !== undefined) {
      updateFields.push("title = ?");
      updateParams.push(data.title || "");
    }
    if (data.bio !== undefined) {
      updateFields.push("bio = ?");
      updateParams.push(data.bio || "");
    }
    if (data.offeringDescription !== undefined || data.description !== undefined) {
      updateFields.push("offeringDescription = ?");
      updateParams.push(data.offeringDescription || data.description || "");
    }
    if (data.expectations !== undefined || data.requirements !== undefined) {
      updateFields.push("expectations = ?");
      updateParams.push(data.expectations || data.requirements || "");
    }
    if (data.price !== undefined) {
      updateFields.push("price = ?");
      updateParams.push(Number(data.price));
    }
    if (data.serviceListingSkipped !== undefined) {
      updateFields.push("serviceListingSkipped = ?");
      updateParams.push(isTruthy(data.serviceListingSkipped));
    }
  } else if (step === "PRICING") {
    if (data.price !== undefined) {
      updateFields.push("price = ?");
      updateParams.push(Number(data.price));
    }
    if (data.activityServices !== undefined) {
      const actServicesJson = typeof data.activityServices === "string" ? data.activityServices : JSON.stringify(data.activityServices);
      updateFields.push("activityServices = ?");
      updateParams.push(actServicesJson);
    }
  } else if (step === "AVAILABILITY") {
    if (data.isAvailableNow !== undefined) {
      const boolVal = isTruthy(data.isAvailableNow);
      updateFields.push("isAvailableNow = ?");
      updateParams.push(boolVal);
      updateFields.push("instantBooking = ?");
      updateParams.push(boolVal);
    }
    if (data.blackoutDates !== undefined) {
      updateFields.push("blackoutDates = ?");
      updateParams.push(typeof data.blackoutDates === "string" ? data.blackoutDates : JSON.stringify(data.blackoutDates));
    }
    if (data.schedules !== undefined) {
      updateFields.push("schedules = ?");
      updateParams.push(typeof data.schedules === "string" ? data.schedules : JSON.stringify(data.schedules));
    }
  } else if (step === "MEETING_AREAS") {
    if (data.serviceLocation) {
      updateFields.push("serviceLocation = ?");
      updateParams.push(data.serviceLocation);
    }
    if (data.city) {
      updateFields.push("city = ?");
      updateParams.push(data.city);
    }
    if (data.lat) {
      updateFields.push("lat = ?");
      updateParams.push(data.lat);
    }
    if (data.lon || data.lng) {
      updateFields.push("lon = ?");
      updateParams.push(data.lon || data.lng);
    }
    if (data.travelRadiusKm || data.serviceRadius) {
      updateFields.push("serviceRadius = ?");
      updateParams.push(data.travelRadiusKm || data.serviceRadius);
    }
  } else if (step === "PREVIEW") {
    updateFields.push("isPreviewed = TRUE");
  } else if (step === "READY") {
    updateFields.push("isReady = TRUE");
  }

  if (updateFields.length > 0) {
    updateParams.push(yaarId);
    await db.query(`UPDATE tbl_yaars SET ${updateFields.join(", ")} WHERE _id = ?`, updateParams);
  }

  return getYaarOnboardingState(yaarId);
};
