import axios from "axios";
import crypto from "crypto";
import db from "../../config/db.js";
import auditLogger from "../../utils/auditLogger.js";

const CLIENT_DIGILOCKER_RETURN_PATH = "/client-onboarding";
const EXPERT_DIGILOCKER_RETURN_PATH = "/account-settings";

const getRequiredEnv = (key) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`${key} is not configured`);
  }
  return value;
};

const buildDigiLockerReturnUrl = (baseOrRedirectUrl, returnPath) => {
  const trimmedUrl = String(baseOrRedirectUrl || "").trim().replace(/\/$/, "");
  if (!trimmedUrl) return "";

  try {
    const parsedUrl = new URL(trimmedUrl);
    parsedUrl.pathname = returnPath;
    parsedUrl.search = "?modal=true";
    parsedUrl.hash = "";
    return parsedUrl.toString();
  } catch {
    return `${trimmedUrl}${returnPath}?modal=true`;
  }
};

const isLocalhostWithoutPort = (url) => {
  try {
    const parsedUrl = new URL(String(url || "").trim());
    return ["localhost", "127.0.0.1"].includes(parsedUrl.hostname) && !parsedUrl.port;
  } catch {
    return false;
  }
};

const normalizeLocalhostRedirectSource = (url) => {
  let rawUrl = String(url || "").trim();
  if (!rawUrl) return "";

  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/i.test(rawUrl)) {
    rawUrl = `http://${rawUrl}`;
  }

  try {
    const parsedUrl = new URL(rawUrl);
    if (!["localhost", "127.0.0.1"].includes(parsedUrl.hostname)) return rawUrl;

    const fallbackPort = process.env.FRONTEND_PORT || process.env.VITE_PORT || "5174";
    if (!parsedUrl.port) parsedUrl.port = fallbackPort;
    if (parsedUrl.protocol === "https:") parsedUrl.protocol = "http:";
    return parsedUrl.origin;
  } catch {
    return rawUrl;
  }
};

const getDigiLockerRedirectUrl = (actorType = "expert", requestOrigin = "") => {
  const safeRequestOrigin = normalizeLocalhostRedirectSource(requestOrigin);
  if (safeRequestOrigin && (safeRequestOrigin.includes("localhost") || safeRequestOrigin.includes("127.0.0.1"))) {
    const returnPath = actorType === "client"
      ? CLIENT_DIGILOCKER_RETURN_PATH
      : EXPERT_DIGILOCKER_RETURN_PATH;
    return buildDigiLockerReturnUrl(safeRequestOrigin, returnPath);
  }

  let backendBaseUrl = (
    process.env.APP_URL ||
    process.env.BACKEND_BASE_URL ||
    "https://api.instayaar.com:4003"
  ).replace(/\/$/, "");

  if (backendBaseUrl === "https://api.instayaar.com" || backendBaseUrl === "http://api.instayaar.com") {
    backendBaseUrl = "https://api.instayaar.com:4003";
  }

  return `${backendBaseUrl}/api/v1/aadhar/complete?type=${actorType}`;
};

const getDigiLockerCallbackUrl = (actorId, actorType = "expert") => {
  const callbackBaseUrl = (
    process.env.IDFY_CALLBACK_BASE_URL ||
    process.env.APP_URL ||
    "https://server.instayaar.com"
  ).replace(/\/$/, "");
  const route = actorType === "client" ? "aadhar/user" : "aadhar";
  return `${callbackBaseUrl}/api/v1/${route}/webhook/${actorId}`;
};

let aadhaarSchemaPromise = null;

