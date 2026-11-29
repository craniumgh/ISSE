import axios from "axios";
import crypto from "crypto";
import fs from "fs";
import FormData from "form-data";
import db from "../../config/db.js";
import { uploadToBunny } from "../../utils/bunnyUploader.js";
import auditLogger from "../../utils/auditLogger.js";
import { AdminNotificationService, UserNotificationService } from "../../utils/notificationService.js";
import { initiateSelfieVerification } from "../../utils/verification.js";

const ATTEMPT_TTL_MINUTES = 10;
const DEFAULT_MATCH_THRESHOLD = 50;
const getMaxAttemptsPerDay = () => Number(process.env.FACE_VERIFICATION_MAX_ATTEMPTS_PER_DAY || 20);
const ACTOR_CONFIG = {
  client: {
    table: "tbl_clients",
    label: "Client",
    adminUrlKey: "userId",
    redirect: "/client-onboarding",
  },
  expert: {
    table: "tbl_yaars",
    label: "Yaar",
    adminUrlKey: "freelancerId",
    redirect: "/account-settings",
  },
};

let faceSchemaPromise = null;

const isEnabled = (value) =>
  value === true || value === 1 || value === "1" || String(value).toLowerCase() === "true";

const getActorConfig = (actorType) => ACTOR_CONFIG[actorType] || ACTOR_CONFIG.expert;

const getActorName = (actor = {}, fallback = "User") =>
  [actor.firstName, actor.lastName].filter(Boolean).join(" ").trim() ||
  actor.email ||
  actor.phoneNumber ||
  fallback;

const hasClientProfileForFaceVerification = (actor = {}) =>
  Boolean(
    String(actor.firstName || actor.name || actor.phoneNumber || "").trim()
  );

const isActorActive = (actor = {}) =>
  String(actor.status || "").trim().toLowerCase() === "active";

const isClientReadyForAdminReview = (actor = {}) =>
  Boolean(
    isEnabled(actor.isAgreementAccepted) &&
    (isEnabled(actor.isAadharVerified) || isEnabled(actor.isVerified)) &&
    isEnabled(actor.isEmailVerified) &&
    isEnabled(actor.isSelfieVerified) &&
    hasClientProfileForFaceVerification(actor)
  );

const notifyClientAdminReviewSubmission = async ({ client, clientId }) => {
  const wasRejected = String(client?.status || "").trim().toLowerCase() === "rejected";
  await AdminNotificationService.sendToAdmins("client_review", {
    title: wasRejected ? "Client Profile Resubmitted" : "Client Profile Review",
    body: wasRejected
      ? `${getActorName(client, "Client")} has corrected and resubmitted their client profile for admin approval.`
      : `${getActorName(client, "Client")} has submitted their client profile for admin approval.`,
    data: {
      clientId,
      userId: clientId,
      reviewType: "live_selfie",
      previousStatus: client?.status || null,
      resubmitted: wasRejected,
    },
  });
};

const ensureColumn = async (tableName, existingColumns, columnName, definition) => {
  if (existingColumns.has(columnName)) return;
  await db.query(`ALTER TABLE ${tableName} ADD COLUMN ${definition}`);
  existingColumns.add(columnName);
};

const afterColumn = (existingColumns, columnName) =>
  existingColumns.has(columnName) ? ` AFTER ${columnName}` : "";

