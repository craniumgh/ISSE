import crypto from "crypto";
import jwt from "jsonwebtoken";
import db from "../../config/db.js";
import auditLogger from "../../utils/auditLogger.js";
import { queueUserRegistrationSync, queueUserRegistrationUpdateSync } from "../../queues/marketingSyncQueue.js";
import { getClientRatingSummary } from "./reviewController.js";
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
import { googlePseudoPhone, splitGoogleName, verifyGoogleIdToken } from "../../utils/googleAuth.js";
import { AdminNotificationService } from "../../utils/notificationService.js";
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
import { getClientOnboardingState } from "../../services/onboardingService.js";
import { normalizeDobToYmd } from "../../utils/dateOnly.js";


const JWT_SECRET = process.env.JWT_SECRET_USER;
if (!JWT_SECRET) throw new Error("FATAL: JWT_SECRET_USER is not set in environment variables.");

let refundAccountSchemaPromise = null;
let clientDeletedStatusPromise = null;

const ensureClientRefundAccountColumns = async () => {
  if (refundAccountSchemaPromise) return refundAccountSchemaPromise;

  refundAccountSchemaPromise = (async () => {
    const columns = await db.query("SHOW COLUMNS FROM tbl_clients");
    const existingColumns = new Set((columns || []).map((column) => column.Field));

    const addColumn = async (columnName, definition) => {
      if (existingColumns.has(columnName)) return;
      await db.query(`ALTER TABLE tbl_clients ADD COLUMN ${definition}`);
      existingColumns.add(columnName);
    };

    await addColumn("withdrawMethod", "withdrawMethod ENUM('upi', 'bank') DEFAULT 'upi' AFTER profile");
    await addColumn("upiId", "upiId VARCHAR(100) DEFAULT '' AFTER withdrawMethod");
    await addColumn("accountName", "accountName VARCHAR(100) DEFAULT '' AFTER upiId");
    await addColumn("bankName", "bankName VARCHAR(100) DEFAULT '' AFTER accountName");
    await addColumn("accountNumber", "accountNumber VARCHAR(100) DEFAULT '' AFTER bankName");
    await addColumn("ifscCode", "ifscCode VARCHAR(50) DEFAULT '' AFTER accountNumber");
  })().catch((error) => {
    refundAccountSchemaPromise = null;
    throw error;
  });

  return refundAccountSchemaPromise;
};

let clientProfileColumnsPromise = null;
const ensureClientProfileColumns = async () => {
  if (clientProfileColumnsPromise) return clientProfileColumnsPromise;

  clientProfileColumnsPromise = (async () => {
    const columns = await db.query("SHOW COLUMNS FROM tbl_clients");
    const existingColumns = new Set((columns || []).map((column) => column.Field));

    const addColumn = async (columnName, definition) => {
      if (existingColumns.has(columnName)) return;
      await db.query(`ALTER TABLE tbl_clients ADD COLUMN ${definition}`);
      existingColumns.add(columnName);
    };

    await addColumn("bio", "bio TEXT NULL");
    await addColumn("interests", "interests JSON NULL");
    await addColumn("lookingFor", "lookingFor JSON NULL");
    await addColumn("personalities", "personalities JSON NULL");
    await addColumn("isNotificationsEnabled", "isNotificationsEnabled BOOLEAN DEFAULT FALSE");
  })().catch((error) => {
    clientProfileColumnsPromise = null;
    throw error;
  });

  return clientProfileColumnsPromise;
};

const ensureClientDeletedStatus = async () => {
  if (clientDeletedStatusPromise) return clientDeletedStatusPromise;

  clientDeletedStatusPromise = (async () => {
    const columns = await db.query("SHOW COLUMNS FROM tbl_clients LIKE 'status'");
    const statusType = String(columns?.[0]?.Type || "");
    if (
      statusType.toLowerCase().startsWith("enum(") &&
      (!statusType.includes("'deleted'") || !statusType.includes("'rejected'"))
    ) {
      await db.query(
        "ALTER TABLE tbl_clients MODIFY status ENUM('active', 'inActive', 'pending', 'hold', 'rejected', 'suspended', 'blocked', 'deleted') DEFAULT 'active'"
      );
    }
  })().catch((error) => {
    clientDeletedStatusPromise = null;
    throw error;
  });

  return clientDeletedStatusPromise;
};

// Helper to generate a 24-character hex ID (same size as MongoDB ObjectId)
const generateId = () => crypto.randomBytes(12).toString("hex");

const isEnabled = (value) =>
  value === true || value === 1 || value === "1" || String(value).toLowerCase() === "true";