export const ensureAadhaarVerificationSchema = async () => {
  if (aadhaarSchemaPromise) return aadhaarSchemaPromise;

  aadhaarSchemaPromise = (async () => {
    await db.query(`
      CREATE TABLE IF NOT EXISTS tbl_aadhaar_verification_attempts (
        attempt_id CHAR(36) PRIMARY KEY,
        actor_type ENUM('client','expert') NOT NULL,
        actor_id CHAR(24) NOT NULL,
        task_id VARCHAR(100) NULL,
        request_id VARCHAR(100) NULL,
        status ENUM('initiated','completed','failed','expired') NOT NULL DEFAULT 'initiated',
        aadhaar_last4 VARCHAR(10) NULL,
        aadhaar_name VARCHAR(150) NULL,
        error_message TEXT NULL,
        provider_status VARCHAR(80) NULL,
        raw_response JSON NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_aadhaar_actor (actor_type, actor_id, created_at),
        INDEX idx_aadhaar_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    for (const tableName of ["tbl_clients", "tbl_yaars"]) {
      const columns = await db.query(`SHOW COLUMNS FROM ${tableName}`);
      const existingColumns = new Set((columns || []).map((column) => column.Field));

      const addColumn = async (columnName, definition) => {
        if (existingColumns.has(columnName)) return;
        await db.query(`ALTER TABLE ${tableName} ADD COLUMN ${definition}`);
        existingColumns.add(columnName);
      };

      await addColumn("isVerified", "isVerified BOOLEAN DEFAULT FALSE AFTER isEmailVerified");
      await addColumn("isAadharVerified", "isAadharVerified BOOLEAN DEFAULT FALSE AFTER isVerified");
      await addColumn("gender", "gender ENUM('male', 'female', 'other') NULL AFTER isAadharVerified");
      await addColumn("dob", "dob DATE NULL AFTER gender");
      await addColumn("aadhaarNo", "aadhaarNo VARCHAR(50) NULL AFTER dob");
      await addColumn("aadhaar_last4", "aadhaar_last4 VARCHAR(10) NULL AFTER aadhaarNo");
      await addColumn("aadhaarData", "aadhaarData JSON NULL AFTER aadhaar_last4");
      await addColumn("verification_attempts", "verification_attempts INT DEFAULT 0 AFTER aadhaarData");
      await addColumn("max_verification_attempts", "max_verification_attempts INT DEFAULT 5 AFTER verification_attempts");
      await addColumn("verification_locked_until", "verification_locked_until DATETIME NULL AFTER max_verification_attempts");
    }

    try {
      await db.query(`
        UPDATE tbl_yaars
        SET aadhaar_last4 = RIGHT(REGEXP_REPLACE(COALESCE(aadhaarNo, ''), '[^0-9]', ''), 4)
        WHERE (aadhaar_last4 IS NULL OR aadhaar_last4 = '') AND aadhaarNo IS NOT NULL AND REGEXP_REPLACE(aadhaarNo, '[^0-9]', '') != ''
      `);
      await db.query(`
        UPDATE tbl_clients
        SET aadhaar_last4 = RIGHT(REGEXP_REPLACE(COALESCE(aadhaarNo, ''), '[^0-9]', ''), 4)
        WHERE (aadhaar_last4 IS NULL OR aadhaar_last4 = '') AND aadhaarNo IS NOT NULL AND REGEXP_REPLACE(aadhaarNo, '[^0-9]', '') != ''
      `);
    } catch (e) {
      console.warn("Backfill aadhaar_last4 note:", e.message);
    }
  })().catch((error) => {
    aadhaarSchemaPromise = null;
    throw error;
  });

  return aadhaarSchemaPromise;
};

export const extractAadhaarLast4 = (uid) => {
  if (!uid) return "";
  const cleaned = String(uid).replace(/\D/g, "");
  if (cleaned.length >= 4) {
    return cleaned.slice(-4);
  }
  const match = String(uid).match(/(\d{4})$/);
  return match ? match[1] : cleaned;
};

export const recordAadhaarAttemptStart = async ({
  attemptId = crypto.randomUUID(),
  actorType,
  actorId,
  taskId,
  requestId,
  providerStatus = "INITIATED",
  rawResponse = null,
}) => {
  try {
    await ensureAadhaarVerificationSchema();
    await db.query(
      `INSERT INTO tbl_aadhaar_verification_attempts
       (attempt_id, actor_type, actor_id, task_id, request_id, status, provider_status, raw_response, created_at)
       VALUES (?, ?, ?, ?, ?, 'initiated', ?, ?, NOW())`,
      [attemptId, actorType, actorId, taskId, requestId, providerStatus, rawResponse ? JSON.stringify(rawResponse) : null]
    );
    return attemptId;
  } catch (err) {
    console.error("Error logging aadhaar attempt start:", err);
    return attemptId;
  }
};

export const recordAadhaarAttemptCompletion = async ({
  actorType,
  actorId,
  status = "completed",
  aadhaarLast4 = "",
  aadhaarName = "",
  errorMessage = null,
  providerStatus = null,
  rawResponse = null,
}) => {
  try {
    await ensureAadhaarVerificationSchema();
    const [recent] = await db.query(
      `SELECT attempt_id FROM tbl_aadhaar_verification_attempts
       WHERE actor_type = ? AND actor_id = ? AND status = 'initiated'
       ORDER BY created_at DESC LIMIT 1`,
      [actorType, actorId]
    );

    if (recent && recent.attempt_id) {
      await db.query(
        `UPDATE tbl_aadhaar_verification_attempts
         SET status = ?, aadhaar_last4 = ?, aadhaar_name = ?, error_message = ?, provider_status = ?, raw_response = ?, updated_at = NOW()
         WHERE attempt_id = ?`,
        [
          status,
          aadhaarLast4 || null,
          aadhaarName || null,
          errorMessage || null,
          providerStatus || (status === "completed" ? "SUCCESS" : "FAILED"),
          rawResponse ? JSON.stringify(rawResponse) : null,
          recent.attempt_id,
        ]
      );
      return recent.attempt_id;
    } else {
      const attemptId = crypto.randomUUID();
      await db.query(
        `INSERT INTO tbl_aadhaar_verification_attempts
         (attempt_id, actor_type, actor_id, status, aadhaar_last4, aadhaar_name, error_message, provider_status, raw_response, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          attemptId,
          actorType,
          actorId,
          status,
          aadhaarLast4 || null,
          aadhaarName || null,
          errorMessage || null,
          providerStatus || (status === "completed" ? "SUCCESS" : "FAILED"),
          rawResponse ? JSON.stringify(rawResponse) : null,
        ]
      );

      // Audit log for Aadhaar KYC event
      const isClient = actorType === "client";
      auditLogger.log({
        actor: {
          actor_type: isClient ? "client" : "expert",
          actor_id: actorId,
          actor_name: aadhaarName || (isClient ? "Client" : "Yaar"),
          actor_role: isClient ? "client" : "expert",
        },
        category: "document_verification",
        actionType: status === "completed"
          ? (isClient ? "CLIENT_AADHAAR_VERIFIED" : "YAAR_AADHAAR_VERIFIED")
          : "AADHAAR_VERIFICATION_FAILED",
        targetEntity: isClient ? "client" : "expert",
        targetId: String(actorId),
        targetName: aadhaarName || (isClient ? "Client" : "Yaar"),
        description: status === "completed"
          ? `${isClient ? "Client" : "Yaar"} successfully completed Aadhaar KYC verification (Masked Aadhaar: •••• ${aadhaarLast4 || "****"}).`
          : `Aadhaar KYC verification attempt failed: ${errorMessage || "Invalid verification response"}.`,
        status: status === "completed" ? "success" : "failure",
        errorMessage: errorMessage || null,
        metadata: { aadhaarLast4, aadhaarName, providerStatus, attemptId },
      });

      return attemptId;
    }
  } catch (err) {
    console.error("Error logging aadhaar attempt completion:", err);
    return null;
  }
};