export const ensureFaceVerificationSchema = async () => {
  if (faceSchemaPromise) return faceSchemaPromise;

  faceSchemaPromise = (async () => {
    await db.query(`
      CREATE TABLE IF NOT EXISTS tbl_face_verification_attempts (
        attempt_id CHAR(36) PRIMARY KEY,
        actor_type ENUM('client','expert') NOT NULL,
        actor_id CHAR(24) NOT NULL,
        challenge_code VARCHAR(16) NOT NULL,
        challenge_instruction VARCHAR(160) NOT NULL,
        target_image_url VARCHAR(500) NULL,
        selfie_url VARCHAR(500) NULL,
        selfie_path VARCHAR(500) NULL,
        status ENUM('requested','pending_review','approved','rejected','expired') NOT NULL DEFAULT 'requested',
        match_score DECIMAL(6,2) NULL,
        provider_status VARCHAR(80) NULL,
        provider_request_id VARCHAR(255) NULL,
        provider_response JSON NULL,
        rejection_reason TEXT NULL,
        reviewed_by INT NULL,
        reviewed_at DATETIME NULL,
        expires_at DATETIME NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_face_actor_status (actor_type, actor_id, status, created_at),
        INDEX idx_face_status_created (status, created_at),
        INDEX idx_face_expires (expires_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    for (const tableName of ["tbl_clients", "tbl_yaars"]) {
      const columns = await db.query(`SHOW COLUMNS FROM ${tableName}`);
      const existingColumns = new Set((columns || []).map((column) => column.Field));
      await ensureColumn(
        tableName,
        existingColumns,
        "isVerified",
        `isVerified BOOLEAN DEFAULT FALSE${afterColumn(existingColumns, "isEmailVerified")}`
      );
      await ensureColumn(
        tableName,
        existingColumns,
        "isAadharVerified",
        `isAadharVerified BOOLEAN DEFAULT FALSE${afterColumn(existingColumns, "isVerified")}`
      );
      await ensureColumn(
        tableName,
        existingColumns,
        "isSelfieVerified",
        `isSelfieVerified BOOLEAN DEFAULT FALSE${afterColumn(existingColumns, "isAadharVerified")}`
      );
      await ensureColumn(
        tableName,
        existingColumns,
        "selfieVerifiedAt",
        `selfieVerifiedAt DATETIME NULL${afterColumn(existingColumns, "isSelfieVerified")}`
      );
      await ensureColumn(
        tableName,
        existingColumns,
        "faceVerificationScore",
        `faceVerificationScore DECIMAL(6,2) NULL${afterColumn(existingColumns, "selfieVerifiedAt")}`
      );
    }
  })().catch((error) => {
    faceSchemaPromise = null;
    throw error;
  });

  return faceSchemaPromise;
};

const fetchActor = async (actorType, actorId) => {
  const config = getActorConfig(actorType);
  const [actor] = await db.query(`SELECT * FROM ${config.table} WHERE _id = ?`, [actorId]);
  return actor || null;
};

const normalizeActorTypeFromRequest = (req, fallback = "expert") => {
  const rawType = String(req.body?.actorType || req.query?.actorType || fallback).toLowerCase();
  return rawType === "client" || rawType === "employer" || rawType === "user" ? "client" : "expert";
};

const getChallengeInstruction = (code) => `Take a fresh selfie while holding this code in view: ${code}`;

const createChallenge = async ({ actorType, actorId, actor }) => {
  const attemptsToday = await db.query(
    `SELECT COUNT(*) AS total
     FROM tbl_face_verification_attempts
     WHERE actor_type = ?
       AND actor_id = ?
       AND selfie_url IS NOT NULL
       AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
    [actorType, actorId]
  );
  if (Number(attemptsToday?.[0]?.total || 0) >= getMaxAttemptsPerDay()) {
    return {
      statusCode: 429,
      body: {
        success: false,
        message: "Selfie verification retry limit reached for today. Please try again later or contact support.",
      },
    };
  }

  const attemptId = crypto.randomUUID();
  const challengeCode = `IY-${crypto.randomInt(1000, 9999)}`;
  const instruction = getChallengeInstruction(challengeCode);
  const targetImageUrl = String(actor.profile || actor.profileImage || actor.image || "").trim() || null;

  await db.query(
    `INSERT INTO tbl_face_verification_attempts
      (attempt_id, actor_type, actor_id, challenge_code, challenge_instruction, target_image_url, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
    [attemptId, actorType, actorId, challengeCode, instruction, targetImageUrl, ATTEMPT_TTL_MINUTES]
  );

  return {
    statusCode: 201,
    body: {
      success: true,
      data: {
        attempt_id: attemptId,
        challenge_code: challengeCode,
        instruction,
        expires_in_seconds: ATTEMPT_TTL_MINUTES * 60,
        requires_profile_photo: !targetImageUrl,
      },
    },
  };
};

const readRemoteImageBuffer = async (url) => {
  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 15000,
    maxContentLength: 8 * 1024 * 1024,
  });
  return Buffer.from(response.data);
};

const extractFaceCompareResult = (payload) => {
  const root = Array.isArray(payload) ? payload[0] : payload;
  const result = root?.result || root || {};
  const score = Number(
    result.match_score ??
    result.score ??
    result.confidence ??
    result.face_match_score ??
    root?.match_score ??
    root?.score
  );
  const isMatch = Boolean(
    result.is_a_match ??
    result.is_match ??
    result.match ??
    root?.is_a_match ??
    root?.is_match
  );

  return {
    root,
    result,
    status: String(root?.status || result.status || "unknown"),
    requestId: root?.request_id || result.request_id || null,
    score: Number.isFinite(score) ? score : null,
    isMatch,
    message: result.message || root?.message || result.error || root?.error || "",
  };
};

const compareWithDholFaceService = async ({ selfiePath, targetImageUrl }) => {
  const faceApiUrl = String(process.env.FACE_VERIFICATION_API_URL || process.env.DHOL_FACE_API_URL || "").trim();
  if (!faceApiUrl || !targetImageUrl) return null;

  const endpoint = `${faceApiUrl.replace(/\/$/, "")}/api/v1/face-compare`;
  const targetBuffer = await readRemoteImageBuffer(targetImageUrl);
  const form = new FormData();
  form.append("image_1", fs.createReadStream(selfiePath), { filename: "selfie.jpg" });
  form.append("image_2", targetBuffer, { filename: "profile.jpg" });

  const response = await axios.post(endpoint, form, {
    headers: form.getHeaders(),
    timeout: Number(process.env.FACE_VERIFICATION_TIMEOUT_MS || 45000),
    maxBodyLength: 16 * 1024 * 1024,
  });

  return extractFaceCompareResult(response.data);
};

const compareWithIdfyFaceService = async ({ actorId, attemptId, selfiePath, targetImageUrl }) => {
  if (!targetImageUrl) return null;
  const response = await initiateSelfieVerification(actorId, selfiePath, targetImageUrl, attemptId);
  return extractFaceCompareResult(response);
};

const compareFaceService = async ({ actorId, attemptId, selfiePath, targetImageUrl }) => {
  const provider = String(process.env.FACE_VERIFICATION_PROVIDER || "").trim().toLowerCase();
  const hasWrapperUrl = Boolean(String(process.env.FACE_VERIFICATION_API_URL || process.env.DHOL_FACE_API_URL || "").trim());
  const hasIdfyCredentials = Boolean(process.env.IDFY_ACCOUNT_ID && process.env.IDFY_API_KEY);

  if (provider === "idfy" || (!hasWrapperUrl && hasIdfyCredentials)) {
    return compareWithIdfyFaceService({ actorId, attemptId, selfiePath, targetImageUrl });
  }

  return compareWithDholFaceService({ selfiePath, targetImageUrl });
};

const setActorSelfieStatus = async ({ actorType, actorId, approved, score }) => {
  const config = getActorConfig(actorType);
  await db.query(
    `UPDATE ${config.table}
     SET isSelfieVerified = ?,
         selfieVerifiedAt = ${approved ? "NOW()" : "NULL"},
         faceVerificationScore = ?,
         updated_at = NOW()
     WHERE _id = ?`,
    [approved ? 1 : 0, score, actorId]
  );
};

const notifyFaceVerificationUpdate = async ({ actorType, actorId, status, score, rejectionReason }) => {
  const config = getActorConfig(actorType);
  await UserNotificationService.sendToUser(actorId, config.label, {
    title: status === "approved" ? "Face verification approved" : status === "rejected" ? "Face verification failed" : "Face verification submitted",
    body: status === "approved"
      ? `Your live selfie matched successfully${score ? ` with ${score}% confidence` : ""}.`
      : status === "rejected"
      ? (rejectionReason || "Your live selfie could not be verified. Please retry with a clear, fresh selfie.")
      : "Your selfie is awaiting manual review. We will notify you once reviewed.",
    data: {
      type: "face_verification",
      status,
      score: score ? String(score) : "",
      redirect: config.redirect,
    },
  });
};

const buildRejectionReason = (error) => {
  const raw = String(error?.response?.data?.message || error?.message || "").toLowerCase();
  if (raw.includes("quality") || raw.includes("non compliant") || raw.includes("compliant")) {
    return "Your selfie does not meet image quality standards. Please use good lighting, face the camera directly, and retry.";
  }
  if (raw.includes("timeout") || raw.includes("timed out")) {
    return "Face verification service timed out. Please check your connection and retry.";
  }
  if (raw.includes("no request_id") || raw.includes("request_id")) {
    return "Face verification service did not respond correctly. Please retry in a few minutes.";
  }
  if (raw.includes("failed")) {
    return "Face verification failed due to a service error. Please retry with a clear, front-facing selfie.";
  }
  return "Face verification could not be completed automatically. Please retry with a clear, well-lit, front-facing selfie.";
};

const handleSelfieSubmission = async ({ req, res, actorType, actorId }) => {
  await ensureFaceVerificationSchema();

  if (!req.file) {
    return res.status(400).json({ success: false, message: "Selfie image is required" });
  }

  const attemptId = String(req.body.attempt_id || "").trim();
  const challengeCode = String(req.body.challenge_code || "").trim().toUpperCase();
  if (!attemptId || !challengeCode) {
    return res.status(400).json({ success: false, message: "Attempt ID and challenge code are required" });
  }

  const [attempt] = await db.query(
    `SELECT * FROM tbl_face_verification_attempts
     WHERE attempt_id = ? AND actor_type = ? AND actor_id = ?
     LIMIT 1`,
    [attemptId, actorType, actorId]
  );
  if (!attempt) {
    return res.status(404).json({ success: false, message: "Face verification challenge not found" });
  }
  if (attempt.status !== "requested") {
    return res.status(409).json({ success: false, message: "This face verification challenge was already used" });
  }
  if (new Date(attempt.expires_at) < new Date()) {
    await db.query("UPDATE tbl_face_verification_attempts SET status = 'expired' WHERE attempt_id = ?", [attemptId]);
    return res.status(410).json({ success: false, message: "Face verification challenge expired. Please start again." });
  }
  if (String(attempt.challenge_code).toUpperCase() !== challengeCode) {
    return res.status(400).json({ success: false, message: "Challenge code mismatch. Please use the latest code." });
  }

  const actor = await fetchActor(actorType, actorId);
  if (!actor) {
    return res.status(404).json({ success: false, message: `${getActorConfig(actorType).label} not found` });
  }
  if (actorType === "expert") {
    if (!isEnabled(actor.isAadharVerified) && !isEnabled(actor.isVerified)) {
      return res.status(403).json({ success: false, message: "Complete Aadhaar/DigiLocker verification before face verification." });
    }
  }
  if (actorType === "client" && !hasClientProfileForFaceVerification(actor)) {
    return res.status(403).json({ success: false, message: "Complete your basic profile before live selfie verification." });
  }

  const { url, fileName } = await uploadToBunny(req.file.path, req.file.originalname, "face_verification");
  const targetImageUrl = attempt.target_image_url || actor.profile || actor.profileImage || "";
  // pending_review ONLY when profile photo is missing — admin cannot auto-compare without a target image.
  // All other cases are decided automatically by IDfy (approved or rejected).
  let status = targetImageUrl ? "requested" : "pending_review";
  let score = null;
  let providerStatus = null;
  let providerRequestId = null;
  let providerResponse = null;
  let rejectionReason = targetImageUrl ? null : "Profile photo missing — manual admin review required to compare identity.";

  // Only call IDfy if we have a target profile image to compare against.
  // If no target image, status is already set to "pending_review" above.
  if (targetImageUrl) {
    try {
      const compareResult = await compareFaceService({
        actorId,
        attemptId,
        selfiePath: req.file.path,
        targetImageUrl,
      });
      if (compareResult) {
        const threshold = Number(process.env.FACE_MATCH_THRESHOLD || DEFAULT_MATCH_THRESHOLD);
        score = compareResult.score;
        providerStatus = compareResult.status;
        providerRequestId = compareResult.requestId;
        providerResponse = compareResult.root;
        if (compareResult.isMatch && score !== null && score >= threshold) {
          status = "approved";
        } else if (score !== null || compareResult.status === "failed") {
          status = "rejected";
          // Use IDfy's specific message if available, else build a friendly reason
          const idfyMessage = String(compareResult.message || "").trim();
          rejectionReason = idfyMessage
            ? idfyMessage
            : `Face match score (${score !== null ? score.toFixed(1) : "N/A"}%) is below the required threshold. Please retry with a clear, well-lit, front-facing selfie.`;
        } else {
          // compareResult returned but no score and no failed status — treat as rejected
          status = "rejected";
          rejectionReason = "Face verification result was inconclusive. Please retry with a clear, front-facing selfie.";
        }
      } else {
        // compareFaceService returned null — no provider available
        status = "rejected";
        rejectionReason = "Face verification service is not configured or unavailable. Please contact support.";
      }
    } catch (error) {
      // IDfy API failure (timeout, error, quality issue, etc.) — automatic rejection.
      // Do NOT send to admin queue. The user must retry with a better selfie.
      providerStatus = "error";
      providerResponse = {
        message: error.response?.data?.message || error.message,
        status: error.response?.status || null,
      };
      status = "rejected";
      rejectionReason = buildRejectionReason(error);
    }
  }

  await db.query(
    `UPDATE tbl_face_verification_attempts
     SET selfie_url = ?,
         selfie_path = ?,
         target_image_url = ?,
         status = ?,
         match_score = ?,
         provider_status = ?,
         provider_request_id = ?,
         provider_response = ?,
         rejection_reason = ?,
         reviewed_at = CASE WHEN ? IN ('approved','rejected') THEN NOW() ELSE NULL END,
         updated_at = NOW()
     WHERE attempt_id = ?`,
    [
      url,
      fileName,
      targetImageUrl || null,
      status,
      score,
      providerStatus,
      providerRequestId,
      providerResponse ? JSON.stringify(providerResponse) : null,
      rejectionReason,
      status,
      attemptId,
    ]
  );

  if (status === "approved" || status === "rejected") {
    await setActorSelfieStatus({ actorType, actorId, approved: status === "approved", score });
  }

  if (actorType === "client" && status === "approved") {
    const currentStatus = String(actor.status || "").trim().toLowerCase();
    const nextClient = { ...actor, isSelfieVerified: true };
    if (currentStatus !== "pending" && !isActorActive(actor) && isClientReadyForAdminReview(nextClient)) {
      await db.query(
        "UPDATE tbl_clients SET status = 'pending', adminRejectionReason = NULL, adminRejectedAt = NULL, updated_at = NOW() WHERE _id = ?",
        [actorId]
      );
      await notifyClientAdminReviewSubmission({ client: actor, clientId: actorId });
    }
  }

  // Admin notification ONLY for pending_review — which happens exclusively when the
  // user's profile photo is missing and IDfy cannot compare. This is the only case
  // that requires human judgment. Approved/Rejected are decided automatically by IDfy.
  if (status === "pending_review") {
    const config = getActorConfig(actorType);
    await AdminNotificationService.sendToAdmins("face_verification", {
      title: `${config.label} selfie needs manual review (profile photo missing)`,
      message: `${getActorName(actor, config.label)} submitted a liveness selfie but has no profile photo on file. Manual identity check required.`,
      data: {
        [config.adminUrlKey]: actorId,
        attemptId,
        actorType,
        reason: "profile_photo_missing",
      },
    });
  }

  await notifyFaceVerificationUpdate({ actorType, actorId, status, score, rejectionReason });

  auditLogger.log({
    actor: { type: actorType, id: actorId, name: getActorName(actor) },
    category: "document_verification",
    actionType: `${actorType.toUpperCase()}_FACE_VERIFICATION_SUBMITTED`,
    targetEntity: actorType,
    targetId: actorId,
    targetName: getActorName(actor),
    description: `Face verification submitted with status ${status}.`,
    req,
    metadata: { attemptId, score, providerStatus, hasTargetImage: Boolean(targetImageUrl) },
  });

  return res.status(status === "rejected" ? 422 : 200).json({
    success: status !== "rejected",
    message: status === "approved"
      ? "Face verification approved successfully"
      : status === "rejected"
      ? rejectionReason || "Face verification failed"
      : "Your selfie has been submitted. Admin will review it shortly since your profile photo is missing.",
    data: {
      attempt_id: attemptId,
      status,
      match_score: score,
      selfie_url: url,
      rejection_reason: rejectionReason,
    },
  });
};

export const createClientFaceChallengeController = async (req, res) => {
  try {
    await ensureFaceVerificationSchema();
    const actor = await fetchActor("client", req.userId);
    if (!actor) return res.status(404).json({ success: false, message: "Client not found" });
    if (!hasClientProfileForFaceVerification(actor)) {
      return res.status(403).json({ success: false, message: "Complete your basic profile before live selfie verification." });
    }
    const result = await createChallenge({ actorType: "client", actorId: req.userId, actor });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createExpertFaceChallengeController = async (req, res) => {
  try {
    await ensureFaceVerificationSchema();
    const actor = await fetchActor("expert", req.userId);
    if (!actor) return res.status(404).json({ success: false, message: "Yaar not found" });
    if (!isEnabled(actor.isAadharVerified) && !isEnabled(actor.isVerified)) {
      return res.status(403).json({ success: false, message: "Complete Aadhaar/DigiLocker verification before face verification." });
    }
    const result = await createChallenge({ actorType: "expert", actorId: req.userId, actor });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const submitClientFaceSelfieController = async (req, res) =>
  handleSelfieSubmission({ req, res, actorType: "client", actorId: req.userId });

export const submitExpertFaceSelfieController = async (req, res) =>
  handleSelfieSubmission({ req, res, actorType: "expert", actorId: req.userId });

export const listAdminFaceVerificationAttemptsController = async (req, res) => {
  try {
    await ensureFaceVerificationSchema();
    const status = String(req.query.status || "pending_review");
    const actorType = String(req.query.actorType || "all").toLowerCase();
    const allowedStatuses = ["requested", "pending_review", "approved", "rejected", "expired", "all"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${allowedStatuses.join(", ")}` });
    }
    if (!["client", "expert", "all"].includes(actorType)) {
      return res.status(400).json({ success: false, message: "Actor type must be client, expert, or all" });
    }

    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
    const actorId = String(req.query.actorId || "").trim();
    const whereParts = [];
    const params = [];
    if (status !== "all") {
      whereParts.push("a.status = ?");
      params.push(status);
    }
    if (actorType !== "all") {
      whereParts.push("a.actor_type = ?");
      params.push(actorType);
    }
    if (actorId) {
      whereParts.push("a.actor_id = ?");
      params.push(actorId);
    }
    const where = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";

    const rows = await db.query(
      `SELECT a.*,
              c.firstName AS clientFirstName, c.lastName AS clientLastName, c.email AS clientEmail, c.phoneNumber AS clientPhone,
              f.firstName AS expertFirstName, f.lastName AS expertLastName, f.email AS expertEmail, f.phoneNumber AS expertPhone
       FROM tbl_face_verification_attempts a
       LEFT JOIN tbl_clients c ON a.actor_type = 'client' AND a.actor_id = c._id
       LEFT JOIN tbl_yaars f ON a.actor_type = 'expert' AND a.actor_id = f._id
       ${where}
       ORDER BY a.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const formatted = rows.map((row) => ({
      ...row,
      actorName: row.actor_type === "client"
        ? getActorName({ firstName: row.clientFirstName, lastName: row.clientLastName, email: row.clientEmail, phoneNumber: row.clientPhone }, "Client")
        : getActorName({ firstName: row.expertFirstName, lastName: row.expertLastName, email: row.expertEmail, phoneNumber: row.expertPhone }, "Yaar"),
      actorEmail: row.actor_type === "client" ? row.clientEmail : row.expertEmail,
      actorPhone: row.actor_type === "client" ? row.clientPhone : row.expertPhone,
    }));

    return res.status(200).json({
      success: true,
      result: formatted,
      data: { result: formatted, total: formatted.length, limit, offset },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const reviewFaceVerificationAttemptController = async (req, res) => {
  try {
    await ensureFaceVerificationSchema();
    const attemptId = String(req.params.attemptId || req.body.attempt_id || "").trim();
    const action = String(req.body.action || "").trim().toLowerCase();
    const reason = String(req.body.reason || "").trim();

    if (!attemptId) return res.status(400).json({ success: false, message: "Attempt ID is required" });
    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ success: false, message: "Action must be approve or reject" });
    }
    if (action === "reject" && reason.length < 10) {
      return res.status(400).json({ success: false, message: "Rejection reason must be at least 10 characters" });
    }

    const [attempt] = await db.query("SELECT * FROM tbl_face_verification_attempts WHERE attempt_id = ?", [attemptId]);
    if (!attempt) return res.status(404).json({ success: false, message: "Face verification attempt not found" });

    const status = action === "approve" ? "approved" : "rejected";
    await db.query(
      `UPDATE tbl_face_verification_attempts
       SET status = ?,
           rejection_reason = ?,
           reviewed_by = ?,
           reviewed_at = NOW(),
           updated_at = NOW()
       WHERE attempt_id = ?`,
      [status, action === "reject" ? reason : null, req.admin?.admin_id || null, attemptId]
    );
    await setActorSelfieStatus({
      actorType: attempt.actor_type,
      actorId: attempt.actor_id,
      approved: status === "approved",
      score: attempt.match_score,
    });
    await notifyFaceVerificationUpdate({
      actorType: attempt.actor_type,
      actorId: attempt.actor_id,
      status,
      score: attempt.match_score,
      rejectionReason: action === "reject" ? reason : null,
    });

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "document_verification",
      actionType: status === "approved" ? "FACE_VERIFICATION_APPROVED" : "FACE_VERIFICATION_REJECTED",
      targetEntity: attempt.actor_type,
      targetId: attempt.actor_id,
      description: `Admin ${status} face verification attempt ${attemptId}.`,
      req,
      metadata: { attemptId, reason: reason || null },
    });

    const [updated] = await db.query("SELECT * FROM tbl_face_verification_attempts WHERE attempt_id = ?", [attemptId]);
    return res.status(200).json({
      success: true,
      message: status === "approved" ? "Face verification approved" : "Face verification rejected",
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getMyFaceVerificationStatusController = async (req, res) => {
  try {
    await ensureFaceVerificationSchema();
    const actorType = normalizeActorTypeFromRequest(req, req.userRole === "user" ? "client" : "expert");
    const actorId = req.userId;
    const [latest] = await db.query(
      `SELECT attempt_id, status, match_score, rejection_reason, selfie_url, challenge_instruction, created_at, reviewed_at
       FROM tbl_face_verification_attempts
       WHERE actor_type = ? AND actor_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [actorType, actorId]
    );
    const actor = await fetchActor(actorType, actorId);
    return res.status(200).json({
      success: true,
      data: {
        isSelfieVerified: isEnabled(actor?.isSelfieVerified),
        selfieVerifiedAt: actor?.selfieVerifiedAt || null,
        faceVerificationScore: actor?.faceVerificationScore || null,
        latestAttempt: latest || null,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