const hasClientReviewProfile = (client = {}) =>
  Boolean(
    String(client.firstName || "").trim() &&
    String(client.email || "").trim() &&
    String(client.city || "").trim() &&
    String(client.state || "").trim() &&
    String(client.profile || client.profileImage || "").trim()
  );

const isClientReadyForAdminReview = (client = {}) =>
  Boolean(
    isEnabled(client.isAgreementAccepted) &&
    (isEnabled(client.isAadharVerified) || isEnabled(client.isVerified)) &&
    isEnabled(client.isSelfieVerified) &&
    hasClientReviewProfile(client)
  );

const getClientIdentityName = (client = {}) =>
  [client.firstName, client.lastName].map((part) => String(part || "").trim()).filter(Boolean).join(" ") ||
  String(client.email || client.phoneNumber || "Client").trim();

const isClientActive = (client = {}) =>
  String(client.status || "").trim().toLowerCase() === "active";

const notifyClientAdminReviewSubmission = async ({ client, clientId, reason = "profile" }) => {
  const wasRejected = String(client?.status || "").trim().toLowerCase() === "rejected";
  await AdminNotificationService.sendToAdmins("client_review", {
    title: wasRejected ? "Client Profile Resubmitted" : "Client Profile Review",
    body: wasRejected
      ? `${getClientIdentityName(client)} has corrected and resubmitted their client profile for admin approval.`
      : `${getClientIdentityName(client)} has submitted their client profile for admin approval.`,
    data: {
      clientId,
      userId: clientId,
      reviewType: reason,
      previousStatus: client?.status || null,
      resubmitted: wasRejected,
    },
  });
};

const normalizeCoordinate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const coordinate = Number(value);
  return Number.isFinite(coordinate) ? coordinate : null;
};