const pickFirstString = (...values) => {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
};

const getProviderMessage = (error) => pickFirstString(
  error.response?.data?.message,
  error.response?.data?.error?.message,
  error.response?.data?.error_description,
  error.response?.data?.detail,
  error.response?.data?.reason,
  error.response?.data?.error,
  error.message
);

const isGenericProviderMessage = (message) =>
  /something went wrong|please try again|internal server error/i.test(String(message || ""));
const shouldUseDigiLockerFailureKey = (message) => !message || isGenericProviderMessage(message);

const buildDigiLockerFailureMessage = (providerMessage, actorType) => {
  if (!providerMessage || isGenericProviderMessage(providerMessage)) {
    return actorType === "client"
      ? "Client DigiLocker verification could not be started right now. Please retry in a minute or contact support."
      : "DigiLocker verification could not be started right now. Please retry in a minute or contact support.";
  }

  return providerMessage;
};

const getDigiLockerFailureMessageKey = (actorType) =>
  actorType === "client" ? "client_digilocker_start_failed" : "digilocker_start_failed";

const parseDigiLockerDate = (value) => {
  const raw = pickFirstString(value);
  if (!raw) return null;

  const directDate = new Date(raw);
  if (!Number.isNaN(directDate.getTime())) return directDate;

  const match = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!match) return null;

  const [, day, month, year] = match;
  const parsedDate = new Date(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
};

const normalizeGender = (value) => {
  const gender = pickFirstString(value).toLowerCase();
  if (["m", "male"].includes(gender)) return "male";
  if (["f", "female"].includes(gender)) return "female";
  return "other";
};

