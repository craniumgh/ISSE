import crypto from "crypto";
import jwt from "jsonwebtoken";
import db from "../../config/db.js";
import {
  cacheOtp,
  getCachedOtp,
  deleteCachedOtp,
  cacheEmailOtp,
  getCachedEmailOtp,
  deleteEmailCachedOtp,
} from "../../utils/cacheService.js";
import { sendOtp, sendVoiceOtp, sendWhatsAppOtp } from "../../utils/smsService.js";
import { sendVerificationOTPEmail } from "../../utils/helper.js";
import { uploadToBunny, deletefromBunny } from "../../utils/bunnyUploader.js";
import { calculateTransactionCommission } from "../../utils/commissionCalculator.js";
import { googlePseudoPhone, splitGoogleName, verifyGoogleIdToken } from "../../utils/googleAuth.js";
import {
  OTP_SECURITY_CONFIG,
  assertOtpSendAllowed,
  assertOtpVerifyAllowed,
  clearOtpChallenge,
  getClientIp,
  getTestLoginOtp,
  normalizeOtpPhoneNumber,
  recordOtpSendAttempt,
  recordOtpVerifyFailure,
  registerOtpChallenge,
  validateOtpPhoneNumber,
} from "../../utils/otpSecurity.js";
import { ensureActorLanguageColumns, getRequestLanguage, updateActorLanguage } from "../../utils/languagePreference.js";

import { AdminNotificationService, UserNotificationService } from "../../utils/notificationService.js";
import { getYaarOnboardingState, ensureOnboardingTable } from "../../services/onboardingService.js";
import { normalizeDobToYmd } from "../../utils/dateOnly.js";

const JWT_SECRET = process.env.JWT_SECRET_USER;
if (!JWT_SECRET) throw new Error("FATAL: JWT_SECRET_USER is not set in environment variables.");
let freelancerDeletionSnapshotPromise = null;

// Helper to generate a 24-character hex ID (same size as MongoDB ObjectId)
const generateId = () => crypto.randomBytes(12).toString("hex");

const generateNextYaarCode = async () => {
  const lastYaar = await db.query(
    `SELECT freelancerId
     FROM tbl_yaars
     WHERE freelancerId REGEXP '^[EFY][0-9]+$'
     ORDER BY CAST(SUBSTRING(freelancerId, 2) AS UNSIGNED) DESC
     LIMIT 1
     FOR UPDATE`
  );
  const lastCode = lastYaar?.[0]?.freelancerId ? String(lastYaar[0].freelancerId) : "";
  const lastNumber = Number.parseInt(lastCode.replace(/^[EFY]/, ""), 10);
  const nextNumber = Number.isFinite(lastNumber) ? lastNumber + 1 : 1;
  return `Y${nextNumber.toString().padStart(4, "0")}`;
};

const normalizeCoordinate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const coordinate = Number(value);
  return Number.isFinite(coordinate) ? coordinate : null;
};

const getFreelancerIdentityName = (expert, fallback = "Yaar") =>
  [expert?.firstName, expert?.lastName].filter(Boolean).join(" ").trim() ||
  expert?.email ||
  expert?.phoneNumber ||
  fallback;

const isRejectedStatus = (actor = {}) =>
  String(actor?.status || "").trim().toLowerCase() === "rejected";

const safeJsonParse = (val) => {
  if (!val) return [];
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return [];
    }
  }
  return val;
};

const safeJsonObjectParse = (val) => {
  if (!val) return {};
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return val && typeof val === "object" && !Array.isArray(val) ? val : {};
};

const isTruthy = (value) => value === true || value === 1 || value === "1" || value === "true";

const hasFreelancerPayoutDetails = (expert = {}) => {
  const hasUpiPayout = !!String(expert.upiId || "").trim();
  const hasBankPayout =
    !!String(expert.accountName || "").trim() &&
    !!String(expert.bankName || "").trim() &&
    !!String(expert.accountNumber || "").trim() &&
    !!String(expert.ifscCode || "").trim();
  return hasUpiPayout || hasBankPayout;
};

const getFreelancerReviewReadiness = async (freelancerId, expert) => {
  const skills = Array.isArray(expert.skills) ? expert.skills : safeJsonParse(expert.skills);
  const categories = await db.query(
    "SELECT categoryId AS _id FROM tbl_yaar_categories WHERE freelancerId = ?",
    [freelancerId]
  );
  const portfolios = await db.query(
    "SELECT _id FROM tbl_portfolios WHERE freelancerId = ?",
    [freelancerId]
  );
  const services = expert.title ? [{ _id: freelancerId, status: expert.status }] : [];

  const hasServiceArea =
    !!String(expert.serviceLocation || "").trim() &&
    expert.lat !== undefined &&
    expert.lat !== null &&
    expert.lon !== undefined &&
    expert.lon !== null;
  const hasLegacyCityState = !!String(expert.city || "").trim() && !!String(expert.state || "").trim();
  const hasProfile =
    !!String(expert.firstName || "").trim() &&
    !!String(expert.email || "").trim() &&
    !!String(expert.phoneNumber || "").trim() &&
    !!String(expert.profile || "").trim() &&
    !!String(expert.bio || "").trim() &&
    !!String(expert.experience || "").trim() &&
    (hasServiceArea || hasLegacyCityState);

  return {
    isReady:
      String(expert.status || "").trim().toLowerCase() === "pending" &&
      isTruthy(expert.isAgreementAccepted) &&
      (isTruthy(expert.isAadharVerified) || isTruthy(expert.isVerified)) &&
      isTruthy(expert.isSelfieVerified) &&
      hasProfile &&
      skills.length > 0 &&
      categories.length > 0 &&
      portfolios.length > 0 &&
      (isTruthy(expert.serviceListingSkipped) ||
        services.some((service) => String(service?.status || "").toLowerCase() !== "deleted")) &&
      hasFreelancerPayoutDetails(expert),
    counts: {
      categories: categories.length,
      portfolios: portfolios.length,
      services: services.length,
    },
  };
};

const notifyAdminsWhenFreelancerReadyForReview = async (freelancerId, previousStatus = null) => {
  const [expert] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
  if (!expert) return false;

  const readiness = await getFreelancerReviewReadiness(freelancerId, expert);
  if (!readiness.isReady) return false;

  let duplicateRows = [];
  try {
    duplicateRows = await db.query(
      `SELECT notification_id
       FROM tbl_admin_notifications
       WHERE type = 'expert_ready_for_review'
         AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.freelancerId')) = ?
         AND is_read = 0
       LIMIT 1`,
      [freelancerId]
    );
  } catch (error) {
    if (error?.code !== "ER_NO_SUCH_TABLE") throw error;
  }
  if (duplicateRows?.length) return false;

  return AdminNotificationService.sendToAdmins("expert_ready_for_review", {
    title: "Yaar Ready For Activation",
    body: `${getFreelancerIdentityName(expert)} has completed onboarding and is ready for admin activation.`,
    data: {
      freelancerId,
      reviewType: "activation",
      previousStatus,
      onboarding: readiness.counts,
    },
  });
};

const RESTORABLE_FREELANCER_STATUSES = new Set(["active", "pending", "inActive", "suspended", "hold", "rejected"]);
const RESTORABLE_SERVICE_STATUSES = new Set(["active", "pending", "inActive", "suspended", "hold"]);

const ensureFreelancerLocationColumns = async () => {
  const columns = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'serviceLocation'");
  if (!columns || columns.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN serviceLocation VARCHAR(500) NULL AFTER state");
  }

  const radiusColumn = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'serviceRadius'");
  if (!radiusColumn || radiusColumn.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN serviceRadius INT DEFAULT 20 AFTER serviceLocation");
  }

  const rangeTypeColumn = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'serviceRangeType'");
  if (!rangeTypeColumn || rangeTypeColumn.length === 0) {
    await db.query(
      "ALTER TABLE tbl_yaars ADD COLUMN serviceRangeType ENUM('radius', 'city', 'state', 'country') DEFAULT 'radius' AFTER serviceRadius"
    );
  }

  const expectationsCol = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'expectations'");
  if (!expectationsCol || expectationsCol.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN expectations TEXT NULL");
  }

  const schedulesCol = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'schedules'");
  if (!schedulesCol || schedulesCol.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN schedules JSON NULL");
  }
};

const ensureFreelancerDisplayNameColumn = async () => {
  const columns = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'displayName'");
  if (!columns || columns.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN displayName VARCHAR(150) DEFAULT '' AFTER lastName");
  }
};

const ensureFreelancerDeletedStatus = async () => {
  const columns = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'status'");
  const statusType = String(columns?.[0]?.Type || "");
  if (!statusType.includes("'deleted'") || !statusType.includes("'rejected'")) {
    await db.query(
      "ALTER TABLE tbl_yaars MODIFY status ENUM('active', 'pending', 'inActive', 'suspended', 'hold', 'rejected', 'deleted') DEFAULT 'inActive'"
    );
  }
};

const ensureFreelancerReviewColumns = async () => {
  await ensureFreelancerDisplayNameColumn();
  await ensureFreelancerDeletedStatus();

  const reasonColumn = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'adminRejectionReason'");
  if (!reasonColumn || reasonColumn.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN adminRejectionReason TEXT NULL AFTER status");
  }

  const rejectedAtColumn = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'adminRejectedAt'");
  if (!rejectedAtColumn || rejectedAtColumn.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN adminRejectedAt DATETIME NULL AFTER adminRejectionReason");
  }

  const serviceSkipColumn = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'serviceListingSkipped'");
  if (!serviceSkipColumn || serviceSkipColumn.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN serviceListingSkipped BOOLEAN DEFAULT FALSE AFTER instantBooking");
  }

  const isAvailCol = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'isAvailableNow'");
  if (!isAvailCol || isAvailCol.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN isAvailableNow BOOLEAN DEFAULT FALSE");
  }

  const holdPreviousStatusColumn = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'holdPreviousStatus'");
  if (!holdPreviousStatusColumn || holdPreviousStatusColumn.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN holdPreviousStatus VARCHAR(50) NULL AFTER status");
  }
};

const ensureFreelancerDeletionSnapshotColumn = async () => {
  if (freelancerDeletionSnapshotPromise) return freelancerDeletionSnapshotPromise;

  freelancerDeletionSnapshotPromise = (async () => {
    await ensureFreelancerReviewColumns();

    const snapshotColumn = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'deletionSnapshot'");
    if (!snapshotColumn || snapshotColumn.length === 0) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN deletionSnapshot JSON NULL AFTER adminRejectedAt");
    }
  })().catch((error) => {
    freelancerDeletionSnapshotPromise = null;
    throw error;
  });

  return freelancerDeletionSnapshotPromise;
};