export const userLoginController = async (req, res) => {
  try {
    console.log("[DEBUG Login] NODE_ENV:", process.env.NODE_ENV, "req.hostname:", req.hostname);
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

export const googleLoginController = async (req, res) => {
  try {
    await ensureActorLanguageColumns();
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
    let latest = false;

    let users = await db.query(
      "SELECT * FROM tbl_clients WHERE email = ? AND status IN ('active', 'suspended', 'blocked', 'pending', 'inActive', 'hold', 'rejected') ORDER BY updated_at DESC LIMIT 1",
      [profile.email]
    );

    let user = users?.[0];
    if (!user) {
      latest = true;
      const _id = generateId();
      let nextNumber = 1;
      await db.query("START TRANSACTION");
      try {
        const lastUser = await db.query(
          "SELECT userId FROM tbl_clients WHERE userId LIKE 'C%' ORDER BY CAST(SUBSTRING(userId, 2) AS UNSIGNED) DESC LIMIT 1 FOR UPDATE"
        );
        if (lastUser?.[0]?.userId) {
          const num = parseInt(String(lastUser[0].userId).replace("C", ""), 10);
          if (!Number.isNaN(num)) nextNumber = num + 1;
        }
        const userId = `C${nextNumber.toString().padStart(4, "0")}`;
        await db.query(
          `INSERT INTO tbl_clients
           (_id, userId, firstName, lastName, phoneNumber, email, status, fcm, language, lat, lon, isEmailVerified, isAgreementAccepted, profile)
           VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, TRUE, FALSE, ?)`,
          [
            _id,
            userId,
            firstName,
            lastName,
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
      users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [_id]);
      user = users[0];
      if (user) {
        queueUserRegistrationSync({
          userId: user.userId,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phoneNumber,
          email: user.email,
          city: user.city,
          state: user.state,
          source: "Google",
          timestamp: user.created_at || new Date(),
        });
      }
    } else {
      const updateFields = ["isEmailVerified = TRUE"];
      const updateParams = [];
      if (!user.firstName && firstName) {
        updateFields.push("firstName = ?");
        updateParams.push(firstName);
      }
      if (!user.lastName && lastName) {
        updateFields.push("lastName = ?");
        updateParams.push(lastName);
      }
      if (!user.email) {
        updateFields.push("email = ?");
        updateParams.push(profile.email);
      }
      if (!user.profile && profile.picture) {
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
      if (updateFields.length > 0) {
        updateParams.push(user._id);
        await db.query(`UPDATE tbl_clients SET ${updateFields.join(", ")} WHERE _id = ?`, updateParams);
      }
      users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [user._id]);
      user = users[0];
    }

    const token = jwt.sign({ id: user._id, type: "employer" }, JWT_SECRET, {
      expiresIn: "365d",
    });

    // Audit log for client Google authentication
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: user._id,
        actor_name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
        actor_role: "client",
      },
      category: "auth",
      actionType: latest ? "CLIENT_GOOGLE_REGISTERED" : "CLIENT_GOOGLE_LOGIN",
      targetEntity: "client",
      targetId: String(user._id),
      targetName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
      description: latest
        ? `Client registered new account via Google OAuth (${user.email}).`
        : `Client logged in via Google OAuth (${user.email}).`,
      req,
      status: "success",
      metadata: { provider: "google", email: user.email, userId: user.userId },
    });

    return res.status(200).json({
      token,
      latest: latest || !user.firstName,
      status: user.status,
      isAgreementAccepted: !!user.isAgreementAccepted,
      provider: "google",
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const verifyOtpController = async (req, res) => {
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
    await ensureClientDeletedStatus();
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

    const users = await db.query(
      "SELECT * FROM tbl_clients WHERE phoneNumber = ? AND status IN ('active', 'suspended', 'blocked', 'pending', 'hold', 'rejected')",
      [normalizedPhoneNumber]
    );

    let user;
    if (!users || users.length === 0) {
      const deletedUsers = await db.query(
        "SELECT * FROM tbl_clients WHERE phoneNumber = ? AND status IN ('deleted', 'inactive', 'inActive') ORDER BY updated_at DESC LIMIT 1",
        [normalizedPhoneNumber]
      );

      if (deletedUsers?.length && normalizedAccountAction !== "fresh_start") {
        if (normalizedAccountAction !== "recover") {
          return res.status(409).json({
            code: "ACCOUNT_RECOVERY_REQUIRED",
            message: "A deleted client account exists for this mobile number.",
            role: "user",
            accountStatus: "deleted",
            phoneNumber: normalizedPhoneNumber,
            recovery: {
              canRecover: true,
              canFreshStart: true,
            },
          });
        }

        user = deletedUsers[0];
        const updateFields = ["status = 'active'"];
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
        updateParams.push(user._id);
        await db.query(`UPDATE tbl_clients SET ${updateFields.join(", ")} WHERE _id = ?`, updateParams);
        deleteCachedOtp(normalizedPhoneNumber);
        clearOtpChallenge(normalizedPhoneNumber);

        // Audit log for client account recovery
        auditLogger.log({
          actor: {
            actor_type: "client",
            actor_id: user._id,
            actor_name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.phoneNumber,
            actor_role: "client",
          },
          category: "auth",
          actionType: "CLIENT_ACCOUNT_RECOVERED",
          targetEntity: "client",
          targetId: String(user._id),
          targetName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.phoneNumber,
          description: `Client recovered previously deleted account via OTP verification (${normalizedPhoneNumber}).`,
          req,
          status: "success",
          metadata: { phoneNumber: normalizedPhoneNumber, userId: user.userId },
        });

        return res.status(200).json({
          token,
          latest: !user.firstName,
          recovered: true,
          status: user.status,
          isAgreementAccepted: !!user.isAgreementAccepted,
        });
      }

      if (deletedUsers?.length && normalizedAccountAction === "fresh_start") {
        await db.query(
          "UPDATE tbl_clients SET phoneNumber = CONCAT('D', RIGHT(_id, 14)), status = 'deleted', fcm = '' WHERE phoneNumber = ? AND status IN ('deleted', 'inactive', 'inActive')",
          [normalizedPhoneNumber]
        );
      }

      latest = true;
      const _id = generateId();

      // Thread-safe atomic CXXXX userId generation using DB-level lock
      let nextNumber = 1;
      await db.query("START TRANSACTION");
      try {
        const lastUser = await db.query(
          "SELECT userId FROM tbl_clients WHERE userId LIKE 'C%' ORDER BY CAST(SUBSTRING(userId, 2) AS UNSIGNED) DESC LIMIT 1 FOR UPDATE"
        );
        if (lastUser && lastUser.length > 0 && lastUser[0].userId) {
          const num = parseInt(lastUser[0].userId.replace("C", ""), 10);
          if (!isNaN(num)) nextNumber = num + 1;
        }
        const userId = `C${nextNumber.toString().padStart(4, "0")}`;

        // Insert new user
        await db.query(
          `INSERT INTO tbl_clients 
          (_id, userId, phoneNumber, status, fcm, language, lat, lon, isEmailVerified, isAgreementAccepted) 
          VALUES (?, ?, ?, 'active', ?, ?, ?, ?, FALSE, FALSE)`,
          [_id, userId, normalizedPhoneNumber, fcm || "", language, normalizedLat, normalizedLon]
        );
        await db.query("COMMIT");
      } catch (txErr) {
        await db.query("ROLLBACK");
        throw txErr;
      }

      // Fetch created user
      const createdUsers = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [_id]);
      user = createdUsers[0];
      if (user) {
        queueUserRegistrationSync({
          userId: user.userId,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phoneNumber,
          email: user.email,
          city: user.city,
          state: user.state,
          source: "App",
          timestamp: user.created_at || new Date(),
        });
      }

      const token = jwt.sign({ id: user._id, type: "employer" }, JWT_SECRET, {
        expiresIn: "365d",
      });
      deleteCachedOtp(normalizedPhoneNumber);
      clearOtpChallenge(normalizedPhoneNumber);

      // Audit log for new client registration
      auditLogger.log({
        actor: {
          actor_type: "client",
          actor_id: user._id,
          actor_name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.phoneNumber,
          actor_role: "client",
        },
        category: "auth",
        actionType: "CLIENT_REGISTERED",
        targetEntity: "client",
        targetId: String(user._id),
        targetName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.phoneNumber,
        description: `New client account registered via Mobile OTP (${normalizedPhoneNumber}).`,
        req,
        status: "success",
        metadata: { phoneNumber: normalizedPhoneNumber, userId: user.userId },
      });

      return res.status(200).json({
        token,
        latest,
        isAgreementAccepted: !!user.isAgreementAccepted,
      });
    }

    user = users[0];

    // Update FCM & coordinates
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
      updateParams.push(user._id);
      await db.query(
        `UPDATE tbl_clients SET ${updateFields.join(", ")} WHERE _id = ?`,
        updateParams
      );
    }

    const token = jwt.sign({ id: user._id, type: "employer" }, JWT_SECRET, {
      expiresIn: "365d",
    });
    deleteCachedOtp(normalizedPhoneNumber);
    clearOtpChallenge(normalizedPhoneNumber);

    // Audit log for existing client login
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: user._id,
        actor_name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.phoneNumber,
        actor_role: "client",
      },
      category: "auth",
      actionType: "CLIENT_LOGIN",
      targetEntity: "client",
      targetId: String(user._id),
      targetName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.phoneNumber,
      description: `Client logged in via Mobile OTP (${normalizedPhoneNumber}).`,
      req,
      status: "success",
      metadata: { phoneNumber: normalizedPhoneNumber, userId: user.userId },
    });

    return res.status(200).json({
      token,
      latest,
      status: user.status,
      isAgreementAccepted: !!user.isAgreementAccepted,
    });
  } catch (error) {
    if (error.message.startsWith("Already logged in")) {
      return res.status(403).json({ message: error.message });
    }
    return res.status(500).json({ message: error.message });
  }
};