const normalizeDigiLockerDetails = (details = {}) => {
  const poi = details.poi || details.proof_of_identity || {};
  const poa = details.poa || details.address || details.proof_of_address || {};
  const address = typeof poa === "object" && poa ? poa : {};

  return {
    name: pickFirstString(details.name, details.full_name, details.name_on_aadhaar, poi.name),
    gender: pickFirstString(details.gender, poi.gender),
    dob: pickFirstString(details.dob, details.date_of_birth, details.birth_date, poi.dob, poi.date_of_birth),
    uid: pickFirstString(details.uid, details.aadhaarNo, details.aadhaar_no, details.aadhaar_number, details.id_number, details.masked_aadhaar, poi.uid),
    state: pickFirstString(details.state, address.state),
    dist: pickFirstString(details.dist, details.district, address.dist, address.district),
    vtc: pickFirstString(details.vtc, details.village_town_city, address.vtc, address.village_town_city),
    loc: pickFirstString(details.loc, details.location, address.loc, address.location),
    pc: pickFirstString(details.pc, details.pincode, details.pin_code, address.pc, address.pincode, address.pin_code),
    co: pickFirstString(details.co, details.careOf, details.care_of, address.co, address.careOf, address.care_of),
    raw: details,
  };
};

const extractDigiLockerDetails = (body = {}) => {
  const candidates = [
    body.parsed_details,
    body.result?.parsed_details,
    body.source_output?.parsed_details,
    body.result?.source_output?.parsed_details,
    body.data?.parsed_details,
    body.data?.result?.parsed_details,
    body.data?.source_output?.parsed_details,
    body.extraction_output,
    body.result?.extraction_output,
    body.source_output?.extraction_output,
    body.result?.source_output?.extraction_output,
    body.data?.extraction_output,
    body.data?.result?.extraction_output,
    body.data?.source_output?.extraction_output,
  ];

  for (const candidate of candidates) {
    if (candidate && typeof candidate === "object") {
      const normalized = normalizeDigiLockerDetails(candidate);
      if (normalized.name || normalized.uid) return normalized;
    }
  }

  return null;
};

const isSuccessfulDigiLockerWebhook = (body = {}) => {
  const status = pickFirstString(
    body.status,
    body.request_status,
    body.task_status,
    body.result?.status,
    body.data?.status,
    body.result?.source_output?.status,
    body.data?.result?.status
  ).toUpperCase();

  return ["SUCCESS", "COMPLETED", "COMPLETE", "APPROVED", "VALID"].includes(status);
};

const buildAadhaarUpdatePayload = (parsedDetails, existingActor = {}) => {
  let fallbackFirst = String(existingActor.firstName || "").trim();
  const fallbackLast = String(existingActor.lastName || "").trim();
  if (fallbackFirst && fallbackLast && (fallbackFirst.toLowerCase().endsWith(fallbackLast.toLowerCase()) || fallbackFirst.toLowerCase() === fallbackLast.toLowerCase())) {
    fallbackFirst = fallbackFirst.slice(0, fallbackFirst.length - fallbackLast.length).trim() || fallbackFirst;
  }
  const fallbackName = [fallbackFirst, fallbackLast].filter(Boolean).join(" ");
  const fullName = toTitleCase(parsedDetails.name || fallbackName || "") || "";
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || fallbackFirst || "";
  const lastName = nameParts.slice(1).join(" ") || fallbackLast || "";
  const city = parsedDetails.dist || parsedDetails.loc || existingActor.city || "";
  const state = parsedDetails.state || existingActor.state || "";
  const gender = normalizeGender(parsedDetails.gender);
  const dob = parseDigiLockerDate(parsedDetails.dob);
  const aadhaarNo = parsedDetails.uid || existingActor.aadhaarNo || "";
  const aadhaar_last4 = extractAadhaarLast4(parsedDetails.uid) || existingActor.aadhaar_last4 || extractAadhaarLast4(existingActor.aadhaarNo) || "";

  const aadhaarData = {
    name: parsedDetails.name,
    gender: parsedDetails.gender,
    dob: parsedDetails.dob,
    uid: parsedDetails.uid,
    last4: aadhaar_last4,
    address: {
      state: parsedDetails.state,
      district: parsedDetails.dist,
      vtc: parsedDetails.vtc,
      loc: parsedDetails.loc,
      pincode: parsedDetails.pc,
      careOf: parsedDetails.co,
    },
    raw: parsedDetails.raw,
  };

  return { firstName, lastName, city, state, gender, dob, aadhaarNo, aadhaar_last4, aadhaarData };
};