export const freelancerLoginController = async (req, res) => {
  try {
    await ensureActorLanguageColumns();
    const { phoneNumber, channel = "sms" } = req.body;
    const phoneValidation = validateOtpPhoneNumber(phoneNumber);
    if (!phoneValidation.isValid) {
      return res.status(400).json({ message: phoneValidation.message });
    }

    const ip = getClientIp(req);
    const limit = assertOtpSendAllowed({
      phoneNumber: phoneValidation.normalizedPhoneNumber,
      ip,
      channel: "login",
    });

    if (!limit.allowed) {
      res.set("Retry-After", String(limit.retryAfterSeconds));
      return res.status(limit.statusCode).json({
        message: limit.message,
        retryAfterSeconds: limit.retryAfterSeconds,
      });
    }

    const testLoginOtp = getTestLoginOtp(phoneValidation.normalizedPhoneNumber);
    if (testLoginOtp) {
      cacheOtp(phoneValidation.normalizedPhoneNumber, testLoginOtp, OTP_SECURITY_CONFIG.otpTtlSeconds);
      recordOtpSendAttempt({ phoneNumber: phoneValidation.normalizedPhoneNumber, ip, channel: "login" });
      registerOtpChallenge(phoneValidation.normalizedPhoneNumber);
      return res.status(200).json({
        message: "OTP sent successfully",
        cooldownSeconds: OTP_SECURITY_CONFIG.resendCooldownSeconds,
        expiresInSeconds: OTP_SECURITY_CONFIG.otpTtlSeconds,
      });
    }

    // Reuse existing cached OTP if available for resends/alternate channels so user receives the same OTP
    const existingCachedOtp = getCachedOtp(phoneValidation.normalizedPhoneNumber);
    const otp = (existingCachedOtp && (channel === "voice" || channel === "whatsapp"))
      ? existingCachedOtp
      : crypto.randomInt(100000, 1000000).toString();

    let result;
    if (channel === "whatsapp") {
      result = await sendWhatsAppOtp(String(phoneValidation.normalizedPhoneNumber), parseInt(otp, 10));
    } else if (channel === "voice") {
      result = await sendVoiceOtp(String(phoneValidation.normalizedPhoneNumber), parseInt(otp, 10));
    } else {
      result = await sendOtp(String(phoneValidation.normalizedPhoneNumber), parseInt(otp, 10));
    }

    if (result?.success) {
      cacheOtp(phoneValidation.normalizedPhoneNumber, otp, OTP_SECURITY_CONFIG.otpTtlSeconds);
      recordOtpSendAttempt({ phoneNumber: phoneValidation.normalizedPhoneNumber, ip, channel: "login" });
      registerOtpChallenge(phoneValidation.normalizedPhoneNumber);
      return res.status(200).json({
        message: channel === "whatsapp"
          ? "WhatsApp OTP sent successfully"
          : channel === "voice"
          ? "Voice OTP call initiated successfully"
          : "OTP sent successfully",
        cooldownSeconds: OTP_SECURITY_CONFIG.resendCooldownSeconds,
        expiresInSeconds: OTP_SECURITY_CONFIG.otpTtlSeconds,
        ...((process.env.NODE_ENV !== "production" || result.devOtp || req.hostname === "localhost" || req.hostname === "127.0.0.1") ? { devOtp: otp } : {}),
      });
    } else {
      const isProduction = process.env.NODE_ENV === "production";
      return res.status(502).json({
        message: isProduction
          ? "Could not send OTP. Please try again."
          : `SMS provider could not send OTP: ${result?.message || "unknown error"}`,
      });
    }
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const freelancerGoogleLoginController = async (req, res) => {
  try {
    await ensureActorLanguageColumns();
    await ensureFreelancerReviewColumns();
    const { credential, fcm, lat, lon } = req.body;
    const language = getRequestLanguage(req);
    const verified = await verifyGoogleIdToken(credential);
    if (verified.error) {
      return res.status(400).json({ message: verified.error });
    }

    const profile = verified.payload;
    if (!profile.email || !profile.sub) {
      return res.status(400).json({ message: "Google profile is missing required account data" });
    }

    const normalizedLat = normalizeCoordinate(lat);
    const normalizedLon = normalizeCoordinate(lon);
    const { firstName, lastName } = splitGoogleName(profile);
    const displayName = [firstName, lastName].filter(Boolean).join(" ").trim() || profile.name;
    let latest = false;

    let experts = await db.query(
      "SELECT * FROM tbl_yaars WHERE email = ? AND status IN ('active', 'suspended', 'pending', 'inActive', 'hold', 'rejected') ORDER BY updated_at DESC LIMIT 1",
      [profile.email]
    );

    let expert = experts?.[0];
    if (!expert) {
      latest = true;
      const _id = generateId();
      await db.query("START TRANSACTION");
      try {
        const freelancerId = await generateNextYaarCode();
        await db.query(
          `INSERT INTO tbl_yaars
           (_id, freelancerId, firstName, lastName, displayName, phoneNumber, email, status, fcm, language, lat, lon, isEmailVerified, isAadharVerified, isAgreementAccepted, profile, skills, blackoutDates)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, TRUE, FALSE, FALSE, ?, '[]', '[]')`,
          [
            _id,
            freelancerId,
            firstName,
            lastName,
            displayName,
            googlePseudoPhone(profile.sub),
            profile.email,
            fcm || "",
            language,
            normalizedLat,
            normalizedLon,
            profile.picture || "",
          ]
        );
        await db.query("COMMIT");
      } catch (txErr) {
        await db.query("ROLLBACK");
        throw txErr;
      }
      experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [_id]);
      expert = experts[0];

      await AdminNotificationService.sendToAdmins("new_freelancer", {
        title: "New Yaar Registered",
        body: `New Yaar account created with Google for ${profile.email}.`,
        data: { freelancerId: expert._id },
      });
    } else {
      const updateFields = ["isEmailVerified = TRUE"];
      const updateParams = [];
      if (!expert.firstName && firstName) {
        updateFields.push("firstName = ?");
        updateParams.push(firstName);
      }
      if (!expert.lastName && lastName) {
        updateFields.push("lastName = ?");
        updateParams.push(lastName);
      }
      if (!expert.displayName && displayName) {
        updateFields.push("displayName = ?");
        updateParams.push(displayName);
      }
      if (!expert.profile && profile.picture) {
        updateFields.push("profile = ?");
        updateParams.push(profile.picture);
      }
      if (fcm !== undefined) {
        updateFields.push("fcm = ?");
        updateParams.push(fcm);
      }
      updateFields.push("language = ?");
      updateParams.push(language);
      if (lat !== undefined) {
        updateFields.push("lat = ?");
        updateParams.push(normalizedLat);
      }
      if (lon !== undefined) {
        updateFields.push("lon = ?");
        updateParams.push(normalizedLon);
      }
      updateParams.push(expert._id);
      await db.query(`UPDATE tbl_yaars SET ${updateFields.join(", ")} WHERE _id = ?`, updateParams);
      experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [expert._id]);
      expert = experts[0];
      latest = !expert.firstName || !expert.email;
    }

    const token = jwt.sign({ id: expert._id, type: "expert" }, JWT_SECRET, {
      expiresIn: "365d",
    });

    return res.status(200).json({
      token,
      latest,
      status: expert.status,
      isAgreementAccepted: !!expert.isAgreementAccepted,
      provider: "google",
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const freelancerVerifyOtpController = async (req, res) => {
  const { phoneNumber, otp, fcm, lat, lon, accountAction } = req.body;
  const language = getRequestLanguage(req);
  const normalizedPhoneNumber = normalizeOtpPhoneNumber(phoneNumber);
  const normalizedLat = normalizeCoordinate(lat);
  const normalizedLon = normalizeCoordinate(lon);
  const normalizedAccountAction = accountAction === "recover" || accountAction === "fresh_start" ? accountAction : "";
  if (!phoneNumber || !otp) {
    return res.status(400).json({ message: "Phone number, OTP are required" });
  }

  try {
    await ensureActorLanguageColumns();
    await ensureFreelancerDeletionSnapshotColumn();
    let latest = false;

    const verifyLimit = assertOtpVerifyAllowed(normalizedPhoneNumber);
    if (!verifyLimit.allowed) {
      res.set("Retry-After", String(verifyLimit.retryAfterSeconds));
      return res.status(429).json({
        message: verifyLimit.message,
        retryAfterSeconds: verifyLimit.retryAfterSeconds,
      });
    }

    const cachedOtp = getCachedOtp(normalizedPhoneNumber);
    if (!cachedOtp || cachedOtp !== otp) {
      const failure = recordOtpVerifyFailure(normalizedPhoneNumber);
      return res.status(failure.locked ? 429 : 400).json({
        message: failure.locked ? "Too many invalid OTP attempts. Please request a new OTP after the cooldown." : "Invalid OTP",
        remainingAttempts: failure.remainingAttempts,
        retryAfterSeconds: failure.retryAfterSeconds,
      });
    }

    const experts = await db.query(
      `SELECT * FROM tbl_yaars 
      WHERE phoneNumber = ? AND status IN ('active', 'suspended', 'pending', 'hold', 'rejected')`,
      [normalizedPhoneNumber]
    );

    let expert;
    if (!experts || experts.length === 0) {
      const deletedFreelancers = await db.query(
        "SELECT * FROM tbl_yaars WHERE phoneNumber = ? AND status IN ('deleted', 'inActive', 'inactive') ORDER BY updated_at DESC LIMIT 1",
        [normalizedPhoneNumber]
      );

      if (deletedFreelancers?.length && normalizedAccountAction !== "fresh_start") {
        if (normalizedAccountAction !== "recover") {
          return res.status(409).json({
            code: "ACCOUNT_RECOVERY_REQUIRED",
            message: "A deleted Yaar account exists for this mobile number.",
            role: "expert",
            accountStatus: "deleted",
            phoneNumber: normalizedPhoneNumber,
            recovery: {
              canRecover: true,
              canFreshStart: true,
            },
          });
        }

        expert = deletedFreelancers[0];
        const deletionSnapshot = safeJsonObjectParse(expert.deletionSnapshot);
        const previousStatus = RESTORABLE_FREELANCER_STATUSES.has(deletionSnapshot.previousStatus)
          ? deletionSnapshot.previousStatus
          : "pending";
        const updateFields = ["status = ?", "deletionSnapshot = NULL"];
        const updateParams = [previousStatus];
        if (fcm !== undefined) {
          updateFields.push("fcm = ?");
          updateParams.push(fcm);
        }
        updateFields.push("language = ?");
        updateParams.push(language);
        if (lat !== undefined) {
          updateFields.push("lat = ?");
          updateParams.push(normalizedLat);
        }
        if (lon !== undefined) {
          updateFields.push("lon = ?");
          updateParams.push(normalizedLon);
        }
        updateParams.push(expert._id);
        await db.query("START TRANSACTION");
        try {
          await db.query(`UPDATE tbl_yaars SET ${updateFields.join(", ")} WHERE _id = ?`, updateParams);
          await db.query("COMMIT");
        } catch (txErr) {
          await db.query("ROLLBACK");
          throw txErr;
        }
        const recoveredFreelancers = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [expert._id]);
        expert = recoveredFreelancers[0];

        const token = jwt.sign({ id: expert._id, type: "expert" }, JWT_SECRET, {
          expiresIn: "365d",
        });
        deleteCachedOtp(normalizedPhoneNumber);
        clearOtpChallenge(normalizedPhoneNumber);

        return res.status(200).json({
          token,
          latest: !expert.firstName || !expert.email,
          recovered: true,
          status: expert.status,
          isAgreementAccepted: !!expert.isAgreementAccepted,
        });
      }

      if (deletedFreelancers?.length && normalizedAccountAction === "fresh_start") {
        await db.query(
          "UPDATE tbl_yaars SET phoneNumber = CONCAT('D', RIGHT(_id, 14)), status = 'deleted', fcm = '', isOnline = FALSE, instantBooking = FALSE WHERE phoneNumber = ? AND status IN ('deleted', 'inActive', 'inactive')",
          [normalizedPhoneNumber]
        );
      }

      latest = true;
      const _id = generateId();

      // Thread-safe atomic EXXXX expert code generation using DB-level lock.
      await db.query("START TRANSACTION");
      try {
        const freelancerId = await generateNextYaarCode();

        await db.query(
          `INSERT INTO tbl_yaars 
          (_id, freelancerId, phoneNumber, status, fcm, language, lat, lon, isEmailVerified, isAadharVerified, isAgreementAccepted, skills, blackoutDates) 
          VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, FALSE, FALSE, FALSE, '[]', '[]')`,
          [_id, freelancerId, normalizedPhoneNumber, fcm || "", language, normalizedLat, normalizedLon]
        );
        await db.query("COMMIT");
      } catch (txErr) {
        await db.query("ROLLBACK");
        throw txErr;
      }

      const created = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [_id]);
      expert = created[0];

      await AdminNotificationService.sendToAdmins("new_freelancer", {
        title: "New Yaar Registered",
        body: `New Yaar account created for ${normalizedPhoneNumber}.`,
        data: { freelancerId: expert._id },
      });

      const token = jwt.sign({ id: expert._id, type: "expert" }, JWT_SECRET, {
        expiresIn: "365d",
      });
      deleteCachedOtp(normalizedPhoneNumber);
      clearOtpChallenge(normalizedPhoneNumber);

      return res.status(200).json({
        token,
        latest,
        status: expert.status,
        isAgreementAccepted: !!expert.isAgreementAccepted,  // Fix: was missing for new registrations
      });
    }

    expert = experts[0];
    if (!expert.firstName || !expert.email) {
      latest = true;
    }

    // Update coordinates & fcm
    const updateFields = [];
    const updateParams = [];
    if (fcm !== undefined) {
      updateFields.push("fcm = ?");
      updateParams.push(fcm);
    }
    updateFields.push("language = ?");
    updateParams.push(language);
    if (lat !== undefined) {
      updateFields.push("lat = ?");
      updateParams.push(normalizedLat);
    }
    if (lon !== undefined) {
      updateFields.push("lon = ?");
      updateParams.push(normalizedLon);
    }

    if (updateFields.length > 0) {
      updateParams.push(expert._id);
      await db.query(
        `UPDATE tbl_yaars SET ${updateFields.join(", ")} WHERE _id = ?`,
        updateParams
      );
    }

    const token = jwt.sign({ id: expert._id, type: "expert" }, JWT_SECRET, {
      expiresIn: "365d",
    });
    deleteCachedOtp(normalizedPhoneNumber);
    clearOtpChallenge(normalizedPhoneNumber);

    return res.status(200).json({
      token,
      latest,
      status: expert.status,
      isAgreementAccepted: !!expert.isAgreementAccepted,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const freelancerProfileUpdateController = async (req, res) => {
  const userId = req.userId;
  const data = req.body;

  try {
    await ensureActorLanguageColumns();
    await ensureFreelancerLocationColumns();
    await ensureFreelancerReviewColumns();
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    const updateFields = [];
    const updateParams = [];
    const isDraftOnly = data.draftOnly === true || data.draftOnly === "true";
    const incomingEmail = data.email !== undefined ? String(data.email || "").trim().toLowerCase() : null;
    const existingEmail = String(expert.email || "").trim().toLowerCase();
    const serviceLocationChanged =
      data.serviceLocation !== undefined &&
      String(data.serviceLocation || "").trim() !== String(expert.serviceLocation || "").trim();
    const coordinatesChanged =
      (data.lat !== undefined && normalizeCoordinate(data.lat) !== normalizeCoordinate(expert.lat)) ||
      ((data.lon !== undefined || data.lng !== undefined) &&
        normalizeCoordinate(data.lon !== undefined ? data.lon : data.lng) !== normalizeCoordinate(expert.lon));
    if (serviceLocationChanged && (data.lat === undefined || (data.lon === undefined && data.lng === undefined))) {
      return res.status(400).json({ message: "Exact latitude and longitude are required when changing service location" });
    }
    const serviceRangeType = data.serviceRangeType !== undefined ? data.serviceRangeType : (expert.serviceRangeType || "radius");
    if (serviceRangeType === "radius") {
      const incomingServiceRadius = data.serviceRadius !== undefined ? Number(data.serviceRadius) : null;
      if (incomingServiceRadius !== null && (!Number.isFinite(incomingServiceRadius) || incomingServiceRadius < 1 || incomingServiceRadius > 200)) {
        return res.status(400).json({ message: "Service radius must be between 1 and 200 km" });
      }
    }

    const isVerifiedIdentity = isTruthy(expert.isAadharVerified) || isTruthy(expert.isVerified);

    const allowedFields = [
      "title",
      "displayName",
      "email",
      "bio",
      "offeringDescription",
      "expectations",
      "price",
      "panNo",
      "aadhaarNo",
      "city",
      "state",
      "serviceLocation",
      "serviceRadius",
      "serviceRangeType",
      "experience",
      "gstNo",
      "language",
      "isAvailableNow",
      "instantBooking",
      "isOnline",
      "schedules",
      "blackoutDates",
    ];

    if (data.activityServices !== undefined) {
      const actJson = typeof data.activityServices === "string" ? data.activityServices : JSON.stringify(data.activityServices);
      updateFields.push("activityServices = ?");
      updateParams.push(actJson);

      if (Array.isArray(data.activityServices) && data.activityServices.length > 0) {
        const first = data.activityServices[0];
        if (!data.title && (first.title || first.serviceTitle)) {
          updateFields.push("title = ?");
          updateParams.push(first.title || first.serviceTitle);
        }
        if (!data.offeringDescription && (first.description || first.serviceDescription)) {
          updateFields.push("offeringDescription = ?");
          updateParams.push(first.description || first.serviceDescription);
        }
        if (!data.expectations && (first.expectations || first.clientExpectations || first.requirements)) {
          updateFields.push("expectations = ?");
          updateParams.push(first.expectations || first.clientExpectations || first.requirements);
        }
        if (data.price === undefined && (first.price !== undefined || first.hourlyPrice !== undefined)) {
          updateFields.push("price = ?");
          updateParams.push(Number(first.price || first.hourlyPrice));
        }
      }
    }

    if (!isVerifiedIdentity) {
      if (data.gender !== undefined) {
        allowedFields.push("gender");
      }
      if (data.dob !== undefined) {
        allowedFields.push("dob");
      }
    }

    allowedFields.forEach((field) => {
      if (data[field] !== undefined) {
        if (field === "isAvailableNow" || field === "instantBooking") {
          const boolVal = data[field] === true || data[field] === 1 || String(data[field]).toLowerCase() === "true" || String(data[field]) === "1";
          const intVal = boolVal ? 1 : 0;
          if (!updateFields.includes("isAvailableNow = ?")) {
            updateFields.push("isAvailableNow = ?");
            updateParams.push(intVal);
          }
          if (!updateFields.includes("instantBooking = ?")) {
            updateFields.push("instantBooking = ?");
            updateParams.push(intVal);
          }
        } else if (field === "dob") {
          updateFields.push(`${field} = ?`);
          updateParams.push(normalizeDobToYmd(data[field]));
        } else if (field === "schedules" || field === "blackoutDates") {
          const jsonVal = typeof data[field] === "string" ? data[field] : JSON.stringify(data[field]);
          updateFields.push(`${field} = ?`);
          updateParams.push(jsonVal);
        } else {
          updateFields.push(`${field} = ?`);
          updateParams.push(data[field]);
        }
      }
    });

    if (!isVerifiedIdentity && (data.firstName !== undefined || data.name !== undefined || data.fullName !== undefined || data.lastName !== undefined)) {
      const rawFullName = String(data.fullName || data.name || "").trim();
      let fName = String(data.firstName !== undefined ? data.firstName : "").trim();
      let lName = data.lastName !== undefined ? String(data.lastName || "").trim() : null;

      if (!fName && rawFullName) {
        const parts = rawFullName.split(/\s+/).filter(Boolean);
        fName = parts[0] || "";
        lName = parts.slice(1).join(" ");
      } else if (fName && lName === null) {
        const parts = fName.split(/\s+/).filter(Boolean);
        if (parts.length > 1) {
          fName = parts[0];
          lName = parts.slice(1).join(" ");
        }
      }

      if (fName && lName && (fName.toLowerCase().endsWith(lName.toLowerCase()) || fName.toLowerCase() === lName.toLowerCase())) {
        fName = fName.slice(0, fName.length - lName.length).trim() || fName;
      }

      if (fName) {
        updateFields.push("firstName = ?");
        updateParams.push(fName);
      }
      if (lName !== null) {
        updateFields.push("lastName = ?");
        updateParams.push(lName);
      }
    }

    if (data.skills !== undefined) {
      const normalizedSkills = Array.isArray(data.skills)
        ? data.skills.map((skill) => String(skill || "").trim()).filter(Boolean)
        : String(data.skills || "")
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean);
      updateFields.push("skills = ?");
      updateParams.push(JSON.stringify(normalizedSkills));
    }

    if (incomingEmail !== null && incomingEmail !== existingEmail) {
      updateFields.push("isEmailVerified = ?");
      updateParams.push(false);
    }

    if (data.serviceListingSkipped !== undefined) {
      updateFields.push("serviceListingSkipped = ?");
      updateParams.push(data.serviceListingSkipped === true || data.serviceListingSkipped === "true" || data.serviceListingSkipped === 1 || data.serviceListingSkipped === "1");
    }

    if (data.lat !== undefined) {
      updateFields.push("lat = ?");
      updateParams.push(normalizeCoordinate(data.lat));
    }

    if (data.lon !== undefined || data.lng !== undefined) {
      updateFields.push("lon = ?");
      updateParams.push(normalizeCoordinate(data.lon !== undefined ? data.lon : data.lng));
    }

    // Only reset status to pending for admin review if user is not already active
    if (!isDraftOnly && expert.status !== "active") {
      updateFields.push("status = ?", "adminRejectionReason = NULL", "adminRejectedAt = NULL");
      updateParams.push("pending");
    }

    if (updateFields.length > 0) {
      updateParams.push(userId);
      await db.query(
        `UPDATE tbl_yaars SET ${updateFields.join(", ")} WHERE _id = ?`,
        updateParams
      );
    }

    // Sync categories if categoryIds are passed
    if (data.categoryIds && Array.isArray(data.categoryIds)) {
      await db.query("DELETE FROM tbl_yaar_categories WHERE freelancerId = ?", [userId]);
      for (const catId of data.categoryIds) {
        await db.query(
          "INSERT IGNORE INTO tbl_yaar_categories (freelancerId, categoryId) VALUES (?, ?)",
          [userId, catId]
        );
      }
    }

    // Sync portfolios
    if (data.portfolios && Array.isArray(data.portfolios)) {
      for (const p of data.portfolios) {
        if (p._id) {
          await db.query(
            "UPDATE tbl_portfolios SET title = ? WHERE _id = ? AND freelancerId = ?",
            [p.title, p._id, userId]
          );
        }
      }
    }

    const updatedFreelancer = (await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]))[0];

    if (!isDraftOnly) {
      const wasRejected = isRejectedStatus(expert);
      await AdminNotificationService.sendToAdmins("expert", {
        title: wasRejected ? "Yaar Profile Resubmitted" : "New Yaar Profile",
        body: wasRejected
          ? `${getFreelancerIdentityName(updatedFreelancer)} has corrected and resubmitted their Yaar profile for admin approval.`
          : `${getFreelancerIdentityName(updatedFreelancer)} has updated their profile for approval.`,
        data: {
          freelancerId: userId,
          reviewType: "profile",
          previousStatus: expert?.status || null,
          resubmitted: wasRejected,
        },
      });
      await notifyAdminsWhenFreelancerReadyForReview(userId, expert?.status || null);
    }

    return res.status(200).json({ result: updatedFreelancer });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const freelancerProfileCategoryUpdateController = async (req, res) => {
  const userId = req.userId;
  const { categoryIds } = req.body;

  try {
    await ensureFreelancerReviewColumns();
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    if (categoryIds && Array.isArray(categoryIds)) {
      await db.query("DELETE FROM tbl_yaar_categories WHERE freelancerId = ?", [userId]);
      for (const catId of categoryIds) {
        await db.query(
          "INSERT IGNORE INTO tbl_yaar_categories (freelancerId, categoryId) VALUES (?, ?)",
          [userId, catId]
        );
      }
    }

    if (expert.status !== "active") {
      await db.query(
        "UPDATE tbl_yaars SET status = 'pending', adminRejectionReason = NULL, adminRejectedAt = NULL WHERE _id = ?",
        [userId]
      );
    }

    const updatedFreelancer = (await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]))[0];

    const wasRejected = isRejectedStatus(expert);
    await AdminNotificationService.sendToAdmins("expert", {
      title: wasRejected ? "Yaar Categories Resubmitted" : "Yaar Categories Updated",
      body: wasRejected
        ? `${getFreelancerIdentityName(expert)} has corrected and resubmitted service categories for admin approval.`
        : `${getFreelancerIdentityName(expert)} has updated their service categories.`,
      data: {
        freelancerId: userId,
        reviewType: "categories",
        previousStatus: expert?.status || null,
        resubmitted: wasRejected,
      },
    });
    await notifyAdminsWhenFreelancerReadyForReview(userId, expert?.status || null);

    return res.status(200).json({ result: updatedFreelancer });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateFreelancerFcmController = async (req, res) => {
  const userId = req.userId;
  const { fcm } = req.body;

  if (!fcm) {
    return res.status(400).json({ message: "FCM token is required" });
  }

  try {
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    await db.query("UPDATE tbl_yaars SET fcm = ? WHERE _id = ?", [fcm, userId]);
    const updated = (await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]))[0];
    return res.status(200).json(updated);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

let freelancerSchemaEnsured = false;
const ensureFreelancerSchemasOnce = async () => {
  if (freelancerSchemaEnsured) return;
  try {
    await ensureFreelancerLocationColumns();
    await ensureFreelancerReviewColumns();
    freelancerSchemaEnsured = true;
  } catch (_) {}
};

export const getFreelancerMyProfileController = async (req, res) => {
  const userId = req.userId;

  try {
    ensureFreelancerSchemasOnce().catch(() => {});
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0] ? { ...experts[0] } : {};
    if (expert.dob) {
      expert.dob = normalizeDobToYmd(expert.dob);
    }
    let fName = String(expert.firstName || "").trim();
    let lName = String(expert.lastName || "").trim();
    if (fName && lName && (fName.toLowerCase().endsWith(lName.toLowerCase()) || fName.toLowerCase() === lName.toLowerCase())) {
      fName = fName.slice(0, fName.length - lName.length).trim() || fName;
      expert.firstName = fName;
      db.query("UPDATE tbl_yaars SET firstName = ? WHERE _id = ?", [fName, userId]).catch(() => {});
    }
    const fullName = [fName, lName].filter(Boolean).join(" ").trim();
    expert.firstName = fName;
    expert.lastName = lName;
    expert.fullName = fullName || expert.displayName || expert.name || "";
    expert.name = fullName || expert.displayName || expert.name || "";
    expert.displayName = fullName || (expert.displayName && expert.displayName.toLowerCase() !== "yaar" ? expert.displayName : "") || expert.name || fName || "";
    expert.full_name = fullName || expert.displayName || expert.name || "";
    expert.skills = safeJsonParse(expert.skills);
    expert.blackoutDates = safeJsonParse(expert.blackoutDates);
    expert.schedules = safeJsonParse(expert.schedules);
    expert.activityServices = safeJsonParse(expert.activityServices);
    expert.isAvailableNow = expert.isAvailableNow === 1 || expert.isAvailableNow === true || String(expert.isAvailableNow).toLowerCase() === "true" || String(expert.isAvailableNow) === "1";
    expert.instantBooking = expert.instantBooking === 1 || expert.instantBooking === true || String(expert.instantBooking).toLowerCase() === "true" || String(expert.instantBooking) === "1";
    expert.isOnline = expert.isOnline === 1 || expert.isOnline === true || String(expert.isOnline).toLowerCase() === "true" || String(expert.isOnline) === "1";

    // Populate categories
    const categories = await db.query(
      `SELECT c._id, c.name FROM tbl_categories c 
      JOIN tbl_yaar_categories fc ON c._id = fc.categoryId 
      WHERE fc.freelancerId = ? AND c.status = 'active'`,
      [userId]
    );
    expert.categoryIds = categories;

    // Populate portfolios
    const portfolios = await db.query("SELECT * FROM tbl_portfolios WHERE freelancerId = ?", [userId]);
    portfolios.forEach((p) => {
      p.images = safeJsonParse(p.images);
      p.videos = safeJsonParse(p.videos);
    });
    expert.portfolios = portfolios;

    // Synthetic service for mobile backward compatibility
    const services = expert.title || expert.price ? [{
      _id: expert._id,
      title: expert.title || "Companion",
      price: expert.price || 0,
      description: expert.bio || "",
      freelancerId: expert._id,
      images: expert.profile ? [expert.profile] : [],
      status: expert.status || "active",
      schedules: expert.schedules || [],
    }] : [];

    // Client reviews from tbl_client_reviews
    const clientReviews = await db.query(
      `SELECT r._id, r.bookingId AS sourceId, 'direct' AS type, r.clientId AS userId,
        u.firstName AS userFirstName, u.lastName AS userLastName, u.profile AS userProfile,
        r.rating, r.created_at
       FROM tbl_client_reviews r
       LEFT JOIN tbl_clients u ON u._id = r.clientId
       WHERE r.freelancerId = ?
       ORDER BY r.created_at DESC LIMIT 20`,
      [userId]
    );

    const reviews = clientReviews.map((review) => ({
      _id: review._id,
      sourceId: review.sourceId,
      type: review.type,
      userId: {
        _id: review.userId,
        firstName: review.userFirstName,
        lastName: review.userLastName,
        profile: review.userProfile,
      },
      rating: Number(review.rating || 0),
      review: "",
      createdAt: review.created_at,
      created_at: review.created_at,
    }));

    const payload = { ...expert, service: services, reviews };
    return res.status(200).json({ result: payload, data: payload });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateFreelancerLanguageController = async (req, res) => {
  try {
    const language = await updateActorLanguage({
      userId: req.userId,
      userType: "Yaar",
      language: req.body?.language || req.headers?.language || req.headers?.["accept-language"],
    });

    req.freelancer = { ...(req.freelancer || {}), language };
    return res.status(200).json({ message: "language_updated_success", result: { language } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const handleDocumentImageUpload = async (req, res, dbField, folder) => {
  const userId = req.userId;
  const file = req.file;
  if (!file) {
    return res.status(400).json({ message: "No file uploaded" });
  }

  try {
    await ensureFreelancerReviewColumns();
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    const oldFileIdField = `${dbField}FileId`;
    if (expert[oldFileIdField]) {
      try {
        await deletefromBunny(expert[oldFileIdField], folder);
      } catch (err) {
        console.warn(`Error deleting old file ${expert[oldFileIdField]}:`, err);
      }
    }

    const { url, fileName } = await uploadToBunny(file.path, file.originalname, folder);

    await db.query(
      `UPDATE tbl_yaars SET ${dbField} = ?, ${oldFileIdField} = ?, status = 'pending', adminRejectionReason = NULL, adminRejectedAt = NULL WHERE _id = ?`,
      [url, fileName, userId]
    );

    const updated = (await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]))[0];

    const wasRejected = isRejectedStatus(expert);
    await AdminNotificationService.sendToAdmins("expert", {
      title: wasRejected ? `Yaar ${dbField} Resubmitted` : `Yaar ${dbField} Updated`,
      body: wasRejected
        ? `${getFreelancerIdentityName(expert)} has corrected and resubmitted their ${dbField} document for admin approval.`
        : `${getFreelancerIdentityName(expert)} has updated their ${dbField} document.`,
      data: {
        freelancerId: userId,
        reviewType: dbField,
        previousStatus: expert?.status || null,
        resubmitted: wasRejected,
      },
    });
    await notifyAdminsWhenFreelancerReadyForReview(userId, expert?.status || null);

    return res.status(200).json({ ...updated, result: updated });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateProfileImageController = (req, res) =>
  handleDocumentImageUpload(req, res, "profile", "expert");

export const updatePanImageController = (req, res) =>
  handleDocumentImageUpload(req, res, "panImage", "freelancer/pan");

export const updateAadharFrontImageController = (req, res) =>
  handleDocumentImageUpload(req, res, "aadharFrontImage", "freelancer/aadhar");

export const updateAadharBackImageController = (req, res) =>
  handleDocumentImageUpload(req, res, "aadharBackImage", "freelancer/aadhar");

export const updatebankAccountController = async (req, res) => {
  const userId = req.userId;
  const data = req.body;

  try {
    await ensureFreelancerReviewColumns();
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    const fields = [];
    const params = [];

    if (data.withdrawMethod === "bank") {
      fields.push("withdrawMethod = ?", "upiId = ?", "accountName = ?", "bankName = ?", "accountNumber = ?", "ifscCode = ?");
      params.push("bank", "", data.accountName || "", data.bankName || "", data.accountNumber || "", data.ifscCode || "");
    } else {
      fields.push("withdrawMethod = ?", "upiId = ?", "accountName = ?", "bankName = ?", "accountNumber = ?", "ifscCode = ?");
      params.push("upi", data.upiId || "", "", "", "", "");
    }

    if (expert.status !== "active") {
      fields.push("status = ?", "adminRejectionReason = NULL", "adminRejectedAt = NULL");
      params.push("pending");
    }

    params.push(userId);
    await db.query(`UPDATE tbl_yaars SET ${fields.join(", ")} WHERE _id = ?`, params);

    const updated = (await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]))[0];

    const wasRejected = isRejectedStatus(expert);
    await AdminNotificationService.sendToAdmins("expert", {
      title: wasRejected ? "Yaar Payout Resubmitted" : "Yaar Bank Account Updated",
      body: wasRejected
        ? `${getFreelancerIdentityName(expert)} has corrected and resubmitted payout/bank info for admin approval.`
        : `${getFreelancerIdentityName(expert)} has updated their payout/bank info.`,
      data: {
        freelancerId: userId,
        reviewType: "payout",
        previousStatus: expert?.status || null,
        resubmitted: wasRejected,
      },
    });
    await notifyAdminsWhenFreelancerReadyForReview(userId, expert?.status || null);

    return res.status(200).json(updated);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const withDrawApplicationController = async (req, res) => {
  const userId = req.userId;
  const amount = Number(req.body.amount);

  if (!amount || amount <= 0) {
    return res.status(400).json({ message: "Valid amount is required" });
  }

  if (amount < 100) {
    return res.status(400).json({ message: "Minimum withdrawal amount is Rs. 100" });
  }

  try {
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];

    // Extract optional updated payout details from request
    const withdrawMethod = req.body.withdrawMethod || req.body.method || expert.withdrawMethod || "upi";
    const upiId = req.body.upiId !== undefined ? String(req.body.upiId).trim() : (expert.upiId || "");
    const accountName = req.body.accountName !== undefined ? String(req.body.accountName).trim() : (expert.accountName || "");
    const bankName = req.body.bankName !== undefined ? String(req.body.bankName).trim() : (expert.bankName || "");
    const accountNumber = req.body.accountNumber !== undefined ? String(req.body.accountNumber).trim() : (expert.accountNumber || "");
    const ifscCode = req.body.ifscCode !== undefined ? String(req.body.ifscCode).trim() : (expert.ifscCode || "");

    // Update Yaar profile with newly entered payout details if provided
    if (req.body.withdrawMethod || req.body.upiId || req.body.accountNumber) {
      await db.query(
        `UPDATE tbl_yaars 
         SET withdrawMethod = ?, upiId = ?, accountName = ?, bankName = ?, accountNumber = ?, ifscCode = ?
         WHERE _id = ?`,
        [withdrawMethod, upiId, accountName, bankName, accountNumber, ifscCode, userId]
      );
    }

    // Atomic check + deduct to prevent race condition / double-spend
    const updateResult = await db.query(
      "UPDATE tbl_yaars SET wallet = wallet - ? WHERE _id = ? AND wallet >= ?",
      [amount, userId, amount]
    );

    if (!updateResult || updateResult.affectedRows === 0) {
      return res.status(400).json({ message: "Insufficient Balance" });
    }

    // Create walletDebit transaction
    const transactionId = generateId();
    const commission = 0;
    const freelancerAmount = amount;

    await db.query(
      `INSERT INTO tbl_transactions 
      (_id, freelancerId, amount, type, status, paymentGateway, description,
       withdrawMethod, upiId, accountName, bankName, accountNumber, ifscCode, commission, freelancerAmount) 
      VALUES (?, ?, ?, 'debit', 'pending', 'online', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        transactionId,
        userId,
        amount,
        `Withdraw request: ${amount}`,
        withdrawMethod,
        upiId,
        accountName,
        bankName,
        accountNumber,
        ifscCode,
        commission,
        freelancerAmount
      ]
    );

    const expertName = [expert.firstName, expert.lastName].filter(Boolean).join(" ").trim() || "Yaar";
    await AdminNotificationService.sendToAdmins("withdrawal", {
      title: "Yaar withdrawal request",
      body: `${expertName} requested withdrawal of Rs ${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}.`,
      data: {
        type: "expert_withdrawal_pending",
        actorType: "expert",
        freelancerId: userId,
        withdrawalId: transactionId,
        transactionId,
        grossAmount: amount,
        commission: 0,
        netPayout: freelancerAmount,
        commissionRate: 0,
        payoutMethod: withdrawMethod,
        url: "/admin/withdrawals?type=expert",
      },
    });

    const isUpi = withdrawMethod.toLowerCase().includes("upi");
    const destination = isUpi
      ? (upiId || "UPI ID")
      : `${bankName || "Bank"} (A/C: •••• ${accountNumber.length > 4 ? accountNumber.slice(-4) : accountNumber})`;

    return res.status(200).json({
      success: true,
      message: "Withdraw Request Successful",
      transactionId,
      referenceId: `REF-${transactionId.slice(-8).toUpperCase()}`,
      amount,
      method: isUpi ? "UPI" : "Bank Transfer",
      destination,
      status: "pending",
      processingTime: "24-48 hours",
      processingNote: "Transfers require 24-48 hours to reflect in your account.",
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getFreelancerWithdrawDetailsController = async (req, res) => {
  const userId = req.userId;
  try {
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    const availableBalance = Number(expert.wallet || 0);

    return res.status(200).json({
      success: true,
      availableBalance,
      wallet: availableBalance,
      minWithdrawalAmount: 100,
      maxWithdrawalAmount: 50000,
      platformFee: 0,
      isReadyToWithdraw: availableBalance >= 100,
      withdrawMethod: expert.withdrawMethod || "upi",
      upiId: expert.upiId || "",
      accountName: expert.accountName || "",
      bankName: expert.bankName || "",
      accountNumber: expert.accountNumber || "",
      ifscCode: expert.ifscCode || "",
      processingTime: "24-48 hours",
      processingNote: "Withdrawal requests are processed within 24-48 hours."
    });
  } catch (error) {
    console.error("getFreelancerWithdrawDetailsController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getFreelancerWithdrawStatusController = async (req, res) => {
  const userId = req.userId;
  const transactionId = req.params.id || req.query.transactionId;

  try {
    let query = `
      SELECT * FROM tbl_transactions
      WHERE freelancerId = ? AND type = 'debit'
    `;
    const params = [userId];

    if (transactionId) {
      query += ` AND (_id = ? OR utrNumber = ?)`;
      params.push(transactionId, transactionId);
    }

    query += ` ORDER BY created_at DESC LIMIT 1`;

    const txRows = await db.query(query, params);

    if (!txRows || txRows.length === 0) {
      const expert = (await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]))?.[0];
      return res.status(200).json({
        success: true,
        referenceId: `REF-${(userId || "0000").slice(-6).toUpperCase()}`,
        transactionId: `TXN-${Date.now()}`,
        amount: 0,
        currentStatus: "pending",
        method: (expert?.withdrawMethod || "upi").toLowerCase().includes("bank") ? "Bank Transfer" : "UPI",
        destinationMasked: expert?.upiId || "Your Account",
        createdAt: new Date().toISOString(),
        processingTime: "24-48 hours"
      });
    }

    const tx = txRows[0];
    const isUpi = (tx.withdrawMethod || "upi").toLowerCase().includes("upi");
    let destMasked = "";
    if (isUpi) {
      destMasked = tx.upiId || "UPI Account";
    } else {
      const acct = String(tx.accountNumber || "");
      const last4 = acct.length > 4 ? acct.slice(-4) : acct;
      destMasked = `${tx.bankName || "Bank"} •••• ${last4}`;
    }

    return res.status(200).json({
      success: true,
      referenceId: tx.utrNumber || `REF-${String(tx._id).slice(-8).toUpperCase()}`,
      withdrawalId: tx._id,
      transactionId: tx._id,
      amount: Number(tx.amount || 0),
      currentStatus: tx.status || "pending",
      method: isUpi ? "UPI" : "Bank Transfer",
      destinationMasked: destMasked,
      bankName: tx.bankName || "",
      accountNumberMasked: destMasked,
      createdAt: tx.created_at || new Date().toISOString(),
      processingTime: "24-48 hours",
      processingNote: "Transfers require 24-48 hours to reflect in your account."
    });
  } catch (error) {
    console.error("getFreelancerWithdrawStatusController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const aadharPanVerifyController = async (req, res) => {
  const userId = req.userId;

  try {
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    // Mock IDFY verify flow since it integrates custom external redirect/webhooks
    const task_id = crypto.randomUUID();
    return res.status(200).json({
      status: "INITIATED",
      task_id,
      message: "DigiLocker verification process started successfully.",
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const sendEmailOtpController = async (req, res) => {
  try {
    const userId = req.userId;
    const { email } = req.body;

    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    const incomingEmail = String(email || "").trim().toLowerCase();
    const existingEmail = String(expert.email || "").trim().toLowerCase();

    if (!incomingEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(incomingEmail)) {
      return res.status(400).json({ message: "Valid email is required" });
    }

    if (incomingEmail !== existingEmail) {
      await db.query("UPDATE tbl_yaars SET email = ?, isEmailVerified = FALSE WHERE _id = ?", [incomingEmail, userId]);
      expert.email = incomingEmail;
      expert.isEmailVerified = false;
    }

    if (expert.isEmailVerified) {
      return res.status(400).json({ message: "Email already verified" });
    }

    const ip = getClientIp(req);
    const limit = assertOtpSendAllowed({ phoneNumber: incomingEmail, ip, channel: "email-verification" });
    if (!limit.allowed) {
      res.set("Retry-After", String(limit.retryAfterSeconds));
      return res.status(limit.statusCode).json({
        message: limit.message,
        retryAfterSeconds: limit.retryAfterSeconds,
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    cacheEmailOtp(incomingEmail, otp, OTP_SECURITY_CONFIG.otpTtlSeconds);

    const language = req.freelancer?.language || req.query?.lang || req.query?.language || req.body?.language || req.headers?.language || req.headers?.["accept-language"] || "en";
    await sendVerificationOTPEmail(incomingEmail, otp, 10, language);
    recordOtpSendAttempt({ phoneNumber: incomingEmail, ip, channel: "email-verification" });
    registerOtpChallenge(`email:${incomingEmail}`);
    return res.status(200).json({
      message: "OTP sent successfully",
      cooldownSeconds: OTP_SECURITY_CONFIG.resendCooldownSeconds,
      expiresInSeconds: OTP_SECURITY_CONFIG.otpTtlSeconds,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const verifyEmailOtpController = async (req, res) => {
  try {
    const userId = req.userId;
    const { otp } = req.body;

    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    const incomingEmail = String(expert.email || "").trim().toLowerCase();
    const verifyLimit = assertOtpVerifyAllowed(`email:${incomingEmail}`);
    if (!verifyLimit.allowed) {
      res.set("Retry-After", String(verifyLimit.retryAfterSeconds));
      return res.status(429).json({
        message: verifyLimit.message,
        retryAfterSeconds: verifyLimit.retryAfterSeconds,
      });
    }

    const cachedOtp = getCachedEmailOtp(incomingEmail);
    if (!cachedOtp || cachedOtp !== otp) {
      const failure = recordOtpVerifyFailure(`email:${incomingEmail}`);
      return res.status(failure.locked ? 429 : 400).json({
        message: failure.locked ? "Too many invalid OTP attempts. Please request a new OTP after the cooldown." : "Invalid OTP",
        remainingAttempts: failure.remainingAttempts,
        retryAfterSeconds: failure.retryAfterSeconds,
      });
    }

    await db.query("UPDATE tbl_yaars SET isEmailVerified = TRUE WHERE _id = ?", [userId]);
    deleteEmailCachedOtp(incomingEmail);
    clearOtpChallenge(`email:${incomingEmail}`);

    return res.status(200).json({ message: "Email verified successfully" });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const addBlackoutDatesController = async (req, res) => {
  const userId = req.userId;
  const { dates } = req.body;

  if (!Array.isArray(dates)) {
    return res.status(400).json({ message: "dates must be an array" });
  }

  const normalizedDates = [...new Set(dates.map((date) => String(date || "").trim()))].filter(Boolean);
  if (normalizedDates.length !== dates.length) {
    return res.status(400).json({ message: "dates must contain valid date values" });
  }

  try {
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    // Save formatted date array as JSON string
    await db.query("UPDATE tbl_yaars SET blackoutDates = ? WHERE _id = ?", [
      JSON.stringify(normalizedDates),
      userId,
    ]);

    return res.status(200).json(normalizedDates);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const changeInstantBookingStatusController = async (req, res) => {
  const userId = req.userId;
  const { instantBooking, isAvailableNow, isOnline } = req.body;
  const rawVal = isAvailableNow !== undefined ? isAvailableNow : (instantBooking !== undefined ? instantBooking : isOnline);
  const boolVal = rawVal === true || rawVal === 1 || String(rawVal).toLowerCase() === "true" || String(rawVal) === "1";
  const intVal = boolVal ? 1 : 0;

  try {
    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    await db.query("UPDATE tbl_yaars SET instantBooking = ?, isAvailableNow = ? WHERE _id = ?", [
      intVal,
      intVal,
      userId,
    ]);

    return res.status(200).json({
      success: true,
      instantBooking: boolVal,
      isAvailableNow: boolVal,
      isOnline: Boolean(experts[0].isOnline),
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const freelancerAcceptAgreementController = async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ message: "Signature image is required" });
    }
    const userId = req.userId;

    const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    if (expert.agreementImageFileId) {
      try {
        await deletefromBunny(expert.agreementImageFileId, "freelancer/signature");
      } catch (err) {
        console.warn("Error deleting old signature:", err);
      }
    }

    const { url, fileName } = await uploadToBunny(file.path, file.originalname, "freelancer/signature");

    await db.query(
      `UPDATE tbl_yaars SET 
        isAgreementAccepted = TRUE, 
        agreementAcceptedAt = ?, 
        agreementImageUrl = ?, 
        agreementImageFileId = ? 
      WHERE _id = ?`,
      [new Date(), url, fileName, userId]
    );

    const updated = (await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]))[0];
    return res.status(200).json(updated);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const userGetAllFreelancersController = async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const keyword = req.query.keyword || "";
  const city = (req.query.city || "").trim();

  try {
    await ensureFreelancerDisplayNameColumn();
    let query = "SELECT * FROM tbl_yaars WHERE status = 'active'";
    const params = [];

    if (city && city.toLowerCase() !== "all" && city.toLowerCase() !== "all cities") {
      query += " AND (city LIKE ? OR state LIKE ? OR serviceLocation LIKE ?)";
      const cityPattern = `%${city}%`;
      params.push(cityPattern, cityPattern, cityPattern);
    }

    if (keyword) {
      query += " AND (displayName LIKE ? OR firstName LIKE ? OR lastName LIKE ? OR phoneNumber LIKE ? OR email LIKE ? OR bio LIKE ? OR skills LIKE ? OR city LIKE ? OR state LIKE ? OR serviceLocation LIKE ? OR experience LIKE ?)";
      const pattern = `%${keyword}%`;
      params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }

    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
    params.push(limit, offset);

    const result = await db.query(query, params);

    // Count
    let countQuery = "SELECT COUNT(*) as total FROM tbl_yaars WHERE status = 'active'";
    const countParams = [];
    if (city && city.toLowerCase() !== "all" && city.toLowerCase() !== "all cities") {
      countQuery += " AND (city LIKE ? OR state LIKE ? OR serviceLocation LIKE ?)";
      const cityPattern = `%${city}%`;
      countParams.push(cityPattern, cityPattern, cityPattern);
    }
    if (keyword) {
      countQuery += " AND (displayName LIKE ? OR firstName LIKE ? OR lastName LIKE ? OR phoneNumber LIKE ? OR email LIKE ? OR bio LIKE ? OR skills LIKE ? OR city LIKE ? OR state LIKE ? OR serviceLocation LIKE ? OR experience LIKE ?)";
      const pattern = `%${keyword}%`;
      countParams.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }
    const countResult = await db.query(countQuery, countParams);
    const total = countResult[0]?.total || 0;

    if (result.length > 0) {
      try {
        const allPossibleIds = [];
        result.forEach(f => {
          if (f._id) allPossibleIds.push(f._id, String(f._id));
          if (f.freelancerId) allPossibleIds.push(f.freelancerId, String(f.freelancerId));
        });
        const uniqueIds = [...new Set(allPossibleIds)];

        const catRows = await db.query(
          `SELECT fc.freelancerId, c._id, c.name, c.image AS icon, c.image, c.slug 
           FROM tbl_categories c 
           JOIN tbl_yaar_categories fc ON (c._id = fc.categoryId OR c.slug = fc.categoryId) 
           WHERE fc.freelancerId IN (?) AND (c.status <> 'deleted' OR c.status IS NULL)`,
          [uniqueIds]
        );
        const catMap = {};
        catRows.forEach((r) => {
          const fid = String(r.freelancerId);
          if (!catMap[fid]) catMap[fid] = [];
          catMap[fid].push({ _id: r._id, name: r.name, icon: r.icon || r.image, image: r.image, slug: r.slug });
        });
        result.forEach((f) => {
          f.skills = safeJsonParse(f.skills);
          f.blackoutDates = safeJsonParse(f.blackoutDates);
          f.activityServices = safeJsonParse(f.activityServices) || [];
          let fCategories = catMap[String(f._id)] || catMap[String(f.freelancerId)] || [];
          if (fCategories.length === 0 && Array.isArray(f.skills) && f.skills.length > 0) {
            fCategories = f.skills.map((s) => ({ _id: s, name: String(s), slug: String(s).toLowerCase() }));
          }
          f.categories = fCategories;
          f.categoryIds = fCategories;
          f.isAvailableNow = f.isAvailableNow !== undefined && f.isAvailableNow !== null 
            ? (f.isAvailableNow === 1 || f.isAvailableNow === true || String(f.isAvailableNow).toLowerCase() === "true" || String(f.isAvailableNow) === "1")
            : (f.instantBooking === 1 || f.instantBooking === true || String(f.instantBooking).toLowerCase() === "true" || String(f.instantBooking) === "1");
        });
      } catch (err) {
        console.error("Error populating categories in userGetAllFreelancersController:", err);
        result.forEach((f) => {
          f.skills = safeJsonParse(f.skills);
          f.blackoutDates = safeJsonParse(f.blackoutDates);
          let fCategories = [];
          if (Array.isArray(f.skills) && f.skills.length > 0) {
            fCategories = f.skills.map((s) => ({ _id: s, name: String(s), slug: String(s).toLowerCase() }));
          }
          f.categories = fCategories;
          f.categoryIds = fCategories;
          f.isAvailableNow = f.isAvailableNow !== undefined && f.isAvailableNow !== null 
            ? (f.isAvailableNow === 1 || f.isAvailableNow === true || String(f.isAvailableNow).toLowerCase() === "true" || String(f.isAvailableNow) === "1")
            : (f.instantBooking === 1 || f.instantBooking === true || String(f.instantBooking).toLowerCase() === "true" || String(f.instantBooking) === "1");
        });
      }
    }

    return res.status(200).json({ result, total });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const userGetFreelancerByIdController = async (req, res) => {
  const { id } = req.params;

  try {
    await ensureFreelancerLocationColumns();
    await ensureFreelancerDisplayNameColumn();
    const experts = await db.query(
      `SELECT _id, freelancerId, firstName, lastName, displayName, title, price, offeringDescription, expectations, profile, city, state, serviceLocation, serviceRadius, lat, lon, totalReview, averageRating, jobsCompleted, experience, bio, skills, phoneNumber, isAvailableNow, instantBooking, isOnline, isVerified, isAadharVerified, dob, gender, blackoutDates, schedules, activityServices, status 
      FROM tbl_yaars WHERE (_id = ? OR phoneNumber = ? OR phoneNumber LIKE ?) AND status != 'deleted'`,
      [id, id, `%${id}`]
    );

    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    const expert = experts[0];
    const realId = expert._id;
    expert.skills = safeJsonParse(expert.skills);
    expert.blackoutDates = safeJsonParse(expert.blackoutDates);
    expert.schedules = safeJsonParse(expert.schedules);
    expert.activityServices = safeJsonParse(expert.activityServices);

    // Selected Categories for Yaar
    const selectedCats = await db.query(
      `SELECT c._id, c.name, c.image, c.image AS icon, c.slug, c.parentId 
       FROM tbl_categories c 
       JOIN tbl_yaar_categories fc ON (c._id = fc.categoryId OR c.slug = fc.categoryId) 
       WHERE fc.freelancerId = ? AND (c.status <> 'deleted' OR c.status IS NULL)`,
      [realId]
    );

    let categories = [];
    if (selectedCats && selectedCats.length > 0) {
      const parentCatIds = selectedCats.filter(c => !c.parentId).map(c => c._id);
      let subCatRows = [];
      if (parentCatIds.length > 0) {
        subCatRows = await db.query(
          `SELECT _id, name, slug, parentId, image 
           FROM tbl_categories 
           WHERE parentId IN (?) AND (status <> 'deleted' OR status IS NULL)
           ORDER BY name ASC`,
          [parentCatIds]
        );
      }

      categories = selectedCats.map(cat => {
        const subs = subCatRows.filter(sc => String(sc.parentId) === String(cat._id));
        return {
          _id: cat._id,
          name: cat.name,
          slug: cat.slug,
          image: cat.image,
          icon: cat.icon || cat.image,
          parentId: cat.parentId,
          subCategories: subs.map(s => ({ _id: s._id, name: s.name, slug: s.slug })),
          activities: subs.map(s => s.name),
        };
      });
    }

    // Synthetic service & offering structure for mobile app
    const services = (expert.title || expert.price || expert.offeringDescription || expert.expectations) ? [{
      _id: expert._id,
      title: expert.title || "Yaar Companion",
      price: expert.price || 0,
      hourlyPrice: expert.price || 0,
      duration: "1 Hour",
      images: expert.profile ? [expert.profile] : [],
      description: expert.offeringDescription || expert.bio || "",
      offeringDescription: expert.offeringDescription || "",
      requirements: expert.expectations || "",
      expectations: expert.expectations || "",
      whatToExpect: expert.expectations || "",
      freelancerId: expert._id,
      status: expert.status || "active",
    }] : [];

    // Portfolios
    const portfolios = await db.query(
      `SELECT p._id, p.title, p.description, p.images, p.image, p.status, p.created_at, p.updated_at,
              c._id AS categoryId, c.name AS categoryName
       FROM tbl_portfolios p
       LEFT JOIN tbl_categories c ON c._id = p.categoryId
       WHERE p.freelancerId = ?
         AND COALESCE(p.status, 'pending') <> 'rejected'
       ORDER BY p.created_at DESC
       LIMIT 12`,
      [realId]
    );
    portfolios.forEach((p) => {
      const storedImage = p.image || "";
      p.images = safeJsonParse(p.images);
      p.image = storedImage || (Array.isArray(p.images) ? p.images[0] || "" : "");
      p.categoryId = p.categoryId
        ? {
            _id: p.categoryId,
            name: p.categoryName || "",
          }
        : null;
    });

    const clientReviews = await db.query(
      `SELECT r._id, r.bookingId AS sourceId, 'direct' AS type, r.clientId AS userId,
        u.firstName AS userFirstName, u.lastName AS userLastName, u.profile AS userProfile,
        r.rating, r.created_at
       FROM tbl_client_reviews r
       LEFT JOIN tbl_clients u ON u._id = r.clientId
       WHERE r.freelancerId = ?
       ORDER BY r.created_at DESC LIMIT 20`,
      [realId]
    );

    const allReviews = clientReviews.map((review) => ({
      _id: review._id,
      sourceId: review.sourceId,
      type: review.type,
      userId: {
        _id: review.userId,
        firstName: review.userFirstName,
        lastName: review.userLastName,
        profile: review.userProfile,
      },
      rating: Number(review.rating || 0),
      review: "",
      createdAt: review.created_at,
      created_at: review.created_at,
    }));

    return res.status(200).json({
      ...expert,
      activityServices: expert.activityServices || [],
      offeringTitle: expert.title || "",
      offeringDescription: expert.offeringDescription || "",
      offeringExpectations: expert.expectations || "",
      expectations: expert.expectations || "",
      requirements: expert.expectations || "",
      whatToExpect: expert.expectations || "",
      categories,
      categoryIds: categories,
      schedules: expert.schedules || [],
      services,
      service: services,
      portfolio: portfolios,
      portfolios,
      reviews: allReviews,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const deleteFreelancerProfileController = async (req, res) => {
  const userId = req.userId;
  const requestedUserId = req.params.id;

  if (requestedUserId && requestedUserId !== userId) {
    return res.status(403).json({ message: "You can only delete your own account" });
  }

  try {
    await ensureFreelancerDeletionSnapshotColumn();
    const experts = await db.query(
      "SELECT _id, status, deletionSnapshot FROM tbl_yaars WHERE _id = ?",
      [userId]
    );

    if (!experts || experts.length === 0) {
      return res.status(404).json({ message: "Yaar not found" });
    }

    if (experts[0].status === "deleted") {
      return res.status(200).json({ message: "Account already deleted" });
    }

    const deletionSnapshot = JSON.stringify({
      previousStatus: experts[0].status,
    });

    await db.query("START TRANSACTION");
    try {
      await db.query(
        "UPDATE tbl_yaars SET status = 'deleted', fcm = '', isOnline = FALSE, instantBooking = FALSE, deletionSnapshot = ? WHERE _id = ?",
        [deletionSnapshot, userId]
      );
      await db.query("COMMIT");
    } catch (txErr) {
      await db.query("ROLLBACK");
      throw txErr;
    }

    console.info(JSON.stringify({
      event: "account_soft_deleted",
      actorType: "expert",
      actorId: userId,
      status: "success",
    }));

    return res.status(200).json({ message: "Account deleted successfully" });
  } catch (error) {
    console.error(JSON.stringify({
      event: "account_soft_delete_failed",
      actorType: "expert",
      actorId: userId,
      status: "failure",
      errorMessage: error.message,
    }));
    return res.status(500).json({ message: error.message });
  }
};

export const markPreviewedController = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    await ensureOnboardingTable();
    await db.query("UPDATE tbl_yaars SET isPreviewed = TRUE WHERE _id = ?", [userId]);
    const state = await getYaarOnboardingState(userId);

    return res.status(200).json({
      success: true,
      message: "Preview marked as completed",
      data: state,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const submitForApprovalController = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    await ensureOnboardingTable();

    const yaars = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [userId]);
    if (!yaars || yaars.length === 0) {
      return res.status(404).json({ success: false, message: "Yaar not found" });
    }
    const yaar = yaars[0];

    // Mark as isReady, isPreviewed, status = 'pending', clear previous rejection reason
    await db.query(
      `UPDATE tbl_yaars SET 
        isReady = TRUE, 
        isPreviewed = TRUE, 
        status = 'pending',
        adminRejectionReason = NULL,
        adminRejectedAt = NULL,
        updated_at = NOW() 
      WHERE _id = ?`,
      [userId]
    );

    // Notify admins that Yaar has submitted their profile for approval
    try {
      await AdminNotificationService.sendToAdmins("expert_ready_for_review", {
        title: "Yaar Profile Submitted for Approval",
        body: `${yaar.displayName || yaar.firstName || "Yaar"} has submitted their profile for admin review.`,
        data: {
          freelancerId: userId,
          reviewType: "onboarding_submission",
          status: "pending",
          url: `/admin/freelancers/${userId}`,
        },
      });
    } catch (notifErr) {
      console.warn("Failed to notify admins of Yaar submission:", notifErr.message);
    }

    const state = await getYaarOnboardingState(userId);

    return res.status(200).json({
      success: true,
      message: "Profile successfully submitted for admin approval",
      data: state,
    });
  } catch (error) {
    console.error("submitForApprovalController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getFreelancerEarningsController = async (req, res) => {
  try {
    const userId = req.userId || req.freelancer?._id || req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const yaars = await db.query(
      "SELECT _id, firstName, lastName, wallet, withdrawMethod, upiId, accountName, bankName, accountNumber, ifscCode FROM tbl_yaars WHERE _id = ?",
      [userId]
    );

    if (!yaars || yaars.length === 0) {
      return res.status(404).json({ success: false, message: "Yaar not found" });
    }

    const yaar = yaars[0];
    let availableBalance = Number(yaar.wallet || 0);

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString().slice(0, 19).replace("T", " ");

    const dayOfWeek = (now.getDay() + 6) % 7;
    const weekStartDate = new Date(now);
    weekStartDate.setDate(now.getDate() - dayOfWeek);
    weekStartDate.setHours(0, 0, 0, 0);
    const weekStart = weekStartDate.toISOString().slice(0, 19).replace("T", " ");

    const monthStartDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthStart = monthStartDate.toISOString().slice(0, 19).replace("T", " ");

    // Resolve default system commission percent
    let systemCommissionRate = 20;
    try {
      const systemRows = await db.query(
        "SELECT setting_value FROM tbl_system_settings WHERE setting_key = 'default_platform_commission_percent'"
      );
      if (systemRows?.[0]?.setting_value) {
        const rate = Number(systemRows[0].setting_value);
        if (Number.isFinite(rate) && rate > 0) systemCommissionRate = rate;
      }
    } catch (_) {}

    const yaarCommissionRate = Number(yaar.adminComission || 0);
    const effectiveCommissionRate = yaarCommissionRate > 0 ? yaarCommissionRate : systemCommissionRate;

    // Helper to parse description metadata
    const parseMeta = (desc, createdAt) => {
      let activity = "Companion Meetup";
      let date = createdAt;
      let time = "6:00 PM";
      let address = "Indore, Madhya Pradesh";
      let metaServicePrice = null;
      let metaClientPlatformFee = null;
      let metaCommissionRate = null;
      if (desc && typeof desc === "string") {
        const trimmed = desc.trim();
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.activity) activity = parsed.activity;
            if (parsed.date) date = parsed.date;
            if (parsed.time) time = parsed.time;
            if (parsed.address) address = parsed.address;
            if (parsed.servicePrice !== undefined) metaServicePrice = Number(parsed.servicePrice);
            if (parsed.clientPlatformFee !== undefined) metaClientPlatformFee = Number(parsed.clientPlatformFee);
            if (parsed.commissionRate !== undefined) metaCommissionRate = Number(parsed.commissionRate);
          } catch (_) {}
        } else if (trimmed.length > 0 && trimmed !== "Booked via InstaYaar Mobile App") {
          activity = trimmed;
        }
      }
      return { activity, date, time, address, servicePrice: metaServicePrice, clientPlatformFee: metaClientPlatformFee, commissionRate: metaCommissionRate };
    };

    // Helper to compute exact financial breakdown strictly on servicePrice
    const computeBreakdown = (amount, desc) => {
      const totalPaid = Number(amount || 0);
      const meta = parseMeta(desc);
      let servicePrice = totalPaid;
      let clientPlatformFee = 49.0;

      if (meta.servicePrice !== null && meta.servicePrice !== undefined && Number(meta.servicePrice) > 0) {
        servicePrice = Number(meta.servicePrice);
        clientPlatformFee = Number(meta.clientPlatformFee ?? Math.max(0, totalPaid - servicePrice));
      } else if (meta.clientPlatformFee !== null && meta.clientPlatformFee !== undefined) {
        clientPlatformFee = Number(meta.clientPlatformFee);
        servicePrice = Math.max(0, totalPaid - clientPlatformFee);
      } else if (totalPaid > 49) {
        clientPlatformFee = 49.0;
        servicePrice = Math.max(0, totalPaid - 49);
      } else {
        servicePrice = totalPaid;
        clientPlatformFee = 0;
      }

      const commission = Math.round(servicePrice * (effectiveCommissionRate / 100) * 100) / 100;
      const net = Math.max(0, Math.round((servicePrice - commission) * 100) / 100);
      return { totalPaid, servicePrice, clientPlatformFee, commission, net };
    };

    // Get all transactions for this freelancer to compute exact stats
    const allTxRows = await db.query(
      `SELECT _id, amount, commission, freelancerAmount, type, status, bookingStatus, created_at, description
       FROM tbl_transactions
       WHERE freelancerId = ?`,
      [userId]
    );

    let totalEarned = 0;
    let todayEarned = 0;
    let todayCount = 0;
    let weekEarned = 0;
    let weekCount = 0;
    let monthEarned = 0;
    let monthCount = 0;
    let upcomingEarned = 0;
    let upcomingCount = 0;
    let totalWithdrawn = 0;
    let pendingWithdrawn = 0;

    for (const tx of allTxRows || []) {
      const tCreated = new Date(tx.created_at);
      if (tx.type === "credit") {
        const bStatus = (tx.bookingStatus || "").toLowerCase();
        const tStatus = (tx.status || "").toLowerCase();
        const { commission, net } = computeBreakdown(tx.amount, tx.description);

        // Synchronize in DB if mismatched
        if (tx.commission !== commission || tx.freelancerAmount !== net) {
          await db.query(
            "UPDATE tbl_transactions SET commission = ?, freelancerAmount = ? WHERE _id = ?",
            [commission, net, tx._id]
          ).catch(() => {});
        }

        if (bStatus === "completed") {
          totalEarned += net;
          if (tCreated >= new Date(todayStart)) {
            todayEarned += net;
            todayCount++;
          }
          if (tCreated >= new Date(weekStart)) {
            weekEarned += net;
            weekCount++;
          }
          if (tCreated >= new Date(monthStart)) {
            monthEarned += net;
            monthCount++;
          }
        } else if (
          bStatus !== "cancelled" &&
          tStatus !== "refunded" &&
          tStatus !== "cancelled" &&
          (bStatus === "pending" || bStatus === "confirmed" || bStatus === "in_progress" || bStatus === "active" || bStatus === "started" || !bStatus)
        ) {
          upcomingEarned += net;
          upcomingCount++;
        }
      } else if (tx.type === "debit") {
        const dStatus = (tx.status || "").toLowerCase();
        const dAmount = Number(tx.amount || 0);
        if (dStatus === "completed" || dStatus === "success" || dStatus === "paid") {
          totalWithdrawn += dAmount;
        } else if (dStatus === "pending" || dStatus === "approved" || dStatus === "processing") {
          pendingWithdrawn += dAmount;
        }
      }
    }

    const calculatedWallet = Math.max(0, Math.round((totalEarned - totalWithdrawn - pendingWithdrawn) * 100) / 100);
    availableBalance = calculatedWallet;
    await db.query("UPDATE tbl_yaars SET wallet = ? WHERE _id = ?", [availableBalance, userId]).catch(() => {});

    const isPayoutLinked = Boolean(
      (yaar.withdrawMethod === "upi" && yaar.upiId) ||
      (yaar.withdrawMethod === "bank" && yaar.accountNumber && yaar.ifscCode) ||
      yaar.upiId ||
      yaar.accountNumber
    );

    let maskedAccount = "InstaYaar Wallet";
    if (yaar.withdrawMethod === "upi" && yaar.upiId) {
      maskedAccount = `UPI: ${yaar.upiId}`;
    } else if (yaar.accountNumber) {
      const last4 = String(yaar.accountNumber).slice(-4);
      maskedAccount = `${yaar.bankName || "Bank"} •••• ${last4}`;
    }

    // Get recent booking transactions with client details (strictly bookings, excluding withdrawals/payouts)
    const recentTxRows = await db.query(
      `SELECT t._id AS id, t.bookingId, t.amount AS grossAmount, t.commission AS platformFee,
              t.freelancerAmount,
              t.type, t.status, t.bookingStatus, t.created_at, t.updated_at, t.description,
              t.paymentGateway, t.method,
              u.firstName AS clientFirstName, u.lastName AS clientLastName, u.profile AS clientAvatar,
              u.isVerified AS isClientVerified, 25 AS clientAge
       FROM tbl_transactions t
       LEFT JOIN tbl_clients u ON u._id = t.userId
       WHERE t.freelancerId = ? AND t.type = 'credit'
       ORDER BY t.created_at DESC
       LIMIT 50`,
      [userId]
    );

    const formattedTransactions = (recentTxRows || []).map((tx) => {
      const meta = parseMeta(tx.description, tx.created_at);
      const clientFullName = [tx.clientFirstName, tx.clientLastName].filter(Boolean).join(" ").trim() || "Client";
      const activity = meta.activity || "Companion Meetup";
      const dateFormatted = meta.date
        ? `${meta.date}${meta.time ? ` • ${meta.time}` : ""}`
        : new Date(tx.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

      const { totalPaid, servicePrice, clientPlatformFee, commission, net } = computeBreakdown(tx.grossAmount, tx.description);
      const finalNet = net;
      const completedFormatted = tx.updated_at
        ? new Date(tx.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
        : dateFormatted;

      const digitsOnly = String(tx.id).replace(/[^0-9]/g, "");
      const txCode = `TXN${(digitsOnly.length >= 6 ? digitsOnly : String(tx.id)).slice(-10).padStart(10, "0")}`;

      // Normalize status accurately based on booking lifecycle
      const bStatus = (tx.bookingStatus || "").toLowerCase();
      const tStatus = (tx.status || "").toLowerCase();
      let normalizedStatus = "pending";

      if (bStatus === "completed") {
        normalizedStatus = "completed";
      } else if (bStatus === "in_progress" || bStatus === "ongoing" || bStatus === "active" || bStatus === "started") {
        normalizedStatus = "in_progress";
      } else if (bStatus === "confirmed" || bStatus === "accepted") {
        normalizedStatus = "confirmed";
      } else if (bStatus === "cancelled" || bStatus === "canceled" || tStatus === "refunded" || tStatus === "cancelled") {
        normalizedStatus = "cancelled";
      } else if (bStatus === "pending") {
        normalizedStatus = "pending";
      } else {
        normalizedStatus = bStatus || "pending";
      }

      return {
        id: String(tx.id),
        _id: String(tx.id),
        transactionCode: txCode,
        bookingId: String(tx.bookingId || `BK-${String(tx.id).slice(0, 8).toUpperCase()}`),
        clientName: clientFullName,
        userName: clientFullName,
        clientAge: Number(tx.clientAge || 25),
        clientAvatarUrl: tx.clientAvatar || "",
        userAvatar: tx.clientAvatar || "",
        isClientVerified: Boolean(tx.isClientVerified),
        activity,
        serviceName: activity,
        bookingTitle: `${activity} with ${clientFullName}`,
        dateTimeFormatted: dateFormatted,
        bookingDateTimeFormatted: dateFormatted,
        locationArea: meta.address || "Indore, Madhya Pradesh",
        location: meta.address || "Indore, Madhya Pradesh",
        grossAmount: totalPaid,
        totalPaidByClient: totalPaid,
        amount: totalPaid,
        price: totalPaid,
        servicePrice: servicePrice,
        serviceCharge: servicePrice,
        clientPlatformFee: clientPlatformFee,
        platformFee: commission,
        commission: commission,
        platformCommission: commission,
        feePercentage: `${effectiveCommissionRate}%`,
        commissionRate: effectiveCommissionRate,
        netEarning: finalNet,
        freelancerAmount: finalNet,
        yaarEarning: finalNet,
        status: normalizedStatus,
        bookingStatus: tx.bookingStatus || normalizedStatus,
        completedOnFormatted: completedFormatted,
        paymentMethod: tx.paymentGateway === "wallet" ? "InstaYaar Wallet" : (tx.method ? String(tx.method).toUpperCase() : "Online Payment (UPI)"),
        payoutDateFormatted: completedFormatted,
        payoutToMasked: maskedAccount,
        created_at: tx.created_at,
      };
    });

    const summaryObj = {
      availableBalance: availableBalance,
      wallet: availableBalance,
      totalEarnings: Math.round(totalEarned * 100) / 100,
      totalEarned: Math.round(totalEarned * 100) / 100,
      todayEarnings: Math.round(todayEarned * 100) / 100,
      todayBookingsCount: todayCount,
      weekEarnings: Math.round(weekEarned * 100) / 100,
      thisWeekEarnings: Math.round(weekEarned * 100) / 100,
      weekBookingsCount: weekCount,
      thisWeekBookingsCount: weekCount,
      monthEarnings: Math.round(monthEarned * 100) / 100,
      thisMonthEarnings: Math.round(monthEarned * 100) / 100,
      monthBookingsCount: monthCount,
      thisMonthBookingsCount: monthCount,
      upcomingEarnings: Math.round(upcomingEarned * 100) / 100,
      upcomingBookingsCount: upcomingCount,
      withdrawnAmount: Math.round(totalWithdrawn * 100) / 100,
      pendingAmount: Math.round(pendingWithdrawn * 100) / 100,
      isReadyToWithdraw: availableBalance >= 100,
      minWithdrawalAmount: 100,
      payoutAccountLinked: isPayoutLinked,
      isPayoutLinked: isPayoutLinked,
      payoutAccountMasked: maskedAccount,
    };

    const responsePayload = {
      ...summaryObj,
      summary: summaryObj,
      transactions: formattedTransactions,
      recentBookings: formattedTransactions,
    };

    return res.status(200).json({
      success: true,
      data: responsePayload,
      result: responsePayload,
      ...responsePayload,
    });
  } catch (error) {
    console.error("getFreelancerEarningsController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getFreelancerTransactionDetailController = async (req, res) => {
  try {
    const userId = req.userId || req.freelancer?._id || req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const txId = req.params.id;
    if (!txId) {
      return res.status(400).json({ success: false, message: "Transaction ID is required" });
    }

    const yaars = await db.query(
      "SELECT _id, firstName, lastName, wallet, withdrawMethod, upiId, accountName, bankName, accountNumber, ifscCode, adminComission FROM tbl_yaars WHERE _id = ?",
      [userId]
    );
    const yaar = yaars?.[0] || {};

    let maskedAccount = "InstaYaar Wallet";
    if (yaar.withdrawMethod === "upi" && yaar.upiId) {
      maskedAccount = `UPI: ${yaar.upiId}`;
    } else if (yaar.accountNumber) {
      const last4 = String(yaar.accountNumber).slice(-4);
      maskedAccount = `${yaar.bankName || "Bank"} •••• ${last4}`;
    }

    // Resolve system default commission percent
    let systemCommissionRate = 20;
    try {
      const systemRows = await db.query(
        "SELECT setting_value FROM tbl_system_settings WHERE setting_key = 'default_platform_commission_percent'"
      );
      if (systemRows?.[0]?.setting_value) {
        const rate = Number(systemRows[0].setting_value);
        if (Number.isFinite(rate) && rate > 0) systemCommissionRate = rate;
      }
    } catch (_) {}

    const yaarCommissionRate = Number(yaar.adminComission || 0);
    const effectiveCommissionRate = yaarCommissionRate > 0 ? yaarCommissionRate : systemCommissionRate;

    const txRows = await db.query(
      `SELECT t._id AS id, t.bookingId, t.amount AS grossAmount, t.commission AS platformFee,
              t.freelancerAmount,
              t.type, t.status, t.bookingStatus, t.created_at, t.updated_at, t.description,
              t.paymentGateway, t.method,
              u.firstName AS clientFirstName, u.lastName AS clientLastName, u.profile AS clientAvatar,
              u.isVerified AS isClientVerified, 25 AS clientAge
       FROM tbl_transactions t
       LEFT JOIN tbl_clients u ON u._id = t.userId
       WHERE (t._id = ? OR t.bookingId = ?) AND t.freelancerId = ?
       LIMIT 1`,
      [txId, txId, userId]
    );

    if (!txRows || txRows.length === 0) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    const tx = txRows[0];

    const parseMeta = (desc, createdAt) => {
      let activity = "Companion Meetup";
      let date = createdAt;
      let time = "6:00 PM";
      let address = "Indore, Madhya Pradesh";
      let metaServicePrice = null;
      let metaClientPlatformFee = null;
      let metaCommissionRate = null;
      if (desc && typeof desc === "string") {
        const trimmed = desc.trim();
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.activity) activity = parsed.activity;
            if (parsed.date) date = parsed.date;
            if (parsed.time) time = parsed.time;
            if (parsed.address) address = parsed.address;
            if (parsed.servicePrice !== undefined) metaServicePrice = Number(parsed.servicePrice);
            if (parsed.clientPlatformFee !== undefined) metaClientPlatformFee = Number(parsed.clientPlatformFee);
            if (parsed.commissionRate !== undefined) metaCommissionRate = Number(parsed.commissionRate);
          } catch (_) {}
        } else if (trimmed.length > 0 && trimmed !== "Booked via InstaYaar Mobile App") {
          activity = trimmed;
        }
      }
      return { activity, date, time, address, servicePrice: metaServicePrice, clientPlatformFee: metaClientPlatformFee, commissionRate: metaCommissionRate };
    };

    const meta = parseMeta(tx.description, tx.created_at);
    const clientFullName = [tx.clientFirstName, tx.clientLastName].filter(Boolean).join(" ").trim() || (tx.type === "debit" ? "Payout Withdrawal" : "Client");
    const activity = tx.type === "debit" ? "Payout Withdrawal" : (meta.activity || "Companion Meetup");
    const dateFormatted = meta.date
      ? `${meta.date}${meta.time ? ` • ${meta.time}` : ""}`
      : new Date(tx.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

    const totalPaid = Number(tx.grossAmount || 0);
    let servicePrice = totalPaid;
    let clientPlatformFee = 49.0;

    if (meta.servicePrice !== null && meta.servicePrice !== undefined && Number(meta.servicePrice) > 0) {
      servicePrice = Number(meta.servicePrice);
      clientPlatformFee = Number(meta.clientPlatformFee ?? Math.max(0, totalPaid - servicePrice));
    } else if (meta.clientPlatformFee !== null && meta.clientPlatformFee !== undefined) {
      clientPlatformFee = Number(meta.clientPlatformFee);
      servicePrice = Math.max(0, totalPaid - clientPlatformFee);
    } else if (totalPaid > 49) {
      clientPlatformFee = 49.0;
      servicePrice = Math.max(0, totalPaid - 49);
    } else {
      servicePrice = totalPaid;
      clientPlatformFee = 0;
    }

    const commission = Math.round(servicePrice * (effectiveCommissionRate / 100) * 100) / 100;
    const net = tx.type === "debit" ? -totalPaid : Math.max(0, Math.round((servicePrice - commission) * 100) / 100);

    const completedFormatted = tx.updated_at
      ? new Date(tx.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
      : dateFormatted;

    const paymentMethodText = tx.paymentGateway === "wallet"
      ? "InstaYaar Wallet"
      : (tx.method ? String(tx.method).toUpperCase() : "Online Payment (UPI)");

    const digitsOnly = String(tx.id).replace(/[^0-9]/g, "");
    const txCode = `TXN${(digitsOnly.length >= 6 ? digitsOnly : String(tx.id)).slice(-10).padStart(10, "0")}`;

    const bStatus = (tx.bookingStatus || "").toLowerCase();
    const tStatus = (tx.status || "").toLowerCase();
    let normalizedStatus = "pending";

    if (bStatus === "completed") {
      normalizedStatus = "completed";
    } else if (bStatus === "in_progress" || bStatus === "ongoing" || bStatus === "active" || bStatus === "started") {
      normalizedStatus = "in_progress";
    } else if (bStatus === "confirmed" || bStatus === "accepted") {
      normalizedStatus = "confirmed";
    } else if (bStatus === "cancelled" || bStatus === "canceled" || tStatus === "refunded" || tStatus === "cancelled") {
      normalizedStatus = "cancelled";
    } else if (bStatus === "pending") {
      normalizedStatus = "pending";
    } else if (tx.type === "debit") {
      normalizedStatus = (tStatus === "completed" || tStatus === "success" || tStatus === "paid") ? "completed" : tStatus;
    } else {
      normalizedStatus = bStatus || "pending";
    }

    const detail = {
      id: String(tx.id),
      _id: String(tx.id),
      transactionCode: txCode,
      bookingId: String(tx.bookingId || `BK-${String(tx.id).slice(0, 8).toUpperCase()}`),
      clientName: clientFullName,
      userName: clientFullName,
      clientAge: Number(tx.clientAge || 25),
      clientAvatarUrl: tx.clientAvatar || "",
      userAvatar: tx.clientAvatar || "",
      isClientVerified: Boolean(tx.isClientVerified),
      activity,
      serviceName: activity,
      bookingTitle: `${activity} with ${clientFullName}`,
      bookingDateTimeFormatted: dateFormatted,
      dateTimeFormatted: dateFormatted,
      locationArea: meta.address || "Indore, Madhya Pradesh",
      location: meta.address || "Indore, Madhya Pradesh",
      grossAmount: totalPaid,
      totalPaidByClient: totalPaid,
      amount: totalPaid,
      price: totalPaid,
      servicePrice: servicePrice,
      serviceCharge: servicePrice,
      clientPlatformFee: clientPlatformFee,
      platformFee: commission,
      commission: commission,
      platformCommission: commission,
      feePercentage: `${effectiveCommissionRate}%`,
      commissionRate: effectiveCommissionRate,
      netEarning: net,
      freelancerAmount: net,
      yaarEarning: net,
      status: normalizedStatus,
      bookingStatus: tx.bookingStatus || normalizedStatus,
      completedOnFormatted: completedFormatted,
      paymentMethod: paymentMethodText,
      payoutDateFormatted: completedFormatted,
      payoutToMasked: maskedAccount,
      created_at: tx.created_at,
    };

    return res.status(200).json({
      success: true,
      data: detail,
      result: detail,
      ...detail,
    });
  } catch (error) {
    console.error("getFreelancerTransactionDetailController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getFreelancerPayoutHistoryController = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const yaars = await db.query(
      "SELECT _id, firstName, lastName, wallet, withdrawMethod, upiId, accountName, bankName, accountNumber, ifscCode FROM tbl_yaars WHERE _id = ?",
      [userId]
    );

    if (!yaars || yaars.length === 0) {
      return res.status(404).json({ success: false, message: "Yaar not found" });
    }

    const yaar = yaars[0];
    const availableBalance = Number(yaar.wallet || 0);

    const isPayoutLinked = Boolean(
      (yaar.withdrawMethod === "upi" && yaar.upiId) ||
      (yaar.withdrawMethod === "bank" && yaar.accountNumber && yaar.ifscCode) ||
      yaar.upiId ||
      yaar.accountNumber
    );

    let maskedAccount = "Not configured";
    let payoutMethod = "UPI";
    if (yaar.withdrawMethod === "upi" && yaar.upiId) {
      maskedAccount = `UPI: ${yaar.upiId}`;
      payoutMethod = "UPI";
    } else if (yaar.accountNumber) {
      const last4 = String(yaar.accountNumber).slice(-4);
      maskedAccount = `${yaar.bankName || "Bank"} •••• ${last4}`;
      payoutMethod = "Bank Transfer";
    }

    // Payout stats from tbl_transactions
    const statsRows = await db.query(
      `SELECT 
        COALESCE(SUM(CASE WHEN type = 'debit' AND status IN ('completed', 'success', 'paid') THEN amount ELSE 0 END), 0) AS totalSettledPayouts,
        COALESCE(SUM(CASE WHEN type = 'debit' AND status IN ('pending', 'approved', 'processing') THEN amount ELSE 0 END), 0) AS pendingPayouts,
        COUNT(CASE WHEN type = 'debit' AND status IN ('completed', 'success', 'paid') THEN 1 END) AS completedPayoutCount,
        COUNT(CASE WHEN type = 'debit' AND status IN ('pending', 'approved', 'processing') THEN 1 END) AS pendingPayoutCount
       FROM tbl_transactions
       WHERE freelancerId = ? AND type = 'debit'`,
      [userId]
    );

    const stats = statsRows?.[0] || {};

    // Get all payout transactions safely using SELECT *
    const payoutRows = await db.query(
      `SELECT * FROM tbl_transactions
       WHERE freelancerId = ? AND type = 'debit'
       ORDER BY created_at DESC`,
      [userId]
    );

    const formattedPayouts = (payoutRows || []).map((row) => {
      const isUpi = (row.withdrawMethod || "upi").toLowerCase().includes("upi");
      let dest = "";
      if (isUpi) {
        dest = row.upiId || yaar.upiId || "UPI ID";
      } else {
        const acct = String(row.accountNumber || yaar.accountNumber || "");
        const last4 = acct.length > 4 ? acct.slice(-4) : acct;
        dest = `${row.bankName || yaar.bankName || "Bank"} •••• ${last4}`;
      }

      const rawAmount = Number(row.amount || 0);
      const rawCommission = 0;
      const rawNet = rawAmount;
      const txId = String(row._id || row.id || "");

      return {
        id: txId,
        transactionId: txId,
        referenceId: row.utrNumber || row.referenceId || `REF-${txId.slice(-8).toUpperCase()}`,
        utrNumber: row.utrNumber || null,
        amount: rawAmount,
        commission: 0,
        netPayout: rawAmount,
        status: row.status || "pending",
        method: isUpi ? "UPI" : "Bank Transfer",
        destination: dest,
        upiId: row.upiId || yaar.upiId || "",
        bankName: row.bankName || yaar.bankName || "",
        accountNumberMasked: dest,
        accountName: row.accountName || yaar.accountName || "",
        ifscCode: row.ifscCode || yaar.ifscCode || "",
        createdAt: row.created_at,
        created_at: row.created_at,
        updatedAt: row.updated_at || row.created_at,
        updated_at: row.updated_at || row.created_at,
        notes: row.description || row.notes || "",
        rejectReason: row.rejectReason || row.adminNotes || null,
      };
    });

    const responsePayload = {
      totalSettledPayouts: Number(stats.totalSettledPayouts || 0),
      pendingPayouts: Number(stats.pendingPayouts || 0),
      completedPayoutCount: Number(stats.completedPayoutCount || 0),
      pendingPayoutCount: Number(stats.pendingPayoutCount || 0),
      availableBalance: availableBalance,
      wallet: availableBalance,
      isPayoutAccountLinked: isPayoutLinked,
      payoutAccountMasked: maskedAccount,
      payoutMethod: payoutMethod,
      payouts: formattedPayouts,
    };

    return res.status(200).json({
      success: true,
      ...responsePayload,
      data: responsePayload,
    });
  } catch (error) {
    console.error("getFreelancerPayoutHistoryController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};