export const userProfileUpdateController = async (req, res) => {
  const userId = req.userId;
  const data = req.body;

  try {
    await ensureActorLanguageColumns();
    await ensureClientProfileColumns();
    const users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = users[0];
    const updateFields = [];
    const updateParams = [];
    const incomingEmail = data.email !== undefined ? String(data.email || "").trim().toLowerCase() : null;
    const existingEmail = String(user.email || "").trim().toLowerCase();
    const shouldSubmitForReview = data.submitForReview === true || data.submitForReview === "true";
    let submittedForAdminReview = false;

    const allowedFields = ["email", "bio", "gstNo", "city", "state", "lat", "lon", "language"];
    allowedFields.forEach((field) => {
      if (data[field] !== undefined) {
        updateFields.push(`${field} = ?`);
        updateParams.push(data[field]);
      }
    });

    if (data.firstName !== undefined || data.name !== undefined || data.fullName !== undefined || data.lastName !== undefined) {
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

    const parseList = (val) => {
      if (!val) return [];
      if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
      if (typeof val === "string" && val.trim().length > 0) {
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
        } catch (_) {}
        return val.split(",").map((s) => s.trim()).filter(Boolean);
      }
      return [];
    };

    const rawInterests = data.interests !== undefined ? data.interests : data.activities;
    if (rawInterests !== undefined) {
      const list = parseList(rawInterests);
      updateFields.push("interests = ?");
      updateParams.push(JSON.stringify(list));
    }

    const rawLookingFor = data.lookingFor !== undefined ? data.lookingFor : (data.looking_for !== undefined ? data.looking_for : data.company_preferences);
    if (rawLookingFor !== undefined) {
      const list = parseList(rawLookingFor);
      updateFields.push("lookingFor = ?");
      updateParams.push(JSON.stringify(list));
    }

    const rawPersonalities = data.personalities !== undefined ? data.personalities : (data.personality !== undefined ? data.personality : data.traits);
    if (rawPersonalities !== undefined) {
      const list = parseList(rawPersonalities);
      updateFields.push("personalities = ?");
      updateParams.push(JSON.stringify(list));
    }

    if (data.isNotificationsEnabled !== undefined) {
      const isTrue = data.isNotificationsEnabled === true || data.isNotificationsEnabled === 1 || data.isNotificationsEnabled === "1" || String(data.isNotificationsEnabled).toLowerCase() === "true";
      updateFields.push("isNotificationsEnabled = ?");
      updateParams.push(isTrue);
    }

    if (data.fcm !== undefined) {
      updateFields.push("fcm = ?");
      updateParams.push(data.fcm ? String(data.fcm) : null);
    }

    if (incomingEmail !== null && incomingEmail !== existingEmail) {
      updateFields.push("isEmailVerified = ?");
      updateParams.push(false);
    }

    const nextClient = {
      ...user,
      ...Object.fromEntries(allowedFields.filter((field) => data[field] !== undefined).map((field) => [field, data[field]])),
      isEmailVerified: incomingEmail !== null && incomingEmail !== existingEmail ? false : user.isEmailVerified,
    };
    const shouldMoveToAdminReview =
      shouldSubmitForReview &&
      !isClientActive(user) &&
      isClientReadyForAdminReview(nextClient);

    if (shouldMoveToAdminReview) {
      updateFields.push("status = ?");
      updateParams.push("pending");
      submittedForAdminReview = true;
    }

    if (updateFields.length > 0) {
      updateFields.push("updated_at = NOW()");
      updateParams.push(userId);
      await db.query(`UPDATE tbl_clients SET ${updateFields.join(", ")} WHERE _id = ?`, updateParams);
    }

    // Refresh onboarding state in background
    getClientOnboardingState(userId).catch((err) => {
      console.warn("Client onboarding state refresh non-fatal error:", err?.message || err);
    });

    const updatedUsers = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (updatedUsers?.[0]) {
      const updatedUser = updatedUsers[0];
      queueUserRegistrationUpdateSync({
        userId: updatedUser.userId,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        phone: updatedUser.phoneNumber,
        email: updatedUser.email,
        city: updatedUser.city,
        state: updatedUser.state,
      });
    }

    if (submittedForAdminReview && updatedUsers?.[0]) {
      await notifyClientAdminReviewSubmission({
        client: user,
        clientId: userId,
        reason: "profile",
      });
    }

    // Audit log for profile update
    const savedClient = updatedUsers?.[0] || user;
    const clientFullName = `${savedClient.firstName || ""} ${savedClient.lastName || ""}`.trim() || savedClient.phoneNumber || "Client";
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: userId,
        actor_name: clientFullName,
        actor_role: "client",
      },
      category: "profile_update",
      actionType: "CLIENT_PROFILE_UPDATED",
      targetEntity: "client",
      targetId: String(userId),
      targetName: clientFullName,
      description: `Client updated profile details (Personal info, Lifestyle, Preferences, Location).`,
      req,
      status: "success",
      metadata: {
        firstName: savedClient.firstName,
        lastName: savedClient.lastName,
        city: savedClient.city,
        state: savedClient.state,
      },
    });

    return res.status(200).json({ result: updatedUsers[0] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateUserRefundAccountController = async (req, res) => {
  const userId = req.userId;
  const data = req.body || {};

  const withdrawMethod = String(data.withdrawMethod || "upi").trim().toLowerCase();
  const upiId = String(data.upiId || "").trim();
  const accountName = String(data.accountName || "").trim();
  const bankName = String(data.bankName || "").trim();
  const accountNumber = String(data.accountNumber || "").trim();
  const ifscCode = String(data.ifscCode || "").trim().toUpperCase();

  if (!["upi", "bank"].includes(withdrawMethod)) {
    return res.status(400).json({ message: "Refund method must be UPI or bank." });
  }

  if (withdrawMethod === "upi" && !/^[\w.-]+@[\w.-]+$/.test(upiId)) {
    return res.status(400).json({ message: "Please enter a valid UPI ID." });
  }

  if (
    withdrawMethod === "bank" &&
    (!accountName ||
      !bankName ||
      !accountNumber ||
      !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode))
  ) {
    return res.status(400).json({
      message: "Valid account holder name, bank name, account number, and IFSC are required.",
    });
  }

  try {
    await ensureClientRefundAccountColumns();
    const users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const currentUser = users[0];
    const nextUpiId = upiId || currentUser.upiId || "";
    const nextAccountName = accountName || currentUser.accountName || "";
    const nextBankName = bankName || currentUser.bankName || "";
    const nextAccountNumber = accountNumber || currentUser.accountNumber || "";
    const nextIfscCode = ifscCode || currentUser.ifscCode || "";

    await db.query(
      `UPDATE tbl_clients
       SET withdrawMethod = ?,
           upiId = ?,
           accountName = ?,
           bankName = ?,
           accountNumber = ?,
           ifscCode = ?
       WHERE _id = ?`,
      [
        withdrawMethod,
        nextUpiId,
        nextAccountName,
        nextBankName,
        nextAccountNumber,
        nextIfscCode,
        userId,
      ]
    );

    const updatedUsers = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    const updatedClient = updatedUsers?.[0] || currentUser;

    // Audit log for payout/refund account update
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: userId,
        actor_name: `${updatedClient.firstName || ""} ${updatedClient.lastName || ""}`.trim() || updatedClient.phoneNumber || "Client",
        actor_role: "client",
      },
      category: "payment",
      actionType: "CLIENT_REFUND_ACCOUNT_UPDATED",
      targetEntity: "client",
      targetId: String(userId),
      targetName: `${updatedClient.firstName || ""} ${updatedClient.lastName || ""}`.trim() || updatedClient.phoneNumber || "Client",
      description: `Client updated refund/payout details (${withdrawMethod === "upi" ? "UPI ID: " + nextUpiId : "Bank: " + nextBankName}).`,
      req,
      status: "success",
      metadata: { withdrawMethod, bankName: nextBankName, upiId: nextUpiId },
    });

    return res.status(200).json({ result: updatedUsers[0] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getMyProfileController = async (req, res) => {
  const userId = req.userId;
  try {
    await ensureClientProfileColumns();
    const users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const clientReviews = await db.query(
      `SELECT cr._id, cr.bookingId AS sourceId, cr.sourceType AS type,
              cr.rating, '' AS review, cr.created_at,
              f._id AS expertId, f.firstName AS expertFirstName, f.lastName AS expertLastName,
              f.displayName AS expertDisplayName, f.profile AS expertProfile,
              COALESCE(f.title, 'Direct Review') AS contextTitle
       FROM tbl_client_reviews cr
       LEFT JOIN tbl_yaars f ON f._id = cr.freelancerId
       WHERE cr.clientId = ?`,
      [userId]
    );

    const reviews = (clientReviews || [])
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map((review) => {
        const expert = {
          _id: review.expertId,
          firstName: review.expertFirstName,
          lastName: review.expertLastName,
          displayName: review.expertDisplayName,
          profile: review.expertProfile,
        };

        return {
          _id: review._id,
          sourceId: review.sourceId,
          type: review.type || "direct",
          rating: Number(review.rating || 0),
          review: review.review || "",
          contextTitle: review.contextTitle || "",
          userId: expert,
          expert,
          createdAt: review.created_at,
          created_at: review.created_at,
        };
      });

    const clientRatingSummary = await getClientRatingSummary(userId);

    const bookingStats = await db.query(
      `SELECT COUNT(*) AS totalBookings,
              SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedBookings,
              SUM(CASE WHEN status IN ('pending', 'confirmed', 'ongoing', 'booked') THEN 1 ELSE 0 END) AS activeBookings
       FROM tbl_transactions 
       WHERE userId = ?`,
      [userId]
    );

    const totalBookings = Number(bookingStats?.[0]?.totalBookings || 0);
    const completedBookings = Number(bookingStats?.[0]?.completedBookings || 0);
    const activeBookings = Number(bookingStats?.[0]?.activeBookings || 0);

    const clientUser = users[0] ? { ...users[0] } : {};
    if (clientUser.dob) {
      clientUser.dob = normalizeDobToYmd(clientUser.dob);
    }

    let firstName = String(clientUser.firstName || "").trim();
    let lastName = String(clientUser.lastName || "").trim();
    if (firstName && lastName && (firstName.toLowerCase().endsWith(lastName.toLowerCase()) || firstName.toLowerCase() === lastName.toLowerCase())) {
      firstName = firstName.slice(0, firstName.length - lastName.length).trim() || firstName;
      clientUser.firstName = firstName;
      // Auto-correct in background so database stays consistent
      db.query("UPDATE tbl_clients SET firstName = ? WHERE _id = ?", [firstName, userId]).catch(() => {});
    }
    const fullName = [firstName, lastName].filter(Boolean).join(" ");

    return res.status(200).json({
      result: {
        ...clientUser,
        name: fullName || clientUser.name || clientUser.displayName || "",
        fullName: fullName || clientUser.name || clientUser.displayName || "",
        full_name: fullName || clientUser.name || clientUser.displayName || "",
        reviews,
        totalReview: clientRatingSummary.totalReview || reviews.length,
        averageRating: clientRatingSummary.averageRating || 0,
        rating: clientRatingSummary.averageRating || 0,
        clientRating: clientRatingSummary.averageRating || 0,
        clientTotalReview: clientRatingSummary.totalReview || 0,
        bookings_count: totalBookings,
        completed_bookings: completedBookings,
        active_bookings: activeBookings,
        totalBookings,
      },
    });
  } catch (error) {
    console.error("Error in getMyProfileController:", error);
    return res.status(500).json({ message: error.message });
  }
};

export const getClientPublicProfileController = async (req, res) => {
  try {
    const { id } = req.params;
    const users = await db.query(
      `SELECT _id, userId, firstName, lastName, profile, profileImage, city, state, status
       FROM tbl_clients
       WHERE _id = ?
       LIMIT 1`,
      [id]
    );
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "Client not found" });
    }

    const ratingSummary = await getClientRatingSummary(id);
    return res.status(200).json({
      result: {
        ...users[0],
        yaarAverageRating: ratingSummary.averageRating,
        yaarTotalReview: ratingSummary.totalReview,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateUserLanguageController = async (req, res) => {
  try {
    const language = await updateActorLanguage({
      userId: req.userId,
      userType: "Employer",
      language: req.body?.language || req.headers?.language || req.headers?.["accept-language"],
    });

    req.user = { ...(req.user || {}), language };
    return res.status(200).json({ message: "language_updated_success", result: { language } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateProfileImageController = async (req, res) => {
  const userId = req.userId;
  const file = req.file;
  if (!file) {
    return res.status(400).json({ message: "No file uploaded" });
  }

  try {
    const users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = users[0];
    if (user.profileFileId) {
      try {
        await deletefromBunny(user.profileFileId, "user");
      } catch (err) {
        console.warn("Error deleting old profile image:", err);
      }
    }

    const { url, fileName } = await uploadToBunny(file.path, file.originalname, "user");

    const shouldSubmitForReview = req.query.submitForReview === "true" || req.body?.submitForReview === "true";
    const nextClient = { ...user, profile: url };
    const setClauses = ["profile = ?", "profileFileId = ?"];
    const values = [url, fileName];
    let submittedForAdminReview = false;

    if (shouldSubmitForReview && !isClientActive(user) && isClientReadyForAdminReview(nextClient)) {
      setClauses.push("status = ?");
      values.push("pending");
      submittedForAdminReview = true;
    }

    setClauses.push("updated_at = NOW()");
    values.push(userId);

    await db.query(`UPDATE tbl_clients SET ${setClauses.join(", ")} WHERE _id = ?`, values);

    const updatedUsers = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (submittedForAdminReview && updatedUsers?.[0]) {
      await notifyClientAdminReviewSubmission({
        client: user,
        clientId: userId,
        reason: "profile_photo",
      });
    }
    const updatedUser = updatedUsers?.[0] || {};

    // Audit log for profile avatar update
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: userId,
        actor_name: `${updatedUser.firstName || ""} ${updatedUser.lastName || ""}`.trim() || updatedUser.phoneNumber || "Client",
        actor_role: "client",
      },
      category: "profile_update",
      actionType: "CLIENT_AVATAR_UPDATED",
      targetEntity: "client",
      targetId: String(userId),
      targetName: `${updatedUser.firstName || ""} ${updatedUser.lastName || ""}`.trim() || updatedUser.phoneNumber || "Client",
      description: "Client uploaded/updated profile avatar picture.",
      req,
      status: "success",
      metadata: { imageUrl: url },
    });

    return res.status(200).json({
      result: updatedUser,
      data: updatedUser,
      profile: url,
      profileImage: url,
      ...updatedUser,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const sendEmailOtpController = async (req, res) => {
  try {
    const userId = req.userId;
    const { email } = req.body;

    const users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = users[0];
    const incomingEmail = String(email || "").trim().toLowerCase();
    const existingEmail = String(user.email || "").trim().toLowerCase();

    if (!incomingEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(incomingEmail)) {
      return res.status(400).json({ message: "Valid email is required" });
    }

    if (incomingEmail !== existingEmail) {
      await db.query("UPDATE tbl_clients SET email = ?, isEmailVerified = FALSE WHERE _id = ?", [incomingEmail, userId]);
      user.email = incomingEmail;
      user.isEmailVerified = false;
    }

    if (user.isEmailVerified) {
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

    const language = req.user?.language || req.query?.lang || req.query?.language || req.body?.language || req.headers?.language || req.headers?.["accept-language"] || "en";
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
    const { otp, email } = req.body;

    const users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const incomingEmail = String(email || "").trim().toLowerCase();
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

    await db.query(
      "UPDATE tbl_clients SET isEmailVerified = TRUE, email = ? WHERE _id = ?",
      [incomingEmail, userId]
    );

    deleteEmailCachedOtp(incomingEmail);
    clearOtpChallenge(`email:${incomingEmail}`);

    // Audit log for email verification
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: userId,
        actor_role: "client",
      },
      category: "auth",
      actionType: "CLIENT_EMAIL_VERIFIED",
      targetEntity: "client",
      targetId: String(userId),
      description: `Client successfully verified email address (${incomingEmail}).`,
      req,
      status: "success",
      metadata: { email: incomingEmail },
    });

    return res.status(200).json({ message: "Email verified successfully" });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const userAcceptAgreementController = async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ message: "Signature image is required" });
    }
    const userId = req.userId;

    const users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = users[0];
    if (user.agreementImageFileId) {
      try {
        await deletefromBunny(user.agreementImageFileId, "user/signature");
      } catch (err) {
        console.warn("Error deleting old signature:", err);
      }
    }

    const { url, fileName } = await uploadToBunny(file.path, file.originalname, "user/signature");

    await db.query(
      `UPDATE tbl_clients SET 
        isAgreementAccepted = TRUE, 
        agreementAcceptedAt = ?, 
        agreementImageUrl = ?, 
        agreementImageFileId = ? 
      WHERE _id = ?`,
      [new Date(), url, fileName, userId]
    );

    const updatedUsers = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    const updatedClient = updatedUsers?.[0] || user;

    // Audit log for platform agreement accepted
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: userId,
        actor_name: `${updatedClient.firstName || ""} ${updatedClient.lastName || ""}`.trim() || updatedClient.phoneNumber || "Client",
        actor_role: "client",
      },
      category: "user_management",
      actionType: "CLIENT_AGREEMENT_ACCEPTED",
      targetEntity: "client",
      targetId: String(userId),
      targetName: `${updatedClient.firstName || ""} ${updatedClient.lastName || ""}`.trim() || updatedClient.phoneNumber || "Client",
      description: "Client accepted terms of service and user agreement with digital signature.",
      req,
      status: "success",
    });

    return res.status(200).json(updatedUsers[0]);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateUserFcmController = async (req, res) => {
  const userId = req.userId;
  const { fcm } = req.body;
  if (!fcm) {
    return res.status(400).json({ message: "FCM token is required" });
  }

  try {
    const users = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    await db.query("UPDATE tbl_clients SET fcm = ? WHERE _id = ?", [fcm, userId]);
    const updatedUsers = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    return res.status(200).json(updatedUsers[0]);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const deleteUserProfileController = async (req, res) => {
  const userId = req.userId;
  const requestedUserId = req.params.id;

  if (requestedUserId && requestedUserId !== userId) {
    return res.status(403).json({ message: "You can only delete your own account" });
  }

  try {
    await ensureClientDeletedStatus();
    const users = await db.query(
      "SELECT _id, status FROM tbl_clients WHERE _id = ?",
      [userId]
    );

    if (!users || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    if (["deleted", "inactive"].includes(String(users[0].status || ""))) {
      return res.status(200).json({ message: "Account already deleted" });
    }

    await db.query(
      "UPDATE tbl_clients SET status = 'deleted', fcm = '' WHERE _id = ?",
      [userId]
    );

    // Audit log for account deletion
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: userId,
        actor_role: "client",
      },
      category: "user_management",
      actionType: "CLIENT_ACCOUNT_DELETED",
      targetEntity: "client",
      targetId: String(userId),
      description: "Client voluntarily deleted account.",
      req,
      status: "success",
    });

    console.info(JSON.stringify({
      event: "account_soft_deleted",
      actorType: "employer",
      actorId: userId,
      status: "success",
    }));

    return res.status(200).json({ message: "Account deleted successfully" });
  } catch (error) {
    console.error(JSON.stringify({
      event: "account_soft_delete_failed",
      actorType: "employer",
      actorId: userId,
      status: "failure",
      errorMessage: error.message,
    }));
    return res.status(500).json({ message: error.message });
  }
};