const startDigiLockerVerification = async ({ actor, actorId, actorType, requestOrigin }) => {
  await ensureAadhaarVerificationSchema();

  if (actor.isAadharVerified || actor.isVerified) {
    return {
      statusCode: 200,
      body: {
        redirect_url: null,
        already_verified: true,
        message: "Your ID is already verified."
      },
    };
  }

  if (actor.verification_locked_until && new Date(actor.verification_locked_until) > new Date()) {
    const remainingTime = Math.ceil((new Date(actor.verification_locked_until) - new Date()) / (1000 * 60));
    return {
      statusCode: 400,
      body: {
        message: `Verification is locked due to multiple failed attempts. Please try again in ${remainingTime} minutes.`
      },
    };
  }

  const maxAttempts = actor.max_verification_attempts || 5;
  const currentAttempts = actor.verification_attempts || 0;

  if (currentAttempts >= maxAttempts) {
    const tableName = actorType === "client" ? "tbl_clients" : "tbl_yaars";
    if (!actor.verification_locked_until || new Date(actor.verification_locked_until) <= new Date()) {
      await db.query(
        `UPDATE ${tableName} SET verification_locked_until = DATE_ADD(NOW(), INTERVAL 30 MINUTE) WHERE _id = ?`,
        [actorId]
      );
    }
    return {
      statusCode: 400,
      body: {
        message: `Maximum verification attempts (${maxAttempts}) reached. A 30-minute cooldown has been applied. Please try again after the cooldown or contact support.`
      },
    };
  }

  const baseUrl = process.env.IDFY_BASE_URL || "https://eve.idfy.com";
  const idfyUrl = `${baseUrl}/v3/tasks/async/verify_with_source/ind_digilocker_fetch_documents`;
  const taskId = crypto.randomUUID();
  const attemptId = crypto.randomUUID();
  const callbackUrl = getDigiLockerCallbackUrl(actorId, actorType);
  const redirectUrl = getDigiLockerRedirectUrl(actorType, requestOrigin);
  console.info("IDfy DigiLocker verification URL prepared", {
    actorType,
    callbackUrl,
    redirectUrl,
  });

  const body = {
    task_id: taskId,
    group_id: taskId,
    data: {
      reference_id: taskId,
      key_id: process.env.IDFY_ISP_KEY_ID || getRequiredEnv("IDFY_KEY_ID"),
      ou_id: process.env.IDFY_ISP_OU_ID || getRequiredEnv("IDFY_OU_ID"),
      secret: process.env.IDFY_ISP_SECRET || getRequiredEnv("IDFY_SECRET"),
      callback_url: callbackUrl,
      redirect_url: redirectUrl,
      doc_type: "ADHAR",
      file_format: "xml",
      extra_fields: {},
    },
  };

  const headers = {
    "account-id": getRequiredEnv("IDFY_ACCOUNT_ID"),
    "api-key": getRequiredEnv("IDFY_API_KEY"),
    "Content-Type": "application/json",
  };

  await recordAadhaarAttemptStart({
    attemptId,
    actorType,
    actorId,
    taskId,
    requestId: taskId,
    providerStatus: "INITIATED",
    rawResponse: body,
  });

  const response = await axios.post(idfyUrl, body, { headers, timeout: 15000 });
  const data = response.data || {};
  const requestId = data.request_id || data.result?.request_id || data.data?.request_id || taskId;

  let resolvedRedirectUrl = null;
  let pollAttempts = 0;
  const maxPollAttempts = 6;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  while (pollAttempts < maxPollAttempts) {
    pollAttempts++;
    console.info(`Polling IDfy result for task ${requestId}, attempt ${pollAttempts}/${maxPollAttempts}`);
    try {
      const pollResponse = await axios.get(`${baseUrl}/v3/tasks?request_id=${requestId}`, { headers, timeout: 10000 });
      let taskResult = pollResponse.data || {};

      if (Array.isArray(taskResult)) {
        taskResult = taskResult[0];
      } else if (taskResult && Array.isArray(taskResult.tasks)) {
        taskResult = taskResult.tasks[0];
      }

      resolvedRedirectUrl =
        taskResult.redirection_url ||
        taskResult.redirectionUrl ||
        taskResult.redirectionURL ||
        taskResult.url ||
        taskResult.redirect_url ||
        taskResult.redirectUrl ||
        taskResult.redirectURL ||
        taskResult.authorization_url ||
        taskResult.authorizationUrl ||
        taskResult.auth_url ||
        taskResult.authUrl ||
        taskResult.source_output?.redirect_url ||
        taskResult.source_output?.redirectUrl ||
        taskResult.source_output?.redirectURL ||
        taskResult.source_output?.url ||
        taskResult.source_output?.authorization_url ||
        taskResult.source_output?.authorizationUrl ||
        taskResult.result?.redirection_url ||
        taskResult.result?.redirectionUrl ||
        taskResult.result?.redirectionURL ||
        taskResult.result?.url ||
        taskResult.result?.redirect_url ||
        taskResult.result?.redirectUrl ||
        taskResult.result?.redirectURL ||
        taskResult.result?.authorization_url ||
        taskResult.result?.authorizationUrl ||
        taskResult.result?.source_output?.redirect_url ||
        taskResult.result?.source_output?.redirectUrl ||
        taskResult.result?.source_output?.redirectURL ||
        taskResult.result?.source_output?.url ||
        taskResult.result?.source_output?.authorization_url ||
        taskResult.result?.source_output?.authorizationUrl ||
        taskResult.data?.redirection_url ||
        taskResult.data?.redirectionUrl ||
        taskResult.data?.redirectionURL ||
        taskResult.data?.url ||
        taskResult.data?.redirect_url ||
        taskResult.data?.redirectUrl ||
        taskResult.data?.redirectURL ||
        taskResult.data?.authorization_url ||
        taskResult.data?.authorizationUrl ||
        taskResult.data?.source_output?.redirect_url ||
        taskResult.data?.source_output?.redirectUrl ||
        taskResult.data?.source_output?.redirectURL ||
        taskResult.data?.source_output?.url ||
        taskResult.data?.source_output?.authorization_url ||
        taskResult.data?.source_output?.authorizationUrl;

      if (resolvedRedirectUrl) {
        break;
      }

      const taskStatus = taskResult.status || taskResult.result?.status;
      if (taskStatus === "failed") {
        const errorMsg = taskResult.result?.message || taskResult.error?.message || "Aadhaar verification failed at provider.";
        throw new Error(errorMsg);
      }
    } catch (pollError) {
      console.warn(`Error during polling IDfy result (attempt ${pollAttempts}):`, pollError.message);
      if (pollError.message.includes("Aadhaar verification failed")) {
        throw pollError;
      }
    }

    if (pollAttempts < maxPollAttempts) {
      await delay(2000);
    }
  }

  console.info("IDfy DigiLocker verification response received", {
    actorType,
    hasRedirectUrl: Boolean(resolvedRedirectUrl),
    requestId,
  });

  if (!resolvedRedirectUrl) {
    console.error("IDfy DigiLocker verification response missing redirect URL", {
      actorType,
      requestId: data.request_id || data.result?.request_id || data.data?.request_id,
      providerStatus: data.status || data.result?.status || data.data?.status,
      responseKeys: Object.keys(data),
    });
    await recordAadhaarAttemptCompletion({
      actorType,
      actorId,
      status: "failed",
      errorMessage: "DigiLocker provider did not return a verification redirect URL.",
      providerStatus: "NO_REDIRECT_URL",
      rawResponse: data,
    });
    return {
      statusCode: 502,
      body: {
        messageKey: "digilocker_redirect_missing",
        message: "DigiLocker provider did not return a verification redirect URL. Please retry.",
        requested_redirect_url: redirectUrl,
      },
    };
  }

  const tableName = actorType === "client" ? "tbl_clients" : "tbl_yaars";
  await db.query(
    `UPDATE ${tableName} SET verification_attempts = verification_attempts + 1 WHERE _id = ?`,
    [actorId]
  );

  return {
    statusCode: 200,
    body: {
      ...data,
      requested_redirect_url: redirectUrl,
      redirect_url: resolvedRedirectUrl,
    },
  };
};

export const verifyAadharController = async (req, res) => {
  const freelancerId = req.userId;
  if (!freelancerId) {
    return res.status(401).json({ message: "Yaar ID not found." });
  }

  try {
    const [expert] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
    if (!expert) {
      return res.status(404).json({ message: "Yaar not found." });
    }

    const result = await startDigiLockerVerification({
      actor: expert,
      actorId: freelancerId,
      actorType: "expert",
      requestOrigin: req.get("origin"),
    });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    const status = error.response?.status || 500;
    const providerMessage = getProviderMessage(error);

    console.error("DigiLocker verification request failed", {
      status,
      message: providerMessage,
      providerCode: error.response?.data?.code || error.response?.data?.error_code,
      providerResponse: error.response?.data,
    });

    await recordAadhaarAttemptCompletion({
      actorType: "expert",
      actorId: freelancerId,
      status: "failed",
      errorMessage: providerMessage || "DigiLocker verification start failed",
      providerStatus: "FAILED",
      rawResponse: error.response?.data,
    });

    return res.status(status >= 400 && status < 500 ? 400 : 502).json({
      messageKey: shouldUseDigiLockerFailureKey(providerMessage) ? getDigiLockerFailureMessageKey("expert") : undefined,
      message: buildDigiLockerFailureMessage(providerMessage, "expert")
    });
  }
};

export const verifyClientAadharController = async (req, res) => {
  const clientId = req.userId;
  if (!clientId) {
    return res.status(401).json({ message: "Client ID not found." });
  }

  try {
    await ensureAadhaarVerificationSchema();
    const [client] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [clientId]);
    if (!client) {
      return res.status(404).json({ message: "Client not found." });
    }

    const result = await startDigiLockerVerification({
      actor: client,
      actorId: clientId,
      actorType: "client",
      requestOrigin: req.get("origin"),
    });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    const status = error.response?.status || 500;
    const providerMessage = getProviderMessage(error);

    console.error("Client DigiLocker verification request failed", {
      status,
      message: providerMessage,
      providerCode: error.response?.data?.code || error.response?.data?.error_code,
      providerResponse: error.response?.data,
    });

    await recordAadhaarAttemptCompletion({
      actorType: "client",
      actorId: clientId,
      status: "failed",
      errorMessage: providerMessage || "Client DigiLocker verification start failed",
      providerStatus: "FAILED",
      rawResponse: error.response?.data,
    });

    return res.status(status >= 400 && status < 500 ? 400 : 502).json({
      messageKey: shouldUseDigiLockerFailureKey(providerMessage) ? getDigiLockerFailureMessageKey("client") : undefined,
      message: buildDigiLockerFailureMessage(providerMessage, "client")
    });
  }
};

export const aadharWebhookController = async (req, res) => {
  try {
    await ensureAadhaarVerificationSchema();
    const { id } = req.params;
    const parsedDetails = extractDigiLockerDetails(req.body);

    if ((isSuccessfulDigiLockerWebhook(req.body) || parsedDetails) && parsedDetails) {
      const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [id]);
      if (!experts || experts.length === 0) {
        return res.status(404).json({ message: "Yaar not found" });
      }

      const user = experts[0];
      const { firstName, lastName, city, state, gender, dob, aadhaarNo, aadhaar_last4, aadhaarData } = buildAadhaarUpdatePayload(parsedDetails, user);

      await db.query(
        `UPDATE tbl_yaars 
         SET isVerified = TRUE, isAadharVerified = TRUE, firstName = ?, lastName = ?, city = ?, state = ?, 
             dob = ?, gender = ?, aadhaarNo = ?, aadhaar_last4 = ?, aadhaarData = ?,
             verification_attempts = 0, verification_locked_until = NULL, updated_at = NOW()
         WHERE _id = ?`,
        [firstName, lastName, city, state, dob, gender, aadhaarNo, aadhaar_last4, JSON.stringify(aadhaarData), id]
      );

      await recordAadhaarAttemptCompletion({
        actorType: "expert",
        actorId: id,
        status: "completed",
        aadhaarLast4: aadhaar_last4,
        aadhaarName: parsedDetails.name || `${firstName} ${lastName}`.trim(),
        providerStatus: "SUCCESS",
        rawResponse: req.body,
      });

      return res.status(200).json({
        message: "Aadhaar data saved successfully",
        user: aadhaarData,
      });
    }

    await recordAadhaarAttemptCompletion({
      actorType: "expert",
      actorId: id,
      status: "failed",
      errorMessage: req.body?.message || req.body?.error || "Invalid callback data from Aadhaar provider",
      providerStatus: "INVALID_CALLBACK",
      rawResponse: req.body,
    });

    return res.status(400).json({ message: "Invalid callback data" });
  } catch (error) {
    console.error("❌ Webhook Processing Error:", error);
    res.status(500).json({ message: "Failed to process Aadhaar webhook" });
  }
};

export const clientAadharWebhookController = async (req, res) => {
  try {
    await ensureAadhaarVerificationSchema();
    const { id } = req.params;
    const parsedDetails = extractDigiLockerDetails(req.body);

    if ((isSuccessfulDigiLockerWebhook(req.body) || parsedDetails) && parsedDetails) {
      const clients = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [id]);
      if (!clients || clients.length === 0) {
        return res.status(404).json({ message: "Client not found" });
      }

      const client = clients[0];
      const { firstName, lastName, city, state, gender, dob, aadhaarNo, aadhaar_last4, aadhaarData } = buildAadhaarUpdatePayload(parsedDetails, client);

      await db.query(
        `UPDATE tbl_clients
         SET isVerified = TRUE, isAadharVerified = TRUE, firstName = ?, lastName = ?, city = ?, state = ?,
             dob = ?, gender = ?, aadhaarNo = ?, aadhaar_last4 = ?, aadhaarData = ?,
             verification_attempts = 0, verification_locked_until = NULL, updated_at = NOW()
         WHERE _id = ?`,
        [firstName, lastName, city, state, dob, gender, aadhaarNo, aadhaar_last4, JSON.stringify(aadhaarData), id]
      );

      await recordAadhaarAttemptCompletion({
        actorType: "client",
        actorId: id,
        status: "completed",
        aadhaarLast4: aadhaar_last4,
        aadhaarName: parsedDetails.name || `${firstName} ${lastName}`.trim(),
        providerStatus: "SUCCESS",
        rawResponse: req.body,
      });

      return res.status(200).json({
        message: "Client Aadhaar data saved successfully",
        user: aadhaarData,
      });
    }

    await recordAadhaarAttemptCompletion({
      actorType: "client",
      actorId: id,
      status: "failed",
      errorMessage: req.body?.message || req.body?.error || "Invalid callback data from Aadhaar provider",
      providerStatus: "INVALID_CALLBACK",
      rawResponse: req.body,
    });

    return res.status(400).json({ message: "Invalid callback data" });
  } catch (error) {
    console.error("Client webhook processing error:", error);
    res.status(500).json({ message: "Failed to process client Aadhaar webhook" });
  }
};

export const aadharCompleteLandingController = (req, res) => {
  const actorType = req.query.type === "client" ? "client" : "expert";
  const webRedirectUrl = actorType === "client"
    ? (process.env.IDFY_CLIENT_REDIRECT_URL || "https://app.instayaar.com/client-onboarding?modal=true")
    : (process.env.IDFY_REDIRECT_URL || "https://app.instayaar.com/account-settings?modal=true");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Identity Verification Completed - InstaYaar</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #0B0F19;
      color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 24px;
      text-align: center;
    }
    .card {
      background: #151C2C;
      border: 1px solid #2A364F;
      border-radius: 24px;
      padding: 36px 24px;
      max-width: 380px;
      width: 100%;
      box-shadow: 0 20px 40px rgba(0,0,0,0.5);
    }
    .icon {
      width: 80px;
      height: 80px;
      background: rgba(16, 185, 129, 0.15);
      border: 2px solid #10B981;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px auto;
    }
    .icon svg { width: 44px; height: 44px; color: #10B981; }
    h2 { font-size: 22px; font-weight: 700; margin-bottom: 8px; color: #FFFFFF; }
    p { font-size: 14px; color: #94A3B8; margin-bottom: 28px; line-height: 1.5; }
    .btn {
      display: block;
      background: #E11D48;
      color: #FFFFFF;
      text-decoration: none;
      font-weight: 700;
      font-size: 16px;
      padding: 14px;
      border-radius: 14px;
      margin-bottom: 12px;
      transition: background 0.2s;
    }
    .btn:active { background: #BE123C; }
    .btn-secondary {
      display: inline-block;
      color: #94A3B8;
      text-decoration: none;
      font-size: 13px;
      padding: 8px;
    }
    .loader {
      display: inline-block;
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255,255,255,0.3);
      border-radius: 50%;
      border-top-color: #FFFFFF;
      animation: spin 1s ease-in-out infinite;
      vertical-align: middle;
      margin-right: 8px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 6L9 17l-5-5"/>
      </svg>
    </div>
    <h2>Verification Complete!</h2>
    <p>Your Aadhaar identity has been verified successfully.<br>Returning to InstaYaar app...</p>
    <a href="instayaar://verification-complete" class="btn" id="returnBtn">
      <span class="loader"></span> Open InstaYaar App
    </a>
    <a href="${webRedirectUrl}" class="btn-secondary" id="webBtn">
      Continue on Web Browser
    </a>
  </div>
  <script>
    function triggerReturn() {
      // 1. Deep link to open the app directly and dismiss the in-app browser
      window.location.href = "instayaar://verification-complete";
      // 2. Try programmatic window close
      try { window.close(); } catch(e) {}
    }
    // Run immediately
    triggerReturn();
    setTimeout(triggerReturn, 250);
    setTimeout(triggerReturn, 750);
    setTimeout(triggerReturn, 1500);
  </script>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html");
  return res.status(200).send(html);
};

function toTitleCase(name) {
  return name
    ?.toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
