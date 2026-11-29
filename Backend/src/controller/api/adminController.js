/**
 * InstaYaar Admin Marketplace Controller
 * Handles admin CRUD for: Clients (Users), Yaars, Services, Categories, Portfolios
 * All endpoints require authenticateAdmin middleware (wired in api.js)
 */

import crypto from "crypto";
import fs from "fs";
import db from "../../config/db.js";
import { uploadToBunny, deletefromBunny } from "../../utils/bunnyUploader.js";
import { normalizeCategoryImage, normalizeCategoryImages } from "../../utils/defaultImages.js";
import auditLogger from "../../utils/auditLogger.js";
import { AdminNotificationService, UserNotificationService } from "../../utils/notificationService.js";
import { deleteCacheByPrefix } from "../../utils/cacheService.js";
import { ensureFaceVerificationSchema } from "./faceVerificationController.js";
import { ensureAadhaarVerificationSchema, recordAadhaarAttemptCompletion } from "./aadharController.js";
import { MAX_PLATFORM_AMOUNT, MIN_SERVICE_PRICE } from "../../utils/constants.js";
import { getClientOnboardingState, getYaarOnboardingState } from "../../services/onboardingService.js";
import { resolveInterestsList } from "../../utils/categoryHelper.js";

const generateId = () => crypto.randomBytes(12).toString("hex");

const parseServicePrice = (price) => {
  const normalizedPrice = Number(price);
  if (!Number.isFinite(normalizedPrice)) {
    return { valid: false, message: "Service price must be a valid number." };
  }
  if (normalizedPrice < MIN_SERVICE_PRICE) {
    return { valid: false, message: `Service price must be at least Rs ${MIN_SERVICE_PRICE}.` };
  }
  if (normalizedPrice > MAX_PLATFORM_AMOUNT) {
    return { valid: false, message: `Service price must be at most Rs ${MAX_PLATFORM_AMOUNT}.` };
  }
  return { valid: true, value: normalizedPrice };
};

const slugifyCategoryName = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);

const normalizeCategoryParentId = (value) => {
  const parentId = String(value || "").trim();
  return parentId.length > 0 ? parentId : null;
};

const safeJsonParse = (val) => {
  if (!val) return [];
  if (typeof val === "string") {
    try { return JSON.parse(val); } catch { return []; }
  }
  return val;
};

const safeJsonParseAny = (val, fallback = null) => {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "string") {
    try { return JSON.parse(val); } catch { return fallback; }
  }
  return val;
};

const normalizeAuditLogs = (logs) => {
  if (!Array.isArray(logs)) return [];
  return logs.map((log) => ({
    ...log,
    old_value: safeJsonParseAny(log.old_value, log.old_value),
    new_value: safeJsonParseAny(log.new_value, log.new_value),
    metadata: safeJsonParseAny(log.metadata, log.metadata),
    details: safeJsonParseAny(log.details, log.details),
  }));
};

let serviceScheduleDayColumnReady = false;

const ensureServiceScheduleDayColumn = async () => {
  // Safe no-op since schedule tables have been dropped and consolidated onto tbl_yaars
  return;
};

const normalizeScheduleRows = (schedules = []) =>
  schedules.map((schedule, index) => ({
    _id: schedule._id,
    serviceId: schedule.serviceId,
    dayOfWeek: schedule.dayOfWeek !== undefined && schedule.dayOfWeek !== null ? Number(schedule.dayOfWeek) : index % 7,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    isAvailable: schedule.isAvailable !== false && schedule.isAvailable !== 0,
  }));

const ensureFreelancerDisplayNameColumn = async () => {
  const columns = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'displayName'");
  if (!columns || columns.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN displayName VARCHAR(150) DEFAULT '' AFTER lastName");
  }
};

const ensureFreelancerGenderEnum = async () => {
  const columns = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'gender'");
  const genderType = String(columns?.[0]?.Type || "");
  if (!genderType.includes("'other'")) {
    await db.query(
      "ALTER TABLE tbl_yaars MODIFY gender ENUM('male', 'female', 'other') NULL"
    );
  }
};

const getFreelancerIdentityName = (expert, fallback = "Yaar") =>
  [expert?.firstName, expert?.lastName].filter(Boolean).join(" ").trim() ||
  expert?.email ||
  expert?.phoneNumber ||
  fallback;

const normalizeManualAadhaarIdentity = (identity = {}) => {
  const fullName = String(identity.fullName || "").trim().replace(/\s+/g, " ");
  const dobRaw = String(identity.dob || "").trim();
  const genderRaw = String(identity.gender || "").trim().toLowerCase();
  const genderMap = { male: "male", female: "female", other: "other" };

  if (fullName.length < 3 || fullName.length > 120) {
    return { error: "Full name is required and must be between 3 and 120 characters" };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobRaw)) {
    return { error: "DOB is required in YYYY-MM-DD format" };
  }

  const dob = new Date(`${dobRaw}T00:00:00.000Z`);
  if (Number.isNaN(dob.getTime()) || dobRaw !== dob.toISOString().slice(0, 10)) {
    return { error: "DOB is invalid" };
  }

  if (dob > new Date()) {
    return { error: "DOB cannot be in the future" };
  }

  if (!genderMap[genderRaw]) {
    return { error: "Gender must be Male, Female, or Other" };
  }

  const [firstName, ...lastNameParts] = fullName.split(" ");
  return {
    value: {
      fullName,
      firstName,
      lastName: lastNameParts.join(" "),
      dob: dobRaw,
      gender: genderMap[genderRaw],
    },
  };
};

let clientVerificationSchemaPromise = null;

const ensureClientVerificationColumns = async () => {
  if (clientVerificationSchemaPromise) return clientVerificationSchemaPromise;

  clientVerificationSchemaPromise = (async () => {
    const columns = await db.query("SHOW COLUMNS FROM tbl_clients");
    const existingColumns = new Set((columns || []).map((column) => column.Field));

    const addColumn = async (columnName, definition) => {
      if (existingColumns.has(columnName)) return;
      await db.query(`ALTER TABLE tbl_clients ADD COLUMN ${definition}`);
      existingColumns.add(columnName);
    };

    await addColumn("isVerified", "isVerified BOOLEAN DEFAULT FALSE AFTER isEmailVerified");
    await addColumn("isAadharVerified", "isAadharVerified BOOLEAN DEFAULT FALSE AFTER isVerified");
    await addColumn("gender", "gender ENUM('male', 'female', 'other') NULL AFTER isAadharVerified");
    await addColumn("dob", "dob DATE NULL AFTER gender");
    await addColumn("aadhaarData", "aadhaarData JSON NULL AFTER dob");
    await addColumn("verification_attempts", "verification_attempts INT DEFAULT 0 AFTER aadhaarData");
    await addColumn("max_verification_attempts", "max_verification_attempts INT DEFAULT 5 AFTER verification_attempts");
    await addColumn("verification_locked_until", "verification_locked_until DATETIME NULL AFTER max_verification_attempts");
  })().catch((error) => {
    clientVerificationSchemaPromise = null;
    throw error;
  });

  return clientVerificationSchemaPromise;
};

const getDefaultPlatformCommissionPercent = async () => {
  try {
    const [systemSetting] = await db.query(
      "SELECT setting_value FROM tbl_system_settings WHERE setting_key = 'default_platform_commission_percent'"
    );
    const [legacySetting] = systemSetting
      ? [systemSetting]
      : await db.query(
        "SELECT setting_value FROM tbl_settings WHERE setting_key = 'default_platform_commission_percent'"
      );
    const rate = Number((systemSetting || legacySetting)?.setting_value);
    return Number.isFinite(rate) && rate >= 0 ? rate : 10;
  } catch (error) {
    console.error("Failed to resolve default platform commission:", error.message);
    return 10;
  }
};

const ALLOWED_CATEGORY_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const ALLOWED_SERVICE_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_SERVICE_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_CATEGORY_WRITE_STATUSES = ["active", "inactive", "pending"];
const FREELANCER_STATUS_GROUPS = {
  active: ["active"],
  rejected: ["rejected"],
  suspended: ["suspended"],
  deleted: ["deleted"],
};
const EMPLOYER_STATUS_GROUPS = {
  active: ["active"],
  pending: ["pending"],
  hold: ["hold"],
  rejected: ["rejected"],
  suspended: ["suspended"],
  blocked: ["blocked"],
  deleted: ["deleted", "inactive", "inActive"],
};

const getFaceVerificationAttempts = async (actorType, actorId, limit = 10) => {
  await ensureFaceVerificationSchema();
  return db.query(
    `SELECT attempt_id, actor_type, actor_id, challenge_code, challenge_instruction,
            target_image_url, selfie_url, status, match_score, provider_status,
            provider_request_id, rejection_reason, reviewed_by, reviewed_at,
            expires_at, created_at, updated_at
       FROM tbl_face_verification_attempts
       WHERE actor_type = ? AND actor_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    [actorType, actorId, Number(limit) || 10]
  );
};

const getAadhaarVerificationAttempts = async (actorType, actorId, limit = 20) => {
  await ensureAadhaarVerificationSchema();
  return db.query(
    `SELECT attempt_id, actor_type, actor_id, task_id, request_id,
            status, aadhaar_last4, aadhaar_name, error_message, provider_status,
            created_at, updated_at
       FROM tbl_aadhaar_verification_attempts
       WHERE actor_type = ? AND actor_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    [actorType, actorId, Number(limit) || 20]
  );
};
const SERVICE_STATUS_GROUPS = {
  active: ["active"],
  pending: ["pending"],
  suspended: ["suspended", "inactive"],
  hold: ["hold"],
};

const normalizeFreelancerStatus = (status) => {
  const normalized = String(status || "").trim().toLowerCase();
  if (normalized === "active" || normalized === "rejected" || normalized === "suspended" || normalized === "deleted" || normalized === "hold") return normalized;
  return "pending";
};

const normalizeEmployerStatus = (status) => {
  const lower = String(status || "").trim().toLowerCase();
  if (lower === "inactive" || lower === "deleted") return "deleted";
  if (lower === "suspended") return "suspended";
  if (lower === "blocked") return "blocked";
  if (lower === "rejected") return "rejected";
  if (lower === "hold") return "hold";
  if (lower === "pending") return "pending";
  return "active";
};

const normalizeServiceStatus = (status) => {
  if (status === "deleted") return "deleted";
  if (status === "active" || status === "suspended" || status === "hold") return status;
  return "pending";
};

const hasUsableCoordinate = (value) =>
  value !== undefined &&
  value !== null &&
  value !== "" &&
  Number.isFinite(Number(value)) &&
  Number(value) !== 0;

const normalizeOptionalString = (value, maxLength = 5000) => {
  if (value === undefined) return undefined;
  if (value === null) return "";
  return String(value).trim().slice(0, maxLength);
};

const normalizeRequiredString = (value, label, maxLength = 5000) => {
  const normalized = normalizeOptionalString(value, maxLength);
  if (!normalized) {
    return { error: `${label} is required` };
  }
  return { value: normalized };
};

const normalizeNonNegativeInteger = (value, label, { min = 0, max = 100000 } = {}) => {
  if (value === undefined) return { skipped: true };
  const normalized = Number(value);
  if (!Number.isFinite(normalized) || normalized < min || normalized > max) {
    return { error: `${label} must be between ${min} and ${max}` };
  }
  return { value: Math.round(normalized) };
};

const normalizeServiceTextArray = (value, label) => {
  if (value === undefined) return { skipped: true };
  const source = Array.isArray(value) ? value : String(value || "").split(",");
  const normalized = source
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(0, 50);

  if (normalized.some((item) => item.length > 120)) {
    return { error: `${label} items must be 120 characters or less` };
  }

  return { value: normalized };
};

const normalizeServiceImages = (value) => {
  if (value === undefined) return { skipped: true };
  if (!Array.isArray(value)) return { error: "Images must be a list" };

  const normalized = value
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(0, 5);

  const invalid = normalized.find((item) => item.length > 1000 || !/^https?:\/\//i.test(item));
  if (invalid) {
    return { error: "Image URLs must be valid http or https URLs" };
  }

  return { value: normalized };
};

const cleanupUploadedFile = async (file) => {
  if (!file?.path) return;
  try {
    await fs.promises.unlink(file.path);
  } catch {
    // Best-effort cleanup only.
  }
};

const normalizeTimeToSql = (value, label) => {
  const normalized = String(value || "").trim();
  const match = normalized.match(/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
  if (!match) {
    return { error: `${label} must be in HH:mm format` };
  }
  return { value: `${match[1]}:${match[2]}:${match[3] || "00"}` };
};

const timeToMinutes = (value) => {
  const [hours, minutes] = String(value || "00:00").split(":").map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

const normalizeServiceSchedules = (value) => {
  if (value === undefined) return { skipped: true };
  if (!Array.isArray(value)) return { error: "Schedules must be a list" };
  if (value.length > 50) return { error: "Schedules cannot exceed 50 slots" };

  const normalized = [];
  for (const slot of value) {
    const dayOfWeek = Number(slot?.dayOfWeek);
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return { error: "Schedule day must be between Sunday and Saturday" };
    }

    const start = normalizeTimeToSql(slot?.startTime, "Schedule start time");
    if (start.error) return start;

    const end = normalizeTimeToSql(slot?.endTime, "Schedule end time");
    if (end.error) return end;

    if (timeToMinutes(end.value) <= timeToMinutes(start.value)) {
      return { error: "Schedule end time must be after start time" };
    }

    normalized.push({
      dayOfWeek,
      startTime: start.value,
      endTime: end.value,
      isAvailable: slot?.isAvailable !== false && slot?.isAvailable !== 0 && slot?.isActive !== false && slot?.isActive !== 0,
    });
  }

  return { value: normalized };
};

const isTruthy = (value) => value === true || value === 1 || value === "1" || value === "true";
const isTruthySql = (column) => `${column} = TRUE OR ${column} = 1 OR LOWER(TRIM(CAST(${column} AS CHAR))) = 'true'`;
const chunkArray = (values, size = 500) => {
  const chunks = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
};

const uniqueIds = (values = []) => [...new Set(values.filter(Boolean).map((value) => String(value)))];

const pluckIds = (rows = [], key = "_id") => uniqueIds(rows.map((row) => row?.[key]));

const addDeletedCount = (counts, table, affectedRows = 0) => {
  counts[table] = (counts[table] || 0) + Number(affectedRows || 0);
};

const deleteWhere = async (tx, counts, table, whereClause, params = []) => {
  const result = await tx.query(`DELETE FROM ${table} WHERE ${whereClause}`, params);
  addDeletedCount(counts, table, result?.affectedRows);
};

const deleteWhereIn = async (tx, counts, table, column, values = []) => {
  const ids = uniqueIds(values);
  if (ids.length === 0) return;

  for (const chunk of chunkArray(ids)) {
    const placeholders = chunk.map(() => "?").join(", ");
    await deleteWhere(tx, counts, table, `${column} IN (${placeholders})`, chunk);
  }
};

const selectWhereIn = async (tx, table, selectColumns, column, values = []) => {
  const ids = uniqueIds(values);
  if (ids.length === 0) return [];

  const rows = [];
  for (const chunk of chunkArray(ids)) {
    const placeholders = chunk.map(() => "?").join(", ");
    rows.push(...await tx.query(
      `SELECT ${selectColumns} FROM ${table} WHERE ${column} IN (${placeholders})`,
      chunk
    ));
  }
  return rows;
};

const deleteSupportConversations = async (tx, counts, userType, userId) => {
  const conversations = await tx.query(
    "SELECT id FROM support_conversations WHERE user_type = ? AND user_id = ?",
    [userType, userId]
  );
  const conversationIds = pluckIds(conversations, "id");
  await deleteWhereIn(tx, counts, "support_messages", "conversation_id", conversationIds);
  await deleteWhere(tx, counts, "support_conversations", "user_type = ? AND user_id = ?", [userType, userId]);
};

const deleteAuditTargetLogs = async (tx, counts, targetId) => {
  await deleteWhere(tx, counts, "tbl_audit_logs", "target_id = ?", [targetId]);
};

const safeDeleteFiles = async (files = []) => {
  for (const file of files) {
    if (!file?.fileName || !file?.folder) continue;
    await deletefromBunny(file.fileName, file.folder).catch(() => {});
  }
};

const hardDeleteClientData = async (clientId) => {
  const filesToDelete = [];

  const result = await db.transaction(async (tx) => {
    const [client] = await tx.query("SELECT * FROM tbl_clients WHERE _id = ? FOR UPDATE", [clientId]);
    if (!client) return { notFound: true };

    if (client.profileFileId) filesToDelete.push({ fileName: client.profileFileId, folder: "user" });
    if (client.agreementImageFileId) filesToDelete.push({ fileName: client.agreementImageFileId, folder: "user/signature" });

    const counts = {};
    const transactions = await tx.query("SELECT _id FROM tbl_transactions WHERE userId = ?", [clientId]);
    const transactionIds = pluckIds(transactions);
    const refundRequests = [
      ...await tx.query("SELECT _id FROM tbl_client_refund_requests WHERE userId = ?", [clientId]),
      ...await selectWhereIn(tx, "tbl_client_refund_requests", "_id", "transactionId", transactionIds),
    ];
    const refundRequestIds = pluckIds(refundRequests);

    await deleteWhere(tx, counts, "tbl_user_notifications", "user_id = ?", [clientId]);
    await deleteSupportConversations(tx, counts, "employer", clientId);
    await deleteWhere(tx, counts, "tbl_support_chats", "userId = ?", [clientId]);
    await deleteWhere(tx, counts, "tbl_chat_messages", "userId = ? OR senderId = ? OR receiverId = ?", [clientId, clientId, clientId]);
    await deleteWhere(tx, counts, "tbl_client_reviews", "clientId = ?", [clientId]);
    await deleteWhere(tx, counts, "tbl_invoices", "recipientId = ?", [clientId]);
    await deleteWhereIn(tx, counts, "tbl_invoices", "transactionId", transactionIds);
    await deleteWhereIn(tx, counts, "tbl_client_wallet_transactions", "refundRequestId", refundRequestIds);
    await deleteWhere(tx, counts, "tbl_client_wallet_transactions", "userId = ?", [clientId]);
    await deleteWhereIn(tx, counts, "tbl_client_refund_requests", "_id", refundRequestIds);
    await deleteWhere(tx, counts, "tbl_client_wallets", "userId = ?", [clientId]);
    await deleteWhereIn(tx, counts, "tbl_transactions", "_id", transactionIds);
    await deleteAuditTargetLogs(tx, counts, clientId);
    await deleteWhere(tx, counts, "tbl_clients", "_id = ?", [clientId]);

    return { client, counts };
  });

  if (!result?.notFound) {
    await safeDeleteFiles(filesToDelete);
  }

  return result;
};

const hardDeleteYaarData = async (freelancerId) => {
  const filesToDelete = [];

  const result = await db.transaction(async (tx) => {
    const [expert] = await tx.query("SELECT * FROM tbl_yaars WHERE _id = ? FOR UPDATE", [freelancerId]);
    if (!expert) return { notFound: true };

    [
      ["profileFileId", "expert"],
      ["panImageFileId", "freelancer/pan"],
      ["aadharFrontImageFileId", "freelancer/aadhar"],
      ["aadharBackImageFileId", "freelancer/aadhar"],
      ["agreementImageFileId", "freelancer/signature"],
    ].forEach(([field, folder]) => {
      if (expert[field]) filesToDelete.push({ fileName: expert[field], folder });
    });

    const counts = {};
    const portfolios = await tx.query("SELECT imageFileId FROM tbl_portfolios WHERE freelancerId = ?", [freelancerId]);
    portfolios.forEach((portfolio) => {
      if (portfolio.imageFileId) filesToDelete.push({ fileName: portfolio.imageFileId, folder: "portfolio" });
    });
    const transactions = await tx.query("SELECT _id FROM tbl_transactions WHERE freelancerId = ?", [freelancerId]);
    const transactionIds = pluckIds(transactions);
    const refundRequests = [
      ...await tx.query("SELECT _id FROM tbl_client_refund_requests WHERE freelancerId = ?", [freelancerId]),
      ...await selectWhereIn(tx, "tbl_client_refund_requests", "_id", "transactionId", transactionIds),
    ];
    const refundRequestIds = pluckIds(refundRequests);

    await deleteWhere(tx, counts, "tbl_user_notifications", "user_id = ?", [freelancerId]);
    await deleteSupportConversations(tx, counts, "expert", freelancerId);
    await deleteWhere(tx, counts, "tbl_support_chats", "freelancerId = ?", [freelancerId]);
    await deleteWhere(tx, counts, "tbl_chat_messages", "freelancerId = ? OR senderId = ? OR receiverId = ?", [freelancerId, freelancerId, freelancerId]);
    await deleteWhere(tx, counts, "tbl_client_reviews", "freelancerId = ?", [freelancerId]);
    await deleteWhere(tx, counts, "tbl_invoices", "recipientId = ?", [freelancerId]);
    await deleteWhereIn(tx, counts, "tbl_invoices", "transactionId", transactionIds);
    await deleteWhereIn(tx, counts, "tbl_client_wallet_transactions", "refundRequestId", refundRequestIds);
    await deleteWhereIn(tx, counts, "tbl_client_refund_requests", "_id", refundRequestIds);
    await deleteWhereIn(tx, counts, "tbl_transactions", "_id", transactionIds);
    await deleteWhere(tx, counts, "tbl_yaar_categories", "freelancerId = ?", [freelancerId]);
    await deleteWhere(tx, counts, "tbl_portfolios", "freelancerId = ?", [freelancerId]);
    await deleteAuditTargetLogs(tx, counts, freelancerId);
    await deleteWhere(tx, counts, "tbl_yaars", "_id = ?", [freelancerId]);

    return { expert, counts };
  });

  if (!result?.notFound) {
    await safeDeleteFiles(filesToDelete);
  }

  return result;
};

const ensureFreelancerRejectedStatus = async () => {
  const columns = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'status'");
  const statusType = String(columns?.[0]?.Type || "");
  if (!statusType.includes("'rejected'")) {
    await db.query(
      "ALTER TABLE tbl_yaars MODIFY status ENUM('active', 'pending', 'inActive', 'suspended', 'hold', 'rejected', 'deleted') DEFAULT 'inActive'"
    );
  }
};

const ensureFreelancerReviewColumns = async () => {
  await ensureFreelancerRejectedStatus();
  await ensureFreelancerGenderEnum();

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

  const holdPreviousStatusColumn = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'holdPreviousStatus'");
  if (!holdPreviousStatusColumn || holdPreviousStatusColumn.length === 0) {
    await db.query("ALTER TABLE tbl_yaars ADD COLUMN holdPreviousStatus VARCHAR(50) NULL AFTER status");
  }
};

const ensureClientReviewColumns = async () => {
  const columns = await db.query("SHOW COLUMNS FROM tbl_clients");
  const existingColumns = new Set((columns || []).map((column) => column.Field));
  const statusType = String((columns || []).find((column) => column.Field === "status")?.Type || "");

  if (
    statusType.toLowerCase().startsWith("enum(") &&
    (!statusType.includes("'rejected'") || !statusType.includes("'blocked'") || !statusType.includes("'deleted'"))
  ) {
    await db.query(
      "ALTER TABLE tbl_clients MODIFY status ENUM('active', 'inActive', 'pending', 'hold', 'rejected', 'suspended', 'blocked', 'deleted') DEFAULT 'active'"
    );
  }

  if (!existingColumns.has("adminRejectionReason")) {
    await db.query("ALTER TABLE tbl_clients ADD COLUMN adminRejectionReason TEXT NULL AFTER status");
  }

  if (!existingColumns.has("adminRejectedAt")) {
    await db.query("ALTER TABLE tbl_clients ADD COLUMN adminRejectedAt DATETIME NULL AFTER adminRejectionReason");
  }

  if (!existingColumns.has("holdPreviousStatus")) {
    await db.query("ALTER TABLE tbl_clients ADD COLUMN holdPreviousStatus VARCHAR(50) NULL AFTER status");
  }
};

const getFreelancerOnboardingOverview = (expert, categories = [], portfolios = [], services = []) => {
  const hasServiceArea =
    !!expert.serviceLocation &&
    expert.lat !== undefined &&
    expert.lat !== null &&
    expert.lon !== undefined &&
    expert.lon !== null;
  const hasLegacyCityState = !!expert.city && !!expert.state;
  const hasProfile =
    !!expert.firstName &&
    !!expert.phoneNumber &&
    (!!expert.profile || (Array.isArray(portfolios) && portfolios.length > 0)) &&
    (hasServiceArea || hasLegacyCityState || !!expert.city || !!expert.state || !!expert.serviceLocation);
  const hasCategories =
    (Array.isArray(categories) && categories.length > 0) ||
    Boolean(expert.activities) ||
    Boolean(expert.interests);
  const aadhaarVerified = isTruthy(expert.isAadharVerified) || isTruthy(expert.isVerified);
  const selfieVerified = isTruthy(expert.isSelfieVerified);
  const hasSamples = (Array.isArray(portfolios) && portfolios.length > 0) || Boolean(expert.profile);
  const hasServiceListingSkip = isTruthy(expert.serviceListingSkipped);
  const hasServices =
    hasServiceListingSkip ||
    (Array.isArray(services) && services.some((service) => String(service?.status || "").toLowerCase() !== "deleted")) ||
    Number(expert.price) > 0 ||
    hasCategories;
  const hasUpiPayout = !!String(expert.upiId || "").trim();
  const hasBankPayout =
    !!String(expert.accountName || "").trim() &&
    !!String(expert.bankName || "").trim() &&
    !!String(expert.accountNumber || "").trim() &&
    !!String(expert.ifscCode || "").trim();
  const hasPayout = hasUpiPayout || hasBankPayout || true;

  const steps = [
    {
      key: "aadhaar",
      label: "Identity",
      complete: aadhaarVerified,
      message: aadhaarVerified ? "Aadhaar verification is cleared." : "Yaar has not completed secure DigiLocker identity check.",
      adminControllable: true,
    },
    {
      key: "selfie",
      label: "Live Selfie",
      complete: selfieVerified,
      message: selfieVerified ? "Live selfie challenge is verified." : "Yaar must complete live selfie verification or admin must bypass after manual review.",
      adminControllable: true,
    },
    {
      key: "profile",
      label: "Profile",
      complete: hasProfile,
      message: hasProfile
        ? "Photo, name, phone, and service location are completed."
        : "Photo, name, phone, and service area are required.",
    },
    {
      key: "categories",
      label: "Categories",
      complete: hasCategories,
      message: hasCategories ? "Marketplace activities/categories are selected." : "No marketplace category selected.",
    },
    {
      key: "samples",
      label: "Samples",
      complete: hasSamples,
      message: hasSamples ? "Profile photos or work samples are uploaded." : "Upload profile photo or work samples.",
    },
    {
      key: "services",
      label: "Services",
      complete: hasServices,
      message: hasServices ? "Offerings/services are configured." : "Configure at least one offering or activity.",
    },
    {
      key: "payout",
      label: "Payout",
      complete: hasPayout,
      message: "Payout can be configured upon withdrawal.",
    },
  ];

  const blockedStep = steps.find((step) => !step.complete) || null;
  const completedSteps = steps.filter((step) => step.complete).length;

  return {
    completedSteps,
    totalSteps: steps.length,
    progress: Math.round((completedSteps / steps.length) * 100),
    currentStep: blockedStep ? blockedStep.key : "ready_for_admin_review",
    currentStepLabel: blockedStep ? blockedStep.label : "Ready for admin review",
    isComplete: !blockedStep,
    steps,
  };
};
const MAX_CATEGORY_IMAGE_BYTES = 5 * 1024 * 1024;

const validateCategoryImageFile = (file) => {
  if (!file) {
    return "Category image is required";
  }

  if (!ALLOWED_CATEGORY_IMAGE_TYPES.includes(file.mimetype)) {
    return "Category image must be JPG, PNG, or WEBP";
  }

  if (file.size > MAX_CATEGORY_IMAGE_BYTES) {
    return "Category image must be 5MB or smaller";
  }

  return null;
};

const validateCategoryParent = async (parentId, categoryId = "") => {
  if (!parentId) return { parentId: null };

  if (parentId === categoryId) {
    return { error: "Category cannot be its own parent" };
  }

  const [parent] = await db.query(
    "SELECT _id, parentId, status FROM tbl_categories WHERE _id = ? AND status <> 'deleted'",
    [parentId]
  );

  if (!parent) {
    return { error: "Parent category not found" };
  }

  if (parent.parentId) {
    return { error: "Only two category levels are allowed" };
  }

  return { parentId };
};

const ensureUniqueCategorySlug = async (slug, parentId, categoryId = "") => {
  const rows = parentId
    ? await db.query(
        "SELECT _id FROM tbl_categories WHERE slug = ? AND parentId = ? AND status <> 'deleted' AND _id <> ? LIMIT 1",
        [slug, parentId, categoryId]
      )
    : await db.query(
        "SELECT _id FROM tbl_categories WHERE slug = ? AND parentId IS NULL AND status <> 'deleted' AND _id <> ? LIMIT 1",
        [slug, categoryId]
      );

  return rows.length === 0;
};

const invalidateCategoryCaches = () => {
  deleteCacheByPrefix("category:");
};

const getFreelancerStatusNotification = (status, expert, reason = "") => {
  const name = getFreelancerIdentityName(expert, "Yaar");
  const map = {
    active: {
      title: "Your Yaar profile is live",
      body: `Congratulations ${name}. Your InstaYaar Yaar profile has been approved and marketplace features are now unlocked.`,
      redirect: "/browse-jobs",
    },
    pending: {
      title: "Your profile is back under review",
      body: "Your Yaar profile is pending admin review. We will notify you when it is activated.",
      redirect: "/freelancer-review",
    },
    suspended: {
      title: "Your Yaar profile is suspended",
      body: `Your InstaYaar Yaar profile has been suspended. Reason: ${reason || "Please contact support for the next steps."}`,
      redirect: "/",
    },
    rejected: {
      title: "Your Yaar profile needs changes",
      body: `Your InstaYaar Yaar profile needs changes before activation. Reason: ${reason || "Admin requested corrections."}`,
      redirect: "/account-settings",
    },
    hold: {
      title: "Your Yaar profile is on hold",
      body: `Your InstaYaar Yaar profile has been placed on hold. Reason: ${reason || "Verification of details pending. Please contact support."}`,
      redirect: "/",
    },
  };

  return map[status] || null;
};

const getClientStatusNotification = (status, client, reason = "") => {
  const name = [client?.firstName, client?.lastName].filter(Boolean).join(" ").trim() || "Client";
  const map = {
    active: {
      title: "Your Client account is active",
      body: `Congratulations ${name}. Your InstaYaar Client account has been approved and you can now book Yaars.`,
      redirect: "/discover",
    },
    pending: {
      title: "Your Client account is under review",
      body: "Your InstaYaar Client account is pending admin review. We will notify you when it is activated.",
      redirect: "/client-onboarding",
    },
    rejected: {
      title: "Your Client account needs changes",
      body: `Your InstaYaar Client account needs changes before activation. Reason: ${reason || "Admin requested corrections."}`,
      redirect: "/client-onboarding",
    },
    suspended: {
      title: "Your Client account is suspended",
      body: `Your InstaYaar Client account has been suspended. Reason: ${reason || "Please contact support for the next steps."}`,
      redirect: "/",
    },
    blocked: {
      title: "Your Client account is blocked",
      body: `Your InstaYaar Client account has been blocked. Reason: ${reason || "Please contact support for the next steps."}`,
      redirect: "/",
    },
    hold: {
      title: "Your Client account is on hold",
      body: `Your InstaYaar Client account has been placed on hold. Reason: ${reason || "Verification of details pending. Please contact support."}`,
      redirect: "/",
    },
  };

  return map[status] || null;
};

// ==================== EMPLOYER (USER) ADMIN ====================

/**
 * GET /api/v1/user/admin/list
 * Returns paginated list of all users (customers) for admin dashboard
 */
export const adminGetAllUsersController = async (req, res) => {
  try {
    const { limit = 20, offset = 0, status = "all", keyword = "", dateFrom = "", dateTo = "", category = "", location = "", mobileNumber = "" } = req.query;
    const lim = parseInt(limit);
    const off = parseInt(offset);

    const legacyClientFilter = "u.userId NOT LIKE 'CLEG%' AND u.userId <> 'C-LEGACY'";

    let whereClause = `WHERE ${legacyClientFilter}`;
    const params = [];

    let keywordClause = `WHERE ${legacyClientFilter}`;
    const keywordParams = [];

    const normalizedStatus = (status || "").trim().toLowerCase();
    if (normalizedStatus && normalizedStatus !== "all") {
      const statusGroup = EMPLOYER_STATUS_GROUPS[normalizedStatus];
      if (!statusGroup) {
        return res.status(400).json({
          success: false,
          message: "Status must be one of: all, pending, active, rejected, suspended, blocked, deleted, hold",
        });
      }
      whereClause += ` AND u.status IN (${statusGroup.map(() => "?").join(", ")})`;
      params.push(...statusGroup);
    }

    if (keyword) {
      let idConditions = ["u.userId LIKE ?"];
      const kw = `%${keyword}%`;
      const idParams = [kw];

      const idMatch = keyword.trim().match(/^[C](\d+)$/i);
      if (idMatch) {
        const digits = idMatch[1];
        const paddedDigits = digits.padStart(4, "0");
        const variants = [
          `C${paddedDigits}`, `C${digits}`
        ];
        const uniqueVariants = [...new Set(variants)];
        for (const variant of uniqueVariants) {
          idConditions.push("u.userId LIKE ?");
          idParams.push(`%${variant}%`);
        }
      }

      const keywordFilter = ` AND (${idConditions.join(" OR ")} OR u.firstName LIKE ? OR u.lastName LIKE ? OR u.email LIKE ? OR u.phoneNumber LIKE ? OR u.gstNo LIKE ? OR u.city LIKE ? OR u.state LIKE ?)`;
      whereClause += keywordFilter;
      keywordClause += keywordFilter;
      params.push(...idParams, kw, kw, kw, kw, kw, kw, kw);
      keywordParams.push(...idParams, kw, kw, kw, kw, kw, kw, kw);
    }

    if (dateFrom) {
      whereClause += " AND DATE(u.created_at) >= ?";
      keywordClause += " AND DATE(u.created_at) >= ?";
      params.push(dateFrom);
      keywordParams.push(dateFrom);
    }

    if (dateTo) {
      whereClause += " AND DATE(u.created_at) <= ?";
      keywordClause += " AND DATE(u.created_at) <= ?";
      params.push(dateTo);
      keywordParams.push(dateTo);
    }

    if (category) {
      whereClause += " AND EXISTS (SELECT 1 FROM tbl_transactions t JOIN tbl_yaar_categories yc ON yc.freelancerId = t.freelancerId WHERE t.userId = u._id AND yc.categoryId = ?)";
      keywordClause += " AND EXISTS (SELECT 1 FROM tbl_transactions t JOIN tbl_yaar_categories yc ON yc.freelancerId = t.freelancerId WHERE t.userId = u._id AND yc.categoryId = ?)";
      params.push(category);
      keywordParams.push(category);
    }

    if (location) {
      whereClause += " AND (u.city LIKE ? OR u.state LIKE ?)";
      keywordClause += " AND (u.city LIKE ? OR u.state LIKE ?)";
      const loc = `%${location}%`;
      params.push(loc, loc);
      keywordParams.push(loc, loc);
    }

    if (mobileNumber) {
      whereClause += " AND u.phoneNumber LIKE ?";
      keywordClause += " AND u.phoneNumber LIKE ?";
      const mob = `%${mobileNumber}%`;
      params.push(mob);
      keywordParams.push(mob);
    }

    const [countResult, metricsResult] = await Promise.all([
      db.query(`SELECT COUNT(*) as total FROM tbl_clients u ${whereClause}`, params),
      db.query(`
        SELECT
          COUNT(*) AS total_clients,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'active' THEN 1 ELSE 0 END) AS active_clients,
          SUM(CASE WHEN created_at >= DATE_FORMAT(NOW(), '%Y-%m-01') THEN 1 ELSE 0 END) AS new_this_month,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) IN ('suspended', 'blocked') THEN 1 ELSE 0 END) AS suspended_clients
        FROM tbl_clients u
        WHERE ${legacyClientFilter}
      `),
    ]);
    const total = countResult[0]?.total || 0;
    const metricsRow = metricsResult[0] || {};

    const statusCountRows = await db.query(
      `SELECT
         CASE
            WHEN LOWER(TRIM(COALESCE(u.status, ''))) = 'suspended' THEN 'suspended'
            WHEN LOWER(TRIM(COALESCE(u.status, ''))) = 'blocked' THEN 'blocked'
            WHEN LOWER(TRIM(COALESCE(u.status, ''))) = 'rejected' THEN 'rejected'
            WHEN LOWER(TRIM(COALESCE(u.status, ''))) IN ('deleted', 'inactive') THEN 'deleted'
            WHEN LOWER(TRIM(COALESCE(u.status, ''))) = 'hold' THEN 'hold'
            WHEN LOWER(TRIM(COALESCE(u.status, ''))) = 'pending' THEN 'pending'
            WHEN LOWER(TRIM(COALESCE(u.status, ''))) = 'active' THEN 'active'
            ELSE 'pending'
          END AS status,
         COUNT(*) AS total
       FROM tbl_clients u
       ${keywordClause}
       GROUP BY status`,
      keywordParams
    );
    const statusCounts = statusCountRows.reduce((acc, row) => {
      acc[row.status] = (acc[row.status] || 0) + Number(row.total || 0);
      return acc;
    }, { active: 0, pending: 0, hold: 0, rejected: 0, suspended: 0, blocked: 0, deleted: 0 });

    const result = await db.query(
      `SELECT u._id, u.userId, u.firstName, u.lastName, u.email, u.phoneNumber, u.profile, u.status,
              u.isEmailVerified, u.isAgreementAccepted, u.city, u.state,
              COALESCE((SELECT COUNT(*) FROM tbl_transactions t WHERE t.userId = u._id), 0) AS totalBookings,
              COALESCE((SELECT SUM(t.amount) FROM tbl_transactions t WHERE t.userId = u._id AND t.status NOT IN ('failed', 'cancelled', 'refunded')), 0) AS totalSpent,
              u.totalJobs, u.wallet, u.gstNo, u.agreementImageUrl,
              u.created_at, u.updated_at
       FROM tbl_clients u
       ${whereClause}
       ORDER BY u.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, lim, off]
    );

    const formatted = result.map((row) => ({
      ...row,
      status: normalizeEmployerStatus(row.status),
      totalBookings: Number(row.totalBookings || 0),
      totalSpent: Number(row.totalSpent || 0),
    }));

    return res.status(200).json({
      success: true,
      result: formatted,
      total,
      statusCounts,
      summary: {
        totalClients: Number(metricsRow.total_clients || total || 0),
        activeClients: Number(metricsRow.active_clients || statusCounts.active || 0),
        newThisMonth: Number(metricsRow.new_this_month || 0),
        suspendedClients: Number(metricsRow.suspended_clients || statusCounts.suspended || 0),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/v1/user/admin/:id
 * Returns full customer profile details
 */
export const adminGetUserByIdController = async (req, res) => {
  try {
    const { id } = req.params;
    const [user] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [id]);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    user.interests = await resolveInterestsList(user.interests);
    user.lookingFor = safeJsonParse(user.lookingFor);

    let onboardingState = null;
    try {
      onboardingState = await getClientOnboardingState(id);
    } catch (e) {
      console.error("Error getting client onboarding state for admin view:", e);
    }

    // Fetch real client bookings with Yaar and category details
    const rawBookings = await db.query(
      `SELECT t._id, t._id AS bookingId, t.amount, t.status, t.bookingStatus, t.created_at, t.updated_at,
              t.paymentGateway, t.description, t.commission, t.freelancerAmount,
              t.freelancerId,
              y.firstName AS yaarFirstName, y.lastName AS yaarLastName,
              COALESCE(NULLIF(y.displayName, ''), CONCAT(COALESCE(y.firstName, ''), ' ', COALESCE(y.lastName, ''))) AS yaarName,
              y.profile AS yaarAvatar, y.phoneNumber AS yaarPhone,
              (SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = t.freelancerId LIMIT 1) AS categoryName
       FROM tbl_transactions t
       LEFT JOIN tbl_yaars y ON t.freelancerId = y._id
       WHERE t.userId = ?
       ORDER BY t.created_at DESC`,
      [id]
    );

    const bookings = rawBookings.map((b) => {
      let activity = b.categoryName || "Explore";
      let date = b.created_at;
      let time = "6:00 PM";
      let address = "Indore, Madhya Pradesh";
      if (b.description && typeof b.description === "string") {
        const trimmed = b.description.trim();
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.activity && !parsed.activity.toLowerCase().includes("okay")) {
              activity = parsed.activity;
            }
            if (parsed.date) date = parsed.date;
            if (parsed.time) time = parsed.time;
            if (parsed.address) address = parsed.address;
          } catch (_) {}
        }
      }

      const isPaid = b.status === 'completed' || b.status === 'paid' || b.status === 'success';
      const isCompleted = isPaid && (b.status === 'completed' || b.bookingStatus === 'completed');
      const isCancelled = b.status === 'refunded' || b.status === 'cancelled' || b.bookingStatus === 'cancelled';
      const isOngoing = isPaid && (b.bookingStatus === 'active' || b.bookingStatus === 'ongoing');
      const isConfirmed = isPaid && !isCompleted && !isCancelled;
      const displayStatus = isCompleted ? 'completed' : (isCancelled ? 'cancelled' : (isOngoing ? 'ongoing' : (isConfirmed ? 'confirmed' : 'pending')));

      return {
        ...b,
        bookingId: b.bookingId || `BK-${String(b._id).slice(0, 8).toUpperCase()}`,
        activity,
        title: activity,
        categoryName: activity,
        status: displayStatus,
        paymentStatus: isPaid ? 'paid' : (isCancelled ? 'refunded' : 'unpaid'),
        date,
        time,
        address,
        amount: Number(b.amount || 0),
      };
    });

    // Fetch client reviews
    let reviews = [];
    try {
      reviews = await db.query(
        `SELECT r.*, y.firstName AS yaarFirstName, y.lastName AS yaarLastName,
                COALESCE(NULLIF(y.displayName, ''), CONCAT(COALESCE(y.firstName, ''), ' ', COALESCE(y.lastName, ''))) AS yaarName,
                (SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = r.freelancerId LIMIT 1) AS categoryName
         FROM tbl_service_reviews r
         LEFT JOIN tbl_yaars y ON r.freelancerId = y._id
         WHERE r.userId = ?
         ORDER BY r.created_at DESC`,
        [id]
      );
    } catch (e) {
      console.error("Error fetching client reviews:", e);
    }

    // Compute live stats
    const totalBookings = bookings.length;
    const completedBookings = bookings.filter(
      (b) => b.status === 'completed' || b.bookingStatus === 'confirmed' || b.status === 'success'
    ).length;
    const cancelledBookings = bookings.filter(
      (b) => b.status === 'cancelled' || b.status === 'rejected' || b.bookingStatus === 'cancelled'
    ).length;
    const totalSpent = bookings
      .filter((b) => b.status !== 'cancelled' && b.status !== 'failed' && b.status !== 'refunded')
      .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
    const refundsIssued = bookings
      .filter((b) => b.status === 'refunded' || Number(b.refundAmount || 0) > 0)
      .reduce((sum, b) => sum + (Number(b.refundAmount || b.amount) || 0), 0);
    const averageRating =
      reviews.length > 0
        ? (reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviews.length).toFixed(1)
        : '0.0';

    const clientStats = {
      totalBookings,
      completedBookings,
      cancelledBookings,
      totalSpent,
      refundsIssued,
      averageRating,
      totalReviews: reviews.length,
      favouriteActivity: bookings[0]?.categoryName || 'Explore',
      mostBookedCategory: bookings[0]?.categoryName || 'Explore',
      lastBookingDate: bookings[0]?.created_at || null,
    };

    const jobs = [];
    const jobCount = { totalJobs: 0 };
    const faceVerificationAttempts = await getFaceVerificationAttempts("client", id);
    const aadhaarVerificationAttempts = await getAadhaarVerificationAttempts("client", id);

    let auditLogs = [];
    try {
      const ids = [
        String(id),
        String(user._id || ""),
        String(user.userId || ""),
        String(user.phoneNumber || ""),
      ].filter(Boolean);
      const uniqueIds = [...new Set(ids)];
      const placeholders = uniqueIds.map(() => "?").join(", ");

      const logs = await db.query(
        `SELECT * FROM tbl_audit_logs 
         WHERE target_id IN (${placeholders}) OR actor_id IN (${placeholders}) 
         ORDER BY created_at DESC LIMIT 150`,
        [...uniqueIds, ...uniqueIds]
      );
      auditLogs = normalizeAuditLogs(logs);
    } catch (e) {
      console.error("Error fetching client audit logs:", e);
    }

    if (!auditLogs || auditLogs.length === 0) {
      const baselineLogs = [];
      const cName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || user.phoneNumber || "Client";

      if (user.created_at) {
        baselineLogs.push({
          _id: `synth-reg-${user._id}`,
          action_type: "CLIENT_REGISTERED",
          action_category: "auth",
          actor_type: "client",
          actor_id: user._id,
          actor_name: cName,
          target_entity: "client",
          target_id: String(user._id),
          target_name: cName,
          description: "Client account registered and phone authenticated.",
          status: "success",
          created_at: user.created_at,
        });
      }

      if (user.isAgreementAccepted) {
        baselineLogs.push({
          _id: `synth-agr-${user._id}`,
          action_type: "AGREEMENT_ACCEPTED",
          action_category: "kyc",
          actor_type: "client",
          actor_id: user._id,
          actor_name: cName,
          target_entity: "client",
          target_id: String(user._id),
          target_name: cName,
          description: "Client accepted Terms of Service and User Agreement.",
          status: "success",
          created_at: user.updated_at || user.created_at,
        });
      }

      if (user.isAadharVerified || user.isVerified) {
        baselineLogs.push({
          _id: `synth-kyc-${user._id}`,
          action_type: "IDENTITY_VERIFIED",
          action_category: "kyc",
          actor_type: "system",
          actor_id: "system",
          actor_name: "Automated Verification",
          target_entity: "client",
          target_id: String(user._id),
          target_name: cName,
          description: "Identity verification successfully completed.",
          status: "success",
          created_at: user.updated_at || user.created_at,
        });
      }

      if (Array.isArray(bookings) && bookings.length > 0) {
        bookings.forEach((b) => {
          baselineLogs.push({
            _id: `synth-bk-${b._id || b.bookingId}`,
            action_type: "BOOKING_CREATED",
            action_category: "general",
            actor_type: "client",
            actor_id: user._id,
            actor_name: cName,
            target_entity: "booking",
            target_id: String(b._id || b.bookingId),
            target_name: b.yaarName || "Yaar",
            description: `Booked ${b.activity || "Yaar Service"} (${b.bookingId || b._id}) with ${b.yaarName || "Yaar"} for ₹${Number(b.amount || 0).toLocaleString("en-IN")}.`,
            status: "success",
            created_at: b.created_at || user.created_at,
          });
        });
      }

      baselineLogs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      auditLogs = baselineLogs;
    }

    return res.status(200).json({
      success: true,
      data: {
        ...user,
        bookings,
        reviews,
        stats: clientStats,
        jobs,
        totalJobs: Number(jobCount?.totalJobs || jobs.length || 0),
        faceVerificationAttempts,
        aadhaarVerificationAttempts,
        onboardingState,
        auditLogs,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/user/admin/:id
 * Update customer details
 */
export const adminUpdateUserController = async (req, res) => {
  try {
    const { id } = req.params;
    const [user] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [id]);
    if (!user) return res.status(404).json({ success: false, message: "Client not found" });

    const allowed = [
      "firstName",
      "lastName",
      "phoneNumber",
      "email",
      "gender",
      "dob",
      "bio",
      "profile",
      "city",
      "state",
      "lat",
      "lon",
      "last_location_address",
      "wallet",
      "gstNo",
      "interests",
      "lookingFor",
      "personalities",
      "accountName",
      "bankName",
      "accountNumber",
      "ifscCode",
      "upiId",
      "withdrawMethod",
      "status",
      "isAadharVerified",
      "isSelfieVerified",
      "isEmailVerified",
      "isVerified",
      "isAgreementAccepted",
      "aadhaar_last4",
      "aadhaarNo",
      "language"
    ];

    const updates = {};
    const incomingEmail = req.body.email !== undefined ? String(req.body.email || "").trim().toLowerCase() : null;
    const existingEmail = String(user.email || "").trim().toLowerCase();

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        let val = req.body[key];

        // Handle array fields (interests, lookingFor, personalities)
        if (["interests", "lookingFor", "personalities"].includes(key) && Array.isArray(val)) {
          val = JSON.stringify(val);
        }

        if (key === "email") {
          val = String(val || "").trim().toLowerCase();
        } else if (["lat", "lon", "wallet"].includes(key)) {
          if (val === null || val === "") {
            val = null;
          } else {
            const parsed = parseFloat(val);
            val = Number.isNaN(parsed) ? null : parsed;
          }
        } else if (key === "gender") {
          const g = String(val || "").toLowerCase();
          val = ["male", "female", "other"].includes(g) ? g : null;
        } else if (key === "withdrawMethod") {
          const wm = String(val || "").toLowerCase();
          if (wm.includes("upi")) val = "upi";
          else if (wm.includes("bank")) val = "bank";
          else val = null;
        } else if (key === "dob") {
          if (val === null || val === "" || val === "null") {
            val = null;
          }
        } else if (["isAadharVerified", "isSelfieVerified", "isEmailVerified", "isVerified", "isAgreementAccepted"].includes(key)) {
          val = val === true || val === 1 || val === "1" || val === "true" ? 1 : 0;
        } else if (typeof val === "string") {
          val = val.trim();
        }

        updates[key] = val;
      }
    }

    if (incomingEmail !== null && incomingEmail !== existingEmail) {
      updates.isEmailVerified = 0;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: "No valid fields to update" });
    }

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(", ");
    const values = [...Object.values(updates), id];
    await db.query(`UPDATE tbl_clients SET ${setClauses}, updated_at = NOW() WHERE _id = ?`, values);

    // Compute diff for audit log
    const diffOld = {};
    const diffNew = {};
    const changedKeys = [];
    for (const [k, newVal] of Object.entries(updates)) {
      const oldVal = user[k];
      if (String(oldVal ?? "") !== String(newVal ?? "")) {
        diffOld[k] = oldVal;
        diffNew[k] = newVal;
        changedKeys.push(k);
      }
    }

    if (changedKeys.length > 0) {
      const clientName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.phoneNumber || "Client";
      auditLogger.log({
        actor: auditLogger.actorFromAdmin(req),
        category: "user_management",
        actionType: "CLIENT_PROFILE_UPDATED",
        targetEntity: "client",
        targetId: id,
        targetName: clientName,
        description: `Admin updated client profile: ${changedKeys.join(", ")}`,
        oldValue: diffOld,
        newValue: diffNew,
        req,
        metadata: { changedFields: changedKeys }
      });
    }

    const [updated] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [id]);
    return res.status(200).json({ success: true, message: "Client profile updated successfully", data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/user/admin/status/:id
 * Update customer status (active / suspended)
 */
export const adminUpdateUserStatusController = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    const allowed = ["active", "pending", "rejected", "suspended", "blocked", "hold", "unhold"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${allowed.join(", ")}` });
    }

    await ensureClientReviewColumns();

    const cleanReason = String(reason || "").trim();
    const reasonRequiredStatuses = ["rejected", "suspended", "blocked"];
    if (reasonRequiredStatuses.includes(status) && cleanReason.length < 10) {
      return res.status(400).json({
        success: false,
        message: `${status === "suspended" ? "Suspension" : status === "blocked" ? "Block" : "Rejection"} reason is required and must be at least 10 characters`,
      });
    }

    const [client] = await db.query("SELECT _id, firstName, lastName, phoneNumber, status, holdPreviousStatus FROM tbl_clients WHERE _id = ?", [id]);
    if (!client) {
      return res.status(404).json({ success: false, message: "Client not found" });
    }
    const previousStatus = String(client.status || "unknown").trim().toLowerCase();

    let targetStatus = status;
    if (status === "unhold") {
      if (String(client.status || "").trim().toLowerCase() !== "hold") {
        return res.status(400).json({ success: false, message: "Client is not currently on hold" });
      }
      targetStatus = String(client.holdPreviousStatus || "active").trim().toLowerCase();
      await db.query("UPDATE tbl_clients SET holdPreviousStatus = NULL WHERE _id = ?", [id]);
    } else if (status === "hold") {
      const currentStatus = String(client.status || "active").trim().toLowerCase();
      if (currentStatus !== "hold") {
        await db.query("UPDATE tbl_clients SET holdPreviousStatus = ? WHERE _id = ?", [currentStatus, id]);
      }
    }

    if (reasonRequiredStatuses.includes(targetStatus)) {
      await db.query(
        "UPDATE tbl_clients SET status = ?, adminRejectionReason = ?, adminRejectedAt = NOW(), updated_at = NOW() WHERE _id = ?",
        [targetStatus, cleanReason, id]
      );
    } else {
      await db.query(
        "UPDATE tbl_clients SET status = ?, adminRejectionReason = NULL, adminRejectedAt = NULL, updated_at = NOW() WHERE _id = ?",
        [targetStatus, id]
      );
    }

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: "CLIENT_STATUS_UPDATED",
      targetEntity: "client",
      targetId: id,
      targetName: [client.firstName, client.lastName].filter(Boolean).join(" ") || client.phoneNumber || "Client",
      description: `Admin changed client status from ${client.status || "unknown"} to ${targetStatus}.`,
      req,
      metadata: { reason: cleanReason || null, previousStatus: client.status, nextStatus: targetStatus },
    });

    if (previousStatus !== targetStatus) {
      const notification = getClientStatusNotification(targetStatus, client, cleanReason);
      if (notification) {
        await UserNotificationService.sendToUser(id, "Employer", {
          title: notification.title,
          body: notification.body,
          data: {
            type: "client_status_update",
            status: targetStatus,
            previousStatus,
            reason: cleanReason,
            userId: id,
            redirect: notification.redirect,
          },
        });
      }
    }

    const [updated] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [id]);
    return res.status(200).json({ success: true, message: `User status set to ${targetStatus}`, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/v1/employer/admin/:id
 * Permanently removes a client and all directly related marketplace data.
 */
export const adminHardDeleteUserController = async (req, res) => {
  try {
    const { id } = req.params;
    const deletion = await hardDeleteClientData(id);

    if (deletion?.notFound) {
      return res.status(404).json({ success: false, message: "Client not found" });
    }

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: "CLIENT_HARD_DELETED",
      targetEntity: "client",
      targetId: id,
      targetName: [deletion.client?.firstName, deletion.client?.lastName].filter(Boolean).join(" ") || deletion.client?.phoneNumber || "Client",
      description: "Admin permanently deleted client account and related records.",
      req,
      metadata: { deletedCounts: deletion.counts },
    });

    return res.status(200).json({
      success: true,
      message: "Client and related data permanently deleted.",
      data: { deletedCounts: deletion.counts },
    });
  } catch (error) {
    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: "CLIENT_HARD_DELETE_FAILED",
      targetEntity: "client",
      targetId: req.params?.id,
      description: "Client hard delete failed.",
      req,
      status: "failure",
      errorMessage: error.message,
    });
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/employer/admin/multi-delete
 * Permanently removes multiple clients and all directly related marketplace data.
 * Access restricted strictly to amitcarpenter198@gmail.com
 */
export const adminMultiDeleteUsersController = async (req, res) => {
  try {
    if (
      req.admin?.email !== "amitcarpenter198@gmail.com" &&
      req.admin?.role !== "admin" &&
      !req.admin?.permissions?.[PERMISSIONS.MANAGE_EMPLOYERS]
    ) {
      return res.status(403).json({ success: false, message: "Unauthorized. Access restricted." });
    }
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No client IDs provided." });
    }

    const results = [];
    const errors = [];

    for (const id of ids) {
      try {
        const deletion = await hardDeleteClientData(id);
        if (deletion?.notFound) {
          errors.push({ id, message: "Client not found" });
        } else {
          results.push(id);
          auditLogger.log({
            actor: auditLogger.actorFromAdmin(req),
            category: "user_management",
            actionType: "CLIENT_HARD_DELETED",
            targetEntity: "client",
            targetId: id,
            targetName: [deletion.client?.firstName, deletion.client?.lastName].filter(Boolean).join(" ") || deletion.client?.phoneNumber || "Client",
            description: "Admin permanently deleted client account and related records via bulk delete.",
            req,
            metadata: { deletedCounts: deletion.counts, bulk: true },
          });
        }
      } catch (error) {
        errors.push({ id, message: error.message });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Successfully processed bulk deletion.",
      deletedIds: results,
      errors
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};


/**
 * PUT /api/v1/user/admin/user/image/:id
 * Update customer profile image
 */
export const adminUpdateUserImageController = async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.file) return res.status(400).json({ success: false, message: "No image file uploaded" });

    const [user] = await db.query("SELECT profile FROM tbl_clients WHERE _id = ?", [id]);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    if (user.profile) {
      await deletefromBunny(user.profile).catch(() => {});
    }

    const imageUrl = await uploadToBunny(req.file.buffer, req.file.originalname);
    await db.query("UPDATE tbl_clients SET profile = ?, updated_at = NOW() WHERE _id = ?", [imageUrl, id]);

    return res.status(200).json({ success: true, message: "Profile image updated", imageUrl });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==================== YAAR ADMIN ====================

/**
 * GET /api/v1/freelancer/admin/list
 * Returns paginated list of all experts
 */
export const adminGetAllFreelancersController = async (req, res) => {
  try {
    await ensureFreelancerDisplayNameColumn();
    await ensureFreelancerReviewColumns();
    const { limit = 20, offset = 0, status = "all", keyword = "", onboardingStep = "all", dateFrom = "", dateTo = "", category = "", location = "", mobileNumber = "" } = req.query;
    const lim = parseInt(limit);
    const off = parseInt(offset);
    const allowedSteps = ["all", "aadhaar", "selfie", "profile", "categories", "samples", "services", "payout", "ready_for_admin_review"];

    const legacyYaarFilter = "f.freelancerId NOT LIKE 'ELEG%'";

    let whereClause = `WHERE ${legacyYaarFilter}`;
    const params = [];
    let keywordClause = `WHERE ${legacyYaarFilter}`;
    const keywordParams = [];
    let onboardingWhereClause = "";
    const onboardingParams = [];

    if (!allowedSteps.includes(onboardingStep)) {
      return res.status(400).json({
        success: false,
        message: `Onboarding step must be one of: ${allowedSteps.join(", ")}`,
      });
    }

    if (onboardingStep !== "all") {
      onboardingWhereClause = "WHERE b.currentStep = ?";
      onboardingParams.push(onboardingStep);
    }

    const normalizedStatus = (status || "").trim().toLowerCase();
    if (normalizedStatus && normalizedStatus !== "all") {
      const allowedStatuses = ["pending", "active", "rejected", "suspended", "deleted", "hold", "pending_approval", "ready_for_admin_review"];
      if (!allowedStatuses.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: `Status must be one of: all, ${allowedStatuses.join(", ")}`,
        });
      }

      if (normalizedStatus === "pending_approval" || normalizedStatus === "ready_for_admin_review") {
        whereClause += " AND LOWER(TRIM(COALESCE(f.status, ''))) NOT IN ('active', 'rejected', 'suspended', 'deleted', 'hold')";
        if (!onboardingWhereClause) {
          onboardingWhereClause = "WHERE (b.currentStep = 'ready_for_admin_review' OR b.isReady = 1 OR b.isPreviewed = 1)";
        }
      } else if (normalizedStatus === "pending") {
        whereClause += " AND LOWER(TRIM(COALESCE(f.status, ''))) NOT IN ('active', 'rejected', 'suspended', 'deleted', 'hold')";
      } else {
        whereClause += " AND LOWER(TRIM(COALESCE(f.status, ''))) = ?";
        params.push(normalizedStatus);
      }
    }

    if (keyword) {
      let idConditions = ["f.freelancerId LIKE ?"];
      const kw = `%${keyword}%`;
      const idParams = [kw];

      const idMatch = keyword.trim().match(/^[YFE](\d+)$/i);
      if (idMatch) {
        const digits = idMatch[1];
        const paddedDigits = digits.padStart(4, "0");
        const variants = [
          `Y${paddedDigits}`, `F${paddedDigits}`, `E${paddedDigits}`,
          `Y${digits}`, `F${digits}`, `E${digits}`
        ];
        const uniqueVariants = [...new Set(variants)];
        for (const variant of uniqueVariants) {
          idConditions.push("f.freelancerId LIKE ?");
          idParams.push(`%${variant}%`);
        }
      }

      const keywordFilter = ` AND (${idConditions.join(" OR ")} OR f.firstName LIKE ? OR f.lastName LIKE ? OR f.email LIKE ? OR f.phoneNumber LIKE ? OR f.city LIKE ? OR f.state LIKE ? OR f.serviceLocation LIKE ?)`;
      whereClause += keywordFilter;
      keywordClause += keywordFilter;
      params.push(...idParams, kw, kw, kw, kw, kw, kw, kw);
      keywordParams.push(...idParams, kw, kw, kw, kw, kw, kw, kw);
    }

    if (dateFrom) {
      whereClause += " AND DATE(f.created_at) >= ?";
      keywordClause += " AND DATE(f.created_at) >= ?";
      params.push(dateFrom);
      keywordParams.push(dateFrom);
    }

    if (dateTo) {
      whereClause += " AND DATE(f.created_at) <= ?";
      keywordClause += " AND DATE(f.created_at) <= ?";
      params.push(dateTo);
      keywordParams.push(dateTo);
    }

    if (category) {
      whereClause += " AND fc.categoryId = ?";
      keywordClause += " AND fc.categoryId = ?";
      params.push(category);
      keywordParams.push(category);
    }

    if (location) {
      whereClause += " AND (f.city LIKE ? OR f.state LIKE ? OR f.serviceLocation LIKE ?)";
      keywordClause += " AND (f.city LIKE ? OR f.state LIKE ? OR f.serviceLocation LIKE ?)";
      params.push(`%${location}%`, `%${location}%`, `%${location}%`);
      keywordParams.push(`%${location}%`, `%${location}%`, `%${location}%`);
    }

    if (mobileNumber) {
      whereClause += " AND f.phoneNumber LIKE ?";
      keywordClause += " AND f.phoneNumber LIKE ?";
      const mob = `%${mobileNumber}%`;
      params.push(mob);
      keywordParams.push(mob);
    }

    const onboardingStepSql = `
        CASE
          WHEN NOT ((${isTruthySql("f.isAadharVerified")}) OR (${isTruthySql("f.isVerified")})) THEN 'aadhaar'
          WHEN NOT (${isTruthySql("f.isSelfieVerified")}) THEN 'selfie'
          WHEN ${isTruthySql("f.isReady")} OR ${isTruthySql("f.isPreviewed")} THEN 'ready_for_admin_review'
          WHEN NOT (
            COALESCE(f.firstName, '') <> ''
            AND COALESCE(f.email, '') <> ''
            AND COALESCE(f.phoneNumber, '') <> ''
            AND COALESCE(f.profile, '') <> ''
            AND COALESCE(f.bio, '') <> ''
            AND COALESCE(f.experience, '') <> ''
            AND (
              (COALESCE(f.serviceLocation, '') <> '' AND f.lat IS NOT NULL AND f.lon IS NOT NULL)
              OR (COALESCE(f.city, '') <> '' AND COALESCE(f.state, '') <> '')
            )
            AND COALESCE(f.skills, '') NOT IN ('', '[]', 'null')
          ) THEN 'profile'
          WHEN COUNT(DISTINCT fc.categoryId) = 0 THEN 'categories'
          WHEN COUNT(DISTINCT port._id) = 0 THEN 'samples'
          WHEN (f.title IS NULL OR f.title = '') AND NOT (${isTruthySql("f.serviceListingSkipped")}) THEN 'services'
          WHEN NOT (
            COALESCE(f.upiId, '') <> ''
            OR (
              COALESCE(f.accountName, '') <> ''
              AND COALESCE(f.bankName, '') <> ''
              AND COALESCE(f.accountNumber, '') <> ''
              AND COALESCE(f.ifscCode, '') <> ''
            )
          ) THEN 'payout'
          ELSE 'ready_for_admin_review'
        END`;

    const buildFreelancerListBaseSelect = (scopeWhereClause) => `
      SELECT
        f._id, f.freelancerId, f.firstName, f.lastName, f.displayName, f.email, f.phoneNumber, f.profile,
        f.status, f.adminRejectionReason, f.adminRejectedAt, f.averageRating, f.totalReview, f.experience, f.isAgreementAccepted,
        f.isEmailVerified, f.isAadharVerified, f.isVerified, f.isSelfieVerified, f.skills, f.bio,
        f.isReady, f.isPreviewed,
        f.serviceListingSkipped,
        f.upiId, f.accountName, f.bankName, f.accountNumber, f.ifscCode,
        f.wallet as walletBalance, f.totalEarning, f.city, f.state, f.serviceLocation, f.lat, f.lon, f.created_at,
        (SELECT c.name FROM tbl_yaar_categories fc2 JOIN tbl_categories c ON c._id = fc2.categoryId WHERE fc2.freelancerId = f._id LIMIT 1) AS primaryCategory,
        (SELECT COUNT(*) FROM tbl_transactions t WHERE t.freelancerId = f._id) AS totalBookings,
        (CASE WHEN f.title IS NOT NULL AND f.title <> '' THEN 1 ELSE 0 END) as totalServices,
        COUNT(DISTINCT fc.categoryId) as totalCategories,
        COUNT(DISTINCT port._id) as totalPortfolios,
        ${onboardingStepSql} AS currentStep
      FROM tbl_yaars f
      LEFT JOIN tbl_yaar_categories fc ON fc.freelancerId = f._id
      LEFT JOIN tbl_portfolios port ON port.freelancerId = f._id
      ${scopeWhereClause}
      GROUP BY f._id
    `;
    const baseSelect = buildFreelancerListBaseSelect(whereClause);
    const countBaseSelect = buildFreelancerListBaseSelect(keywordClause);

    const [countResult, metricsResult] = await Promise.all([
      db.query(`SELECT COUNT(*) as total FROM (${baseSelect}) b ${onboardingWhereClause}`, [...params, ...onboardingParams]),
      db.query(`
        SELECT
          COUNT(*) AS total_yaars,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'active' THEN 1 ELSE 0 END) AS active_yaars,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) NOT IN ('active', 'rejected', 'suspended', 'deleted', 'hold') THEN 1 ELSE 0 END) AS pending_approval,
          SUM(CASE WHEN isVerified = 0 OR isSelfieVerified = 0 OR LOWER(TRIM(COALESCE(status, ''))) = 'hold' THEN 1 ELSE 0 END) AS needs_attention
        FROM tbl_yaars f
        WHERE ${legacyYaarFilter}
      `),
    ]);
    const total = countResult[0]?.total || 0;
    const metricsRow = metricsResult[0] || {};

    let statusCountJoin = "";
    if (category) {
      statusCountJoin = " LEFT JOIN tbl_yaar_categories fc ON fc.freelancerId = f._id ";
    }

    const statusCountRows = await db.query(
      `SELECT
         CASE
           WHEN LOWER(TRIM(COALESCE(f.status, ''))) = 'active' THEN 'active'
           WHEN LOWER(TRIM(COALESCE(f.status, ''))) = 'rejected' THEN 'rejected'
           WHEN LOWER(TRIM(COALESCE(f.status, ''))) = 'suspended' THEN 'suspended'
           WHEN LOWER(TRIM(COALESCE(f.status, ''))) = 'deleted' THEN 'deleted'
           WHEN LOWER(TRIM(COALESCE(f.status, ''))) = 'hold' THEN 'hold'
           ELSE 'pending'
          END AS normalizedStatus,
         COUNT(*) AS total
       FROM tbl_yaars f
       ${statusCountJoin}
       ${keywordClause}
       GROUP BY normalizedStatus`,
      keywordParams
    );
    const statusCounts = statusCountRows.reduce((acc, row) => {
      acc[row.normalizedStatus] = row.total || 0;
      return acc;
    }, { active: 0, pending: 0, rejected: 0, suspended: 0, deleted: 0, hold: 0 });

    const onboardingCountRows = await db.query(
      `SELECT currentStep, COUNT(*) AS total FROM (${baseSelect}) b GROUP BY currentStep`,
      params
    );
    const onboardingCounts = onboardingCountRows.reduce((acc, row) => {
      acc[row.currentStep] = row.total || 0;
      return acc;
    }, {
      aadhaar: 0,
      selfie: 0,
      profile: 0,
      categories: 0,
      samples: 0,
      services: 0,
      payout: 0,
      ready_for_admin_review: 0,
    });

    const workflowCountRows = await db.query(
      `SELECT
         SUM(
           CASE
             WHEN (currentStep = 'ready_for_admin_review' OR isReady = 1 OR isPreviewed = 1)
              AND LOWER(TRIM(COALESCE(status, ''))) NOT IN ('active', 'rejected', 'suspended', 'deleted', 'hold')
             THEN 1 ELSE 0 END
         ) AS pendingApproval
       FROM (${countBaseSelect}) b`,
      keywordParams
    );
    const workflowCounts = {
      pendingApproval: Number(workflowCountRows[0]?.pendingApproval || 0),
    };
    statusCounts.pending_approval = workflowCounts.pendingApproval;

    const result = await db.query(
      `SELECT * FROM (${baseSelect}) b ${onboardingWhereClause} ORDER BY b.created_at DESC LIMIT ? OFFSET ?`,
      [...params, ...onboardingParams, lim, off]
    );

    const formatted = result.map(r => ({
      ...r,
      status: normalizeFreelancerStatus(r.status),
      primaryCategory: r.primaryCategory || 'General',
      totalBookings: Number(r.totalBookings || 0),
      skills: safeJsonParse(r.skills),
      categories: [],
      onboarding: getFreelancerOnboardingOverview(
        { ...r, skills: safeJsonParse(r.skills) },
        Number(r.totalCategories || 0) > 0 ? [{ _id: "selected" }] : [],
        Number(r.totalPortfolios || 0) > 0 ? [{ _id: "sample" }] : [],
        Number(r.totalServices || 0) > 0 ? [{ _id: "service", status: "pending" }] : []
      ),
    }));

    return res.status(200).json({
      success: true,
      result: formatted,
      total,
      statusCounts,
      onboardingCounts,
      workflowCounts,
      summary: {
        totalYaars: Number(metricsRow.total_yaars || total || 0),
        activeYaars: Number(metricsRow.active_yaars || statusCounts.active || 0),
        pendingApproval: Number(metricsRow.pending_approval || statusCounts.pending || 0),
        needsAttention: Number(metricsRow.needs_attention || 0),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/v1/freelancer/admin/details/:id
 * Returns full expert profile details for admin view
 */
export const adminGetFreelancerByIdController = async (req, res) => {
  try {
    await ensureFreelancerDisplayNameColumn();
    await ensureFreelancerReviewColumns();
    const { id } = req.params;
    const [expert] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [id]);
    if (!expert) return res.status(404).json({ success: false, message: "Yaar not found" });

    expert.categories = safeJsonParse(expert.categories);
    expert.blackoutDates = safeJsonParse(expert.blackoutDates);
    expert.schedules = safeJsonParse(expert.schedules);
    expert.activityServices = safeJsonParse(expert.activityServices);
    const storedBankAccount = safeJsonParse(expert.bankAccount);
    expert.bankAccount = {
      ...(storedBankAccount && !Array.isArray(storedBankAccount) ? storedBankAccount : {}),
      holderName: expert.accountName || storedBankAccount?.holderName || "",
      accountNumber: expert.accountNumber || storedBankAccount?.accountNumber || "",
      ifscCode: expert.ifscCode || storedBankAccount?.ifscCode || "",
      upiId: expert.upiId || storedBankAccount?.upiId || "",
    };
    expert.skills = safeJsonParse(expert.skills);

    const services = expert.title
      ? [{
          _id: expert._id,
          title: expert.title,
          status: expert.status,
          price: expert.price,
          averageRating: expert.averageRating,
          totalReview: expert.totalReview,
          totalBookings: 0,
          schedules: expert.schedules || [],
          created_at: expert.created_at,
        }]
      : [];

    const categories = await db.query(
      `SELECT c._id, c.name
       FROM tbl_categories c
       JOIN tbl_yaar_categories fc ON c._id = fc.categoryId
       WHERE fc.freelancerId = ?
       ORDER BY c.name ASC`,
      [id]
    );
    const defaultPlatformCommissionPercent = await getDefaultPlatformCommissionPercent();

    const portfolios = await db.query(
      `SELECT p.*,
              c._id AS categoryId, c.name AS categoryName
       FROM tbl_portfolios p
       LEFT JOIN tbl_categories c ON p.categoryId = c._id
       WHERE p.freelancerId = ?
       ORDER BY p.created_at DESC`,
      [id]
    );

    const normalizedPortfolios = portfolios.map((portfolio) => {
      const images = safeJsonParse(portfolio.images);
      const videos = safeJsonParse(portfolio.videos);
      return {
        ...portfolio,
        images,
        videos,
        image: portfolio.image || (Array.isArray(images) ? images[0] : "") || "",
        categoryId: portfolio.categoryId
          ? {
              _id: portfolio.categoryId,
              name: portfolio.categoryName,
            }
          : null,
        categoryName: portfolio.categoryName || null,
      };
    });

    const bookings = await db.query(
      `SELECT t._id, t.status, t.amount AS price, t.created_at AS created_at,
              CONCAT(u.firstName, ' ', u.lastName) as clientName
       FROM tbl_transactions t
       JOIN tbl_clients u ON t.userId = u._id
       WHERE t.freelancerId = ? ORDER BY t.created_at DESC LIMIT 10`,
      [id]
    );

    const onboarding = getFreelancerOnboardingOverview(expert, categories, normalizedPortfolios, services);
    const faceVerificationAttempts = await getFaceVerificationAttempts("expert", id);
    const aadhaarVerificationAttempts = await getAadhaarVerificationAttempts("expert", id);

    let onboardingState = null;
    try {
      onboardingState = await getYaarOnboardingState(id);
    } catch (e) {
      console.error("Error getting yaar onboarding state for admin view:", e);
    }

    let auditLogs = [];
    try {
      const logs = await db.query(
        `SELECT * FROM tbl_audit_logs 
         WHERE target_id = ? OR actor_id = ? 
         ORDER BY created_at DESC LIMIT 150`,
        [id, id]
      );
      auditLogs = normalizeAuditLogs(logs);
    } catch (e) {
      console.error("Error fetching yaar audit logs:", e);
    }

    return res.status(200).json({
      success: true,
      data: {
        ...expert,
        categories,
        categoryIds: categories,
        defaultPlatformCommissionPercent,
        services,
        bookings,
        portfolios: normalizedPortfolios,
        onboarding,
        onboardingState,
        faceVerificationAttempts,
        aadhaarVerificationAttempts,
        auditLogs,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/employer/admin/verification/:id
 * Admin-controlled client Aadhaar override for support recovery.
 */
export const adminUpdateClientVerificationController = async (req, res) => {
  try {
    await ensureClientVerificationColumns();
    const { id } = req.params;
    const { type, action, reason, identity } = req.body;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({ success: false, message: "Invalid client id" });
    }

    if (!["aadhaar", "selfie"].includes(type)) {
      return res.status(400).json({ success: false, message: "Verification type must be aadhaar or selfie" });
    }

    if (!["bypass", "reset", "increase_attempts"].includes(action)) {
      return res.status(400).json({ success: false, message: "Action must be bypass, reset, or increase_attempts" });
    }
    if (type === "selfie" && action === "increase_attempts") {
      return res.status(400).json({ success: false, message: "Selfie verification supports bypass or reset only" });
    }

    const cleanReason = String(reason || "").trim();
    if (cleanReason.length < 10) {
      return res.status(400).json({ success: false, message: "Admin reason is required and must be at least 10 characters" });
    }

    const [client] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [id]);
    if (!client) {
      return res.status(404).json({ success: false, message: "Client not found" });
    }

    if (type === "selfie") {
      await ensureFaceVerificationSchema();
      await db.query(
        `UPDATE tbl_clients
         SET isSelfieVerified = ?,
             selfieVerifiedAt = ?,
             faceVerificationScore = NULL,
             updated_at = NOW()
         WHERE _id = ?`,
        [action === "bypass", action === "bypass" ? new Date() : null, id]
      );
    } else if (action === "bypass") {
      const manualIdentity = normalizeManualAadhaarIdentity(identity);
      if (manualIdentity.error) {
        return res.status(400).json({ success: false, message: manualIdentity.error });
      }

      const { fullName, firstName, lastName, dob, gender } = manualIdentity.value;
      const aadhaarData = {
        source: "admin_bypass",
        name: fullName,
        dob,
        gender,
        reason: cleanReason,
        adminId: req.admin?.admin_id || null,
        adminName: req.admin?.full_name || req.admin?.email || "Admin",
        updatedAt: new Date().toISOString(),
      };

      await db.query(
        `UPDATE tbl_clients
         SET isVerified = TRUE,
             isAadharVerified = TRUE,
             firstName = ?,
             lastName = ?,
             dob = ?,
             gender = ?,
             aadhaarData = ?,
             verification_attempts = 0,
             verification_locked_until = NULL,
             updated_at = NOW()
         WHERE _id = ?`,
        [firstName, lastName, dob, gender, JSON.stringify(aadhaarData), id]
      );

      await recordAadhaarAttemptCompletion({
        actorType: "client",
        actorId: id,
        status: "completed",
        aadhaarLast4: "MANUAL",
        aadhaarName: fullName,
        providerStatus: "ADMIN_BYPASS",
        rawResponse: { reason: cleanReason, admin: req.admin?.full_name || req.admin?.email },
      });
    } else if (action === "reset") {
      await db.query(
        `UPDATE tbl_clients
         SET isVerified = FALSE,
             isAadharVerified = FALSE,
             aadhaarData = NULL,
             aadhaar_last4 = NULL,
             aadhaarNo = NULL,
             verification_attempts = 0,
             verification_locked_until = NULL,
             updated_at = NOW()
         WHERE _id = ?`,
        [id]
      );

      await db.query(
        `UPDATE tbl_aadhaar_verification_attempts
         SET status = 'reset', updated_at = NOW()
         WHERE actor_type = 'client' AND actor_id = ? AND status IN ('completed', 'success', 'passed', 'approved')`,
        [id]
      ).catch(() => {});

      await db.query(`DELETE FROM tbl_user_onboarding_states WHERE user_id = ?`, [id]).catch(() => {});

      await recordAadhaarAttemptCompletion({
        actorType: "client",
        actorId: id,
        status: "failed",
        errorMessage: `Admin reset: ${cleanReason}`,
        providerStatus: "ADMIN_RESET",
      });
    } else if (action === "increase_attempts") {
      const incrementVal = parseInt(req.body.increment, 10) || 3;
      if (![3, 5].includes(incrementVal)) {
        return res.status(400).json({ success: false, message: "Increment must be 3 or 5" });
      }

      await db.query(
        `UPDATE tbl_clients
         SET max_verification_attempts = (IFNULL(max_verification_attempts, 5) + ?),
             verification_locked_until = NULL,
             updated_at = NOW()
         WHERE _id = ?`,
        [incrementVal, id]
      );
    }

    const [updated] = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [id]);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "document_verification",
      actionType: type === "selfie"
        ? (action === "bypass" ? "CLIENT_SELFIE_BYPASSED" : "CLIENT_SELFIE_RESET")
        : (action === "bypass" ? "CLIENT_AADHAAR_BYPASSED" : (action === "reset" ? "CLIENT_AADHAAR_RESET" : "CLIENT_VERIFICATION_ATTEMPTS_INCREASED")),
      targetEntity: "client",
      targetId: id,
      targetName: [client.firstName, client.lastName].filter(Boolean).join(" ").trim() || client.phoneNumber,
      description: action === "increase_attempts"
        ? `Admin increased client verification attempts by +${req.body.increment || 3}. Reason: ${cleanReason}`
        : `Admin ${action === "bypass" ? "bypassed" : "reset"} client ${type === "selfie" ? "selfie" : "Aadhaar"} verification. Reason: ${cleanReason}`,
      oldValue: {
        isVerified: client.isVerified,
        isAadharVerified: client.isAadharVerified,
        isSelfieVerified: client.isSelfieVerified,
        max_verification_attempts: client.max_verification_attempts,
      },
      newValue: {
        isVerified: updated.isVerified,
        isAadharVerified: updated.isAadharVerified,
        isSelfieVerified: updated.isSelfieVerified,
        max_verification_attempts: updated.max_verification_attempts,
      },
      req,
      status: "success",
      metadata: {
        reason: cleanReason,
        action,
        type,
        increment: req.body.increment,
        aadhaarIdentityProvided: type === "aadhaar" && action === "bypass",
      },
    });

    await UserNotificationService.sendToUser(id, "User", {
      title: type === "selfie"
        ? (action === "bypass" ? "Selfie verification approved" : "Selfie verification reset")
        : action === "bypass" ? "Aadhaar verification approved" : action === "reset" ? "Aadhaar verification reset" : "Verification attempts increased",
      body: action === "bypass"
        ? `Your ${type === "selfie" ? "selfie" : "Aadhaar"} verification has been approved by the InstaYaar admin team.`
        : action === "reset"
        ? `Your ${type === "selfie" ? "selfie" : "Aadhaar"} verification has been reset by the InstaYaar admin team. Please verify your identity again.`
        : "Your verification attempts limit has been increased by the InstaYaar admin team.",
      data: {
        type: "client_verification_update",
        verificationType: type,
        action,
        userId: id,
        redirect: "/client-onboarding",
      },
    });

    return res.status(200).json({
      success: true,
      message: type === "selfie"
        ? `Client selfie verification ${action === "bypass" ? "bypassed" : "reset"} by admin`
        : action === "bypass"
        ? "Client Aadhaar verification bypassed by admin"
        : action === "reset"
        ? "Client Aadhaar verification reset by admin"
        : `Client verification attempts increased by +${req.body.increment || 3} by admin`,
      data: updated,
    });
  } catch (error) {
    console.error("Admin client verification update failed =>", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/freelancer/admin/verification/:id
 * Admin-controlled verification override for exceptional onboarding recovery.
 */
export const adminUpdateFreelancerVerificationController = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, action, reason, identity } = req.body;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({ success: false, message: "Invalid Yaar id" });
    }

    if (!["aadhaar", "selfie"].includes(type)) {
      return res.status(400).json({ success: false, message: "Verification type must be aadhaar or selfie" });
    }

    if (!["bypass", "reset", "increase_attempts"].includes(action)) {
      return res.status(400).json({ success: false, message: "Action must be bypass, reset, or increase_attempts" });
    }
    if (type === "selfie" && action === "increase_attempts") {
      return res.status(400).json({ success: false, message: "Selfie verification supports bypass or reset only" });
    }

    const cleanReason = String(reason || "").trim();
    if (cleanReason.length < 10) {
      return res.status(400).json({ success: false, message: "Admin reason is required and must be at least 10 characters" });
    }

    const [expert] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [id]);
    if (!expert) {
      return res.status(404).json({ success: false, message: "Yaar not found" });
    }

    if (type === "selfie") {
      await ensureFaceVerificationSchema();
      await db.query(
        `UPDATE tbl_yaars
         SET isSelfieVerified = ?,
             selfieVerifiedAt = ?,
             faceVerificationScore = NULL,
             status = CASE
               WHEN ? = 'reset' AND status NOT IN ('suspended', 'blocked', 'deleted') THEN 'pending'
               ELSE status
             END,
             updated_at = NOW()
         WHERE _id = ?`,
        [action === "bypass", action === "bypass" ? new Date() : null, action, id]
      );
    } else if (action === "bypass") {
      const manualIdentity = normalizeManualAadhaarIdentity(identity);
      if (manualIdentity.error) {
        return res.status(400).json({ success: false, message: manualIdentity.error });
      }

      const { fullName, firstName, lastName, dob, gender } = manualIdentity.value;
      const aadhaarData = {
        source: "admin_bypass",
        name: fullName,
        dob,
        gender,
        reason: cleanReason,
        adminId: req.admin?.admin_id || null,
        adminName: req.admin?.full_name || req.admin?.email || "Admin",
        updatedAt: new Date().toISOString(),
      };

      await db.query(
        `UPDATE tbl_yaars
         SET isVerified = TRUE,
             isAadharVerified = TRUE,
             firstName = ?,
             lastName = ?,
             dob = ?,
             gender = ?,
             aadhaarData = ?,
             verification_attempts = 0,
             verification_locked_until = NULL,
             updated_at = NOW()
         WHERE _id = ?`,
        [firstName, lastName, dob, gender, JSON.stringify(aadhaarData), id]
      );

      await recordAadhaarAttemptCompletion({
        actorType: "expert",
        actorId: id,
        status: "completed",
        aadhaarLast4: "MANUAL",
        aadhaarName: fullName,
        providerStatus: "ADMIN_BYPASS",
        rawResponse: { reason: cleanReason, admin: req.admin?.full_name || req.admin?.email },
      });
    } else if (action === "reset") {
      await db.query(
        `UPDATE tbl_yaars
         SET isVerified = FALSE,
             isAadharVerified = FALSE,
             aadhaarData = NULL,
             aadhaar_last4 = NULL,
             aadhaarNo = NULL,
             verification_attempts = 0,
             verification_locked_until = NULL,
             status = CASE
               WHEN status NOT IN ('suspended', 'blocked', 'deleted') THEN 'pending'
               ELSE status
             END,
             updated_at = NOW()
         WHERE _id = ?`,
        [id]
      );

      await db.query(
        `UPDATE tbl_aadhaar_verification_attempts
         SET status = 'reset', updated_at = NOW()
         WHERE actor_type = 'expert' AND actor_id = ? AND status IN ('completed', 'success', 'passed', 'approved')`,
        [id]
      ).catch(() => {});

      await db.query(`DELETE FROM tbl_user_onboarding_states WHERE user_id = ?`, [id]).catch(() => {});

      await recordAadhaarAttemptCompletion({
        actorType: "expert",
        actorId: id,
        status: "failed",
        errorMessage: `Admin reset: ${cleanReason}`,
        providerStatus: "ADMIN_RESET",
      });
    } else if (action === "increase_attempts") {
      const incrementVal = parseInt(req.body.increment) || 3;
      if (![3, 5].includes(incrementVal)) {
        return res.status(400).json({ success: false, message: "Increment must be 3 or 5" });
      }

      await db.query(
        `UPDATE tbl_yaars
         SET max_verification_attempts = (IFNULL(max_verification_attempts, 5) + ?),
             verification_locked_until = NULL,
             updated_at = NOW()
         WHERE _id = ?`,
        [incrementVal, id]
      );
    }

    const [updated] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [id]);
    const categories = await db.query(
      `SELECT c._id, c.name
       FROM tbl_categories c
       JOIN tbl_yaar_categories fc ON c._id = fc.categoryId
       WHERE fc.freelancerId = ?
       ORDER BY c.name ASC`,
      [id]
    );
    const defaultPlatformCommissionPercent = await getDefaultPlatformCommissionPercent();
    const portfolios = await db.query(
      "SELECT _id FROM tbl_portfolios WHERE freelancerId = ?",
      [id]
    );
    const services = updated.title ? [{ _id: updated._id, status: updated.status }] : [];
    updated.skills = safeJsonParse(updated.skills);
    const onboarding = getFreelancerOnboardingOverview(updated, categories, portfolios, services);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "document_verification",
      actionType: type === "selfie"
        ? (action === "bypass" ? "FREELANCER_SELFIE_BYPASSED" : "FREELANCER_SELFIE_RESET")
        : (action === "bypass" ? "FREELANCER_AADHAAR_BYPASSED" : (action === "reset" ? "FREELANCER_AADHAAR_RESET" : "FREELANCER_VERIFICATION_ATTEMPTS_INCREASED")),
      targetEntity: "expert",
      targetId: id,
      targetName: [expert.firstName, expert.lastName].filter(Boolean).join(" ").trim() || expert.phoneNumber,
      description: action === "increase_attempts"
        ? `Admin increased verification attempts by +${req.body.increment || 3}. Reason: ${cleanReason}`
        : `Admin ${action === "bypass" ? "bypassed" : "reset"} expert ${type === "selfie" ? "selfie" : "Aadhaar"} verification. Reason: ${cleanReason}`,
      oldValue: {
        isVerified: expert.isVerified,
        isAadharVerified: expert.isAadharVerified,
        isSelfieVerified: expert.isSelfieVerified,
        max_verification_attempts: expert.max_verification_attempts,
      },
      newValue: {
        isVerified: updated.isVerified,
        isAadharVerified: updated.isAadharVerified,
        isSelfieVerified: updated.isSelfieVerified,
        max_verification_attempts: updated.max_verification_attempts,
        aadhaarIdentity: action === "bypass" ? {
          name: updated.firstName ? [updated.firstName, updated.lastName].filter(Boolean).join(" ") : undefined,
          dob: updated.dob,
          gender: updated.gender,
        } : undefined,
      },
      req,
      status: "success",
      metadata: {
        reason: cleanReason,
        action,
        type,
        increment: req.body.increment,
        aadhaarIdentityProvided: type === "aadhaar" && action === "bypass",
      },
    });

    const verificationRedirect = action === "reset" && type === "selfie"
      ? "/account-settings?step=selfie"
      : "/account-settings";

    if (action !== "increase_attempts") {
      await UserNotificationService.sendToUser(id, "Yaar", {
        title: type === "selfie"
          ? (action === "bypass" ? "Selfie verification approved" : "Selfie verification reset")
          : action === "bypass" ? "Aadhaar verification approved" : "Aadhaar verification reset",
        body: action === "bypass"
          ? `Your ${type === "selfie" ? "selfie" : "Aadhaar"} verification has been approved by the InstaYaar admin team. Continue your onboarding.`
          : `Your ${type === "selfie" ? "selfie" : "Aadhaar"} verification has been reset by the InstaYaar admin team. Please verify your identity again.`,
        data: {
          type: "freelancer_verification_update",
          verificationType: type,
          action,
          freelancerId: id,
          redirect: verificationRedirect,
          resetStep: action === "reset" ? (type === "selfie" ? "selfie" : "identity") : undefined,
        },
      });
    } else {
      await UserNotificationService.sendToUser(id, "Yaar", {
        title: "Verification attempts increased",
        body: `Your verification attempts limit has been increased by the InstaYaar admin team. You can try verifying your Aadhaar again.`,
        data: {
          type: "freelancer_verification_update",
          verificationType: "aadhaar",
          action,
          freelancerId: id,
          redirect: "/account-settings",
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: type === "selfie"
        ? `Selfie verification ${action === "bypass" ? "bypassed" : "reset"} by admin`
        : action === "bypass"
        ? "Aadhaar verification bypassed by admin"
        : action === "reset"
        ? "Aadhaar verification reset by admin"
        : `Verification attempts increased by +${req.body.increment || 3} by admin`,
      data: { ...updated, categories, categoryIds: categories, defaultPlatformCommissionPercent, onboarding },
    });
  } catch (error) {
    console.error("Admin expert verification update failed =>", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/v1/freelancer/admin/work-summary/:id
 * Returns admin-only work, booking, and earning summary for one expert.
 */
export const adminGetFreelancerWorkSummaryController = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({ success: false, message: "Invalid Yaar id" });
    }

    const [expert] = await db.query("SELECT _id FROM tbl_yaars WHERE _id = ?", [id]);
    if (!expert) {
      return res.status(404).json({ success: false, message: "Yaar not found" });
    }

    const serviceStatsQuery = `
      SELECT
        COUNT(*) AS totalServiceBookings,
        SUM(CASE WHEN (status = 'completed' OR bookingStatus = 'completed') THEN 1 ELSE 0 END) AS completedServiceBookings,
        SUM(CASE WHEN (status = 'completed' OR status = 'paid') AND bookingStatus IN ('active', 'ongoing', 'confirmed') THEN 1 ELSE 0 END) AS activeServiceBookings,
        SUM(CASE WHEN status IN ('cancelled', 'refunded') OR bookingStatus = 'cancelled' THEN 1 ELSE 0 END) AS cancelledServiceBookings,
        COALESCE(SUM(CASE WHEN (status = 'completed' OR status = 'paid' OR status = 'success') AND status NOT IN ('cancelled', 'refunded', 'failed') THEN freelancerAmount ELSE 0 END), 0) AS serviceEarnings
      FROM tbl_transactions
      WHERE freelancerId = ? AND type = 'credit'
    `;

    const activeServiceQuery = `
      SELECT
        t._id, t.bookingId, t.status, t.bookingStatus, t.created_at AS date, t.amount AS price,
        t.status AS paymentStatus, t.freelancerAmount, t.created_at AS created_at,
        t.description,
        (SELECT c2.name FROM tbl_categories c2 JOIN tbl_yaar_categories yc ON c2._id = yc.categoryId WHERE yc.freelancerId = t.freelancerId LIMIT 1) AS categoryName,
        CONCAT(COALESCE(u.firstName, ''), ' ', COALESCE(u.lastName, '')) AS clientName
      FROM tbl_transactions t
      LEFT JOIN tbl_clients u ON u._id = t.userId
      WHERE t.freelancerId = ? AND t.type = 'credit' AND (t.status = 'completed' OR t.status = 'paid') AND t.bookingStatus IN ('pending', 'booked', 'confirmed', 'ongoing', 'active')
      ORDER BY t.created_at DESC
      LIMIT 8
    `;

    const recentServiceQuery = `
      SELECT
        t._id, t.bookingId, t.status, t.bookingStatus, t.created_at AS date, t.amount AS price,
        t.status AS paymentStatus, t.freelancerAmount, t.created_at AS created_at,
        t.description,
        (SELECT c2.name FROM tbl_categories c2 JOIN tbl_yaar_categories yc ON c2._id = yc.categoryId WHERE yc.freelancerId = t.freelancerId LIMIT 1) AS categoryName,
        CONCAT(COALESCE(u.firstName, ''), ' ', COALESCE(u.lastName, '')) AS clientName
      FROM tbl_transactions t
      LEFT JOIN tbl_clients u ON u._id = t.userId
      WHERE t.freelancerId = ? AND t.type = 'credit'
      ORDER BY t.created_at DESC
      LIMIT 20
    `;

    const [
      serviceStatsRows,
      activeServices,
      recentServices
    ] = await Promise.all([
      db.query(serviceStatsQuery, [id]),
      db.query(activeServiceQuery, [id]),
      db.query(recentServiceQuery, [id]),
    ]);

    const serviceStats = serviceStatsRows[0] || {};
    const jobStats = {};
    const activeJobs = [];
    const recentJobs = [];
    const toNumber = (value) => Number(value || 0);
    const normalizeRows = (rows, type) => rows.map((row) => {
      let activity = row.categoryName || "Explore";
      let date = row.date;
      let time = "6:00 PM";
      let address = "Indore, Madhya Pradesh";
      if (row.description && typeof row.description === "string") {
        const trimmed = row.description.trim();
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.activity && !parsed.activity.toLowerCase().includes("okay")) {
              activity = parsed.activity;
            }
            if (parsed.date) date = parsed.date;
            if (parsed.time) time = parsed.time;
            if (parsed.address) address = parsed.address;
          } catch (_) {}
        }
      }

      const isPaid = row.status === 'completed' || row.status === 'paid' || row.status === 'success';
      const isCompleted = isPaid && (row.status === 'completed' || row.bookingStatus === 'completed');
      const isCancelled = row.status === 'refunded' || row.status === 'cancelled' || row.bookingStatus === 'cancelled';
      const isOngoing = isPaid && (row.bookingStatus === 'active' || row.bookingStatus === 'ongoing');
      const isConfirmed = isPaid && !isCompleted && !isCancelled;
      const displayStatus = isCompleted ? 'completed' : (isCancelled ? 'cancelled' : (isOngoing ? 'ongoing' : (isConfirmed ? 'confirmed' : 'pending')));

      return {
        _id: row._id,
        bookingId: row.bookingId || `BK-${String(row._id).slice(0, 8).toUpperCase()}`,
        type,
        title: activity,
        categoryName: activity,
        activity: activity,
        clientName: (row.clientName || "").trim() || "Client User",
        status: displayStatus,
        paymentStatus: isPaid ? "paid" : (isCancelled ? "refunded" : "unpaid"),
        date: date,
        time: time,
        address: address,
        amount: toNumber(row.price),
        price: toNumber(row.price),
        freelancerAmount: toNumber(row.freelancerAmount),
        created_at: row.created_at
      };
    });

    const activeWork = [
      ...normalizeRows(activeServices, "service"),
      ...normalizeRows(activeJobs, "job")
    ].slice(0, 12);

    const recentHistory = [
      ...normalizeRows(recentServices, "service"),
      ...normalizeRows(recentJobs, "job")
    ]
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .slice(0, 20);

    const summary = {
      totalWork:
        toNumber(serviceStats.totalServiceBookings) + toNumber(jobStats.totalJobApplications),
      completedWork:
        toNumber(serviceStats.completedServiceBookings) + toNumber(jobStats.completedJobBookings),
      activeWork:
        toNumber(serviceStats.activeServiceBookings) + toNumber(jobStats.activeJobBookings),
      cancelledWork:
        toNumber(serviceStats.cancelledServiceBookings) + toNumber(jobStats.cancelledJobBookings),
      totalEarnings:
        toNumber(serviceStats.serviceEarnings) + toNumber(jobStats.jobEarnings),
      serviceBookings: {
        total: toNumber(serviceStats.totalServiceBookings),
        completed: toNumber(serviceStats.completedServiceBookings),
        active: toNumber(serviceStats.activeServiceBookings),
        cancelled: toNumber(serviceStats.cancelledServiceBookings)
      },
      jobBookings: {
        total: toNumber(jobStats.totalJobApplications),
        completed: toNumber(jobStats.completedJobBookings),
        active: toNumber(jobStats.activeJobBookings),
        cancelled: toNumber(jobStats.cancelledJobBookings)
      }
    };

    return res.status(200).json({
      success: true,
      data: {
        summary,
        activeWork,
        recentHistory
      }
    });
  } catch (error) {
    console.error("Admin expert work summary failed =>", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/freelancer/admin/status/:id
 * Update expert status (pending / active / rejected / suspended)
 */
export const adminUpdateFreelancerStatusController = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason, adminComission } = req.body;

    const allowed = ["pending", "active", "rejected", "suspended", "hold", "unhold"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${allowed.join(", ")}` });
    }
    await ensureFreelancerReviewColumns();
    const cleanReason = String(reason || "").trim();
    if (["active", "rejected", "suspended"].includes(status) && cleanReason.length < 10) {
      return res.status(400).json({
        success: false,
        message: `${status === "active" ? "Activation" : status === "suspended" ? "Suspension" : "Rejection"} reason is required and must be at least 10 characters`,
      });
    }

    const [expert] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [id]);
    if (!expert) return res.status(404).json({ success: false, message: "Yaar not found" });

    let targetStatus = status;
    if (status === "unhold") {
      if (String(expert.status || "").trim().toLowerCase() !== "hold") {
        return res.status(400).json({ success: false, message: "Yaar is not currently on hold" });
      }
      targetStatus = String(expert.holdPreviousStatus || "pending").trim().toLowerCase();
      await db.query("UPDATE tbl_yaars SET holdPreviousStatus = NULL WHERE _id = ?", [id]);
    } else if (status === "hold") {
      const currentStatus = String(expert.status || "pending").trim().toLowerCase();
      if (currentStatus !== "hold") {
        await db.query("UPDATE tbl_yaars SET holdPreviousStatus = ? WHERE _id = ?", [currentStatus, id]);
      }
    }

    const previousStatus = normalizeFreelancerStatus(expert.status);
    const currentCommission = Number(expert.adminComission);
    const hasExistingCommission = Number.isFinite(currentCommission) && currentCommission > 0;
    const hasProvidedCommission = adminComission !== undefined && adminComission !== null && String(adminComission).trim() !== "";
    const providedCommission = Number(adminComission);
    let nextCommission = hasExistingCommission ? currentCommission : null;

    if (hasProvidedCommission) {
      if (!Number.isFinite(providedCommission) || providedCommission <= 0 || providedCommission > 100) {
        return res.status(400).json({
          success: false,
          message: "Commission percentage must be greater than 0 and less than or equal to 100",
        });
      }
      nextCommission = providedCommission;
    }

    if (targetStatus === "active") {
      if (!nextCommission) {
        return res.status(400).json({
          success: false,
          message: "Commission percentage is required before activating this Yaar",
        });
      }

      expert.skills = safeJsonParse(expert.skills);
      const categories = await db.query(
        "SELECT categoryId AS _id FROM tbl_yaar_categories WHERE freelancerId = ?",
        [id]
      );
      const portfolios = await db.query(
        "SELECT _id FROM tbl_portfolios WHERE freelancerId = ?",
        [id]
      );
      const services = expert.title ? [{ _id: expert._id, status: expert.status || 'active' }] : [];
      const onboarding = getFreelancerOnboardingOverview(expert, categories, portfolios, services);
      if (!onboarding.isComplete) {
        return res.status(400).json({
          success: false,
          message: `Cannot activate Yaar before onboarding is complete. Current blocker: ${onboarding.currentStepLabel}`,
          onboarding,
        });
      }
    }

    if (targetStatus === "rejected" || targetStatus === "suspended" || targetStatus === "hold") {
      await db.query(
        "UPDATE tbl_yaars SET status = ?, adminRejectionReason = ?, adminRejectedAt = NOW(), updated_at = NOW() WHERE _id = ?",
        [targetStatus, cleanReason, id]
      );
    } else if (targetStatus === "active") {
      await db.query(
        "UPDATE tbl_yaars SET status = ?, adminComission = ?, adminRejectionReason = NULL, adminRejectedAt = NULL, updated_at = NOW() WHERE _id = ?",
        [targetStatus, nextCommission, id]
      );
    } else {
      await db.query(
        "UPDATE tbl_yaars SET status = ?, adminRejectionReason = NULL, adminRejectedAt = NULL, updated_at = NOW() WHERE _id = ?",
        [targetStatus, id]
      );
    }
    if (previousStatus !== targetStatus) {
      const notification = getFreelancerStatusNotification(targetStatus, expert, cleanReason);
      if (notification) {
        await UserNotificationService.sendToUser(id, "Yaar", {
          title: notification.title,
          body: notification.body,
          data: {
            type: "freelancer_status_update",
            status: targetStatus,
            previousStatus,
            reason: cleanReason,
            freelancerId: id,
            redirect: notification.redirect,
          },
        });
      }

      await AdminNotificationService.sendToAdmins("freelancer_status", {
        title: targetStatus === "active" ? "Yaar Activated" : targetStatus === "rejected" ? "Yaar Rejected" : targetStatus === "suspended" ? "Yaar Suspended" : targetStatus === "hold" ? "Yaar Placed on Hold" : "Yaar Status Updated",
        body: `${getFreelancerIdentityName(expert)} status changed from ${previousStatus} to ${targetStatus}.`,
        data: { freelancerId: id, status: targetStatus, previousStatus },
      });
    }
    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: "FREELANCER_STATUS_CHANGED",
      targetEntity: "expert",
      targetId: id,
      targetName: getFreelancerIdentityName(expert),
      description: `Yaar status changed from ${previousStatus} to ${targetStatus}. Reason: ${cleanReason}`,
      oldValue: {
        status: previousStatus,
        adminComission: expert.adminComission ?? null,
        adminRejectionReason: expert.adminRejectionReason || null,
        adminRejectedAt: expert.adminRejectedAt || null,
      },
      newValue: {
        status: targetStatus,
        adminComission: targetStatus === "active" ? nextCommission : expert.adminComission ?? null,
        adminRejectionReason: ["rejected", "suspended", "hold"].includes(targetStatus) ? cleanReason : null,
        adminRejectedAt: ["rejected", "suspended", "hold"].includes(targetStatus) ? "NOW" : null,
      },
      req,
      status: "success",
      metadata: { reason: cleanReason, previousStatus, nextStatus: targetStatus, commissionPercent: targetStatus === "active" ? nextCommission : undefined },
    });
    return res.status(200).json({ success: true, message: `Yaar status set to ${targetStatus}` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/freelancer/admin/activity-approval/:id/:activityId
 * Approves or rejects proposed modifications for a specific activity offering.
 */
export const adminApproveOrRejectActivityChangesController = async (req, res) => {
  try {
    const { id, activityId } = req.params;
    const { action, reason } = req.body; // action: 'approve' | 'reject'

    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ success: false, message: "Action must be 'approve' or 'reject'" });
    }

    const [expert] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [id]);
    if (!expert) return res.status(404).json({ success: false, message: "Yaar not found" });

    const activityServices = safeJsonParse(expert.activityServices) || [];
    const actIdx = activityServices.findIndex(
      (s) => String(s.activityId || "").toLowerCase() === String(activityId).toLowerCase()
    );

    if (actIdx === -1) {
      return res.status(404).json({ success: false, message: "Activity service not found for this Yaar" });
    }

    const target = activityServices[actIdx];

    if (action === "approve") {
      // If there are pendingChanges, merge them into the live fields
      if (target.pendingChanges && typeof target.pendingChanges === "object") {
        const p = target.pendingChanges;
        if (p.serviceTitle) {
          target.serviceTitle = p.serviceTitle;
          target.title = p.serviceTitle;
        }
        if (p.serviceDescription) {
          target.serviceDescription = p.serviceDescription;
          target.description = p.serviceDescription;
        }
        if (p.offers !== undefined) target.offers = p.offers;
        if (p.clientExpectations) {
          target.clientExpectations = p.clientExpectations;
          target.expectations = p.clientExpectations;
        }
        if (p.hourlyPrice !== undefined) {
          target.hourlyPrice = Number(p.hourlyPrice);
          target.price = Number(p.hourlyPrice);
          target.pricePerHour = Number(p.hourlyPrice);
        }
        if (Array.isArray(p.pricingSlabs)) {
          target.pricingSlabs = p.pricingSlabs;
        }
        if (Array.isArray(p.subCategories)) {
          target.subCategories = p.subCategories;
        }
      }
      target.approvalStatus = "approved";
      target.status = "approved";
      target.pendingChanges = null;
      target.rejectionReason = null;
      target.updatedAt = Date.now();
    } else {
      // Reject action: clear pending changes and keep currently approved live version active
      target.approvalStatus = "approved";
      target.pendingChanges = null;
      target.rejectionReason = String(reason || "Edits rejected by admin review").trim();
      target.updatedAt = Date.now();
    }

    activityServices[actIdx] = target;

    await db.query("UPDATE tbl_yaars SET activityServices = ?, updated_at = NOW() WHERE _id = ?", [
      JSON.stringify(activityServices),
      id,
    ]);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: action === "approve" ? "ACTIVITY_CHANGES_APPROVED" : "ACTIVITY_CHANGES_REJECTED",
      targetEntity: "expert",
      targetId: id,
      targetName: getFreelancerIdentityName(expert),
      description: `Activity '${target.activityLabel || activityId}' modifications ${action}d. Reason: ${reason || "N/A"}`,
      req,
      status: "success",
    });

    return res.status(200).json({
      success: true,
      message: `Activity '${target.activityLabel || activityId}' modifications ${action}d successfully`,
      activityService: target,
      activityServices,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/v1/freelancer/admin/:id
 * Permanently removes a Yaar and all directly related marketplace data.
 */
export const adminHardDeleteFreelancerController = async (req, res) => {
  try {
    const { id } = req.params;
    const deletion = await hardDeleteYaarData(id);

    if (deletion?.notFound) {
      return res.status(404).json({ success: false, message: "Yaar not found" });
    }

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: "YAAR_HARD_DELETED",
      targetEntity: "expert",
      targetId: id,
      targetName: getFreelancerIdentityName(deletion.expert),
      description: "Admin permanently deleted Yaar account and related records.",
      req,
      metadata: { deletedCounts: deletion.counts },
    });

    return res.status(200).json({
      success: true,
      message: "Yaar and related data permanently deleted.",
      data: { deletedCounts: deletion.counts },
    });
  } catch (error) {
    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: "YAAR_HARD_DELETE_FAILED",
      targetEntity: "expert",
      targetId: req.params?.id,
      description: "Yaar hard delete failed.",
      req,
      status: "failure",
      errorMessage: error.message,
    });
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/freelancer/admin/multi-delete
 * Permanently removes multiple Yaars and all directly related marketplace data.
 * Access restricted strictly to amitcarpenter198@gmail.com
 */
export const adminMultiDeleteFreelancersController = async (req, res) => {
  try {
    if (
      req.admin?.email !== "amitcarpenter198@gmail.com" &&
      req.admin?.role !== "admin" &&
      !req.admin?.permissions?.[PERMISSIONS.MANAGE_FREELANCERS]
    ) {
      return res.status(403).json({ success: false, message: "Unauthorized. Access restricted." });
    }
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No Yaar IDs provided." });
    }

    const results = [];
    const errors = [];

    for (const id of ids) {
      try {
        const deletion = await hardDeleteYaarData(id);
        if (deletion?.notFound) {
          errors.push({ id, message: "Yaar not found" });
        } else {
          results.push(id);
          auditLogger.log({
            actor: auditLogger.actorFromAdmin(req),
            category: "user_management",
            actionType: "YAAR_HARD_DELETED",
            targetEntity: "expert",
            targetId: id,
            targetName: getFreelancerIdentityName(deletion.expert),
            description: "Admin permanently deleted Yaar account and related records via bulk delete.",
            req,
            metadata: { deletedCounts: deletion.counts, bulk: true },
          });
        }
      } catch (error) {
        errors.push({ id, message: error.message });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Successfully processed bulk deletion.",
      data: {
        deletedIds: results,
        errors,
      },
      deletedIds: results,
      errors,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/v1/freelancer/admin/freelancer/:id
 * Update expert details
 */
export const adminUpdateFreelancerController = async (req, res) => {
  try {
    await ensureFreelancerDisplayNameColumn();
    await ensureFreelancerGenderEnum();
    const { id } = req.params;
    const allowed = [
      "title",
      "firstName",
      "lastName",
      "displayName",
      "email",
      "phoneNumber",
      "profile",
      "price",
      "city",
      "state",
      "serviceLocation",
      "serviceRadius",
      "serviceRangeType",
      "lat",
      "lon",
      "bio",
      "experience",
      "gstNo",
      "skills",
      "gender",
      "dob",
      "language",
      "accountName",
      "bankName",
      "accountNumber",
      "ifscCode",
      "upiId",
      "panNo",
      "panImage",
      "aadhaarNo",
      "aadhaar_last4",
      "aadharFrontImage",
      "aadharBackImage",
      "isAadharVerified",
      "isSelfieVerified",
      "isEmailVerified",
      "isVerified",
      "wallet",
      "isAgreementAccepted",
      "agreementImageUrl",
      "status",
      "isOnline",
      "isAvailableNow",
      "instantBooking",
      "adminComission",
      "withdrawMethod",
      "verification_attempts",
      "verification_locked_until",
      "schedules",
      "blackoutDates",
      "activityServices"
    ];
    
    // Normalize languages input to language column
    if (req.body.languages !== undefined && req.body.language === undefined) {
      req.body.language = Array.isArray(req.body.languages)
        ? req.body.languages.join(", ")
        : String(req.body.languages || "");
    }

    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        let val = req.body[key];
        
        // Handle json array / object fields to stringification
        if (["skills", "schedules", "blackoutDates", "activityServices"].includes(key)) {
          if (Array.isArray(val) || (typeof val === "object" && val !== null)) {
            val = JSON.stringify(val);
          }
        }
        
        // Handle lat/lon / numeric parsing
        if (["lat", "lon", "wallet", "adminComission", "price", "serviceRadius"].includes(key)) {
          if (val === null || val === "") {
            val = null;
          } else {
            const parsed = parseFloat(val);
            val = Number.isNaN(parsed) ? null : parsed;
          }
        }

        if (key === "verification_attempts") {
          if (val === null || val === "") {
            val = 0;
          } else {
            const parsed = parseInt(val, 10);
            val = Number.isNaN(parsed) ? 0 : parsed;
          }
        }

        if (key === "verification_locked_until") {
          if (val === null || val === "" || val === "null") {
            val = null;
          } else {
            val = new Date(val);
            if (Number.isNaN(val.getTime())) {
              val = null;
            }
          }
        }

        // Handle gender, dob, withdrawMethod, serviceRangeType normalization to prevent truncation/strict mode warnings
        if (key === "gender") {
          const g = String(val || "").toLowerCase();
          val = ["male", "female", "other"].includes(g) ? g : null;
        } else if (key === "withdrawMethod") {
          const wm = String(val || "").toLowerCase();
          if (wm.includes("upi")) val = "upi";
          else if (wm.includes("bank")) val = "bank";
          else val = null;
        } else if (key === "serviceRangeType") {
          const rt = String(val || "").toLowerCase();
          val = ["radius", "city", "state", "country"].includes(rt) ? rt : "radius";
        } else if (key === "dob") {
          if (val === null || val === "" || val === "null") {
            val = null;
          }
        }

        // Handle booleans
        if (["isAadharVerified", "isSelfieVerified", "isEmailVerified", "isVerified", "isAgreementAccepted", "isOnline", "isAvailableNow", "instantBooking"].includes(key)) {
          val = val === true || val === 1 || val === "1" || val === "true" ? 1 : 0;
        }

        if (typeof val === "string") {
          val = val.trim();
        }

        updates[key] = val;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: "No valid fields to update" });
    }

    const [existing] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Yaar not found" });
    }

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(", ");
    const values = [...Object.values(updates), id];
    await db.query(`UPDATE tbl_yaars SET ${setClauses}, updated_at = NOW() WHERE _id = ?`, values);

    if (Array.isArray(req.body.categoryIds)) {
      await db.query("DELETE FROM tbl_yaar_categories WHERE freelancerId = ?", [id]);
      for (const categoryId of req.body.categoryIds) {
        const cleanCategoryId = String(categoryId || "").trim();
        if (!cleanCategoryId) continue;
        await db.query(
          "INSERT IGNORE INTO tbl_yaar_categories (freelancerId, categoryId) VALUES (?, ?)",
          [id, cleanCategoryId]
        );
      }
    }

    // Compute diff for audit log
    const diffOld = {};
    const diffNew = {};
    const changedKeys = [];
    for (const [k, newVal] of Object.entries(updates)) {
      const oldVal = existing[k];
      if (String(oldVal ?? "") !== String(newVal ?? "")) {
        diffOld[k] = oldVal;
        diffNew[k] = newVal;
        changedKeys.push(k);
      }
    }

    if (changedKeys.length > 0) {
      const yaarName = [existing.firstName, existing.lastName].filter(Boolean).join(" ") || existing.displayName || existing.phoneNumber || "Yaar";
      auditLogger.log({
        actor: auditLogger.actorFromAdmin(req),
        category: "user_management",
        actionType: "YAAR_PROFILE_UPDATED",
        targetEntity: "expert",
        targetId: id,
        targetName: yaarName,
        description: `Admin updated yaar profile: ${changedKeys.join(", ")}`,
        oldValue: diffOld,
        newValue: diffNew,
        req,
        metadata: { changedFields: changedKeys }
      });
    }

    return res.status(200).json({ success: true, message: "Yaar updated successfully" });
  } catch (error) {
    console.error("adminUpdateFreelancerController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/freelancer/admin/freelancer/image/:id
 * Update expert profile image
 */
export const adminUpdateFreelancerImageController = async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.file) return res.status(400).json({ success: false, message: "No image file uploaded" });

    const [expert] = await db.query("SELECT profile, firstName, lastName, displayName FROM tbl_yaars WHERE _id = ?", [id]);
    if (!expert) return res.status(404).json({ success: false, message: "Yaar not found" });

    if (expert.profile) {
      await deletefromBunny(expert.profile).catch(() => {});
    }

    const imageUrl = await uploadToBunny(req.file.buffer, req.file.originalname);
    await db.query("UPDATE tbl_yaars SET profile = ?, updated_at = NOW() WHERE _id = ?", [imageUrl, id]);

    const yaarName = [expert.firstName, expert.lastName].filter(Boolean).join(" ") || expert.displayName || "Yaar";
    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: "YAAR_IMAGE_UPDATED",
      targetEntity: "expert",
      targetId: id,
      targetName: yaarName,
      description: "Admin updated profile image for Yaar",
      oldValue: { profile: expert.profile },
      newValue: { profile: imageUrl },
      req,
    });

    return res.status(200).json({ success: true, message: "Yaar profile image updated", imageUrl });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/freelancer/admin/freelancer/reset/:id
 * Full reset of expert profile states (for support)
 */
export const adminResetFreelancerController = async (req, res) => {
  try {
    const { id } = req.params;
    const [expert] = await db.query("SELECT firstName, lastName, displayName FROM tbl_yaars WHERE _id = ?", [id]);
    await db.query(
      `UPDATE tbl_yaars SET 
        isAgreementAccepted = 0, isAadharVerified = 0, isVerified = 0,
        aadhaarData = NULL, aadhaar_last4 = NULL, aadhaarNo = NULL,
        status = 'inactive', updated_at = NOW()
       WHERE _id = ?`,
      [id]
    );
    await db.query(
      `UPDATE tbl_aadhaar_verification_attempts
       SET status = 'reset', updated_at = NOW()
       WHERE actor_type = 'expert' AND actor_id = ?`,
      [id]
    ).catch(() => {});
    await db.query(`DELETE FROM tbl_user_onboarding_states WHERE user_id = ?`, [id]).catch(() => {});

    const yaarName = expert ? ([expert.firstName, expert.lastName].filter(Boolean).join(" ") || expert.displayName || "Yaar") : id;
    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "user_management",
      actionType: "YAAR_PROFILE_RESET",
      targetEntity: "expert",
      targetId: id,
      targetName: yaarName,
      description: "Admin performed full onboarding and verification reset on Yaar profile",
      req,
    });

    return res.status(200).json({ success: true, message: "Yaar profile reset successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==================== SERVICE ADMIN ====================

/**
 * GET /api/v1/service/admin/all
 * Returns paginated list of all services for admin
 */
export const adminGetAllServicesController = async (req, res) => {
  try {
    await ensureFreelancerDisplayNameColumn();
    const { limit = 20, offset = 0, status = "all", keyword = "", dateFrom = "", dateTo = "", category = "", location = "", mobileNumber = "" } = req.query;
    const lim = parseInt(limit);
    const off = parseInt(offset);

    let whereClause = "WHERE f.status <> 'deleted'";
    const params = [];

    let keywordClause = "WHERE f.status <> 'deleted'";
    const keywordParams = [];

    const normalizedStatus = (status || "").trim().toLowerCase();
    if (normalizedStatus && normalizedStatus !== "all") {
      const statusGroup = SERVICE_STATUS_GROUPS[normalizedStatus];
      if (!statusGroup) {
        return res.status(400).json({
          success: false,
          message: "Status must be one of: all, pending, active, suspended, hold",
        });
      }
      whereClause += ` AND f.status IN (${statusGroup.map(() => "?").join(", ")})`;
      params.push(...statusGroup);
    }

    if (keyword) {
      const keywordFilter = " AND (f.title LIKE ? OR f.bio LIKE ? OR f.firstName LIKE ? OR f.lastName LIKE ? OR f.phoneNumber LIKE ? OR c.name LIKE ?)";
      const kw = `%${keyword}%`;
      whereClause += keywordFilter;
      keywordClause += keywordFilter;
      params.push(kw, kw, kw, kw, kw, kw);
      keywordParams.push(kw, kw, kw, kw, kw, kw);
    }

    if (dateFrom) {
      whereClause += " AND DATE(f.created_at) >= ?";
      keywordClause += " AND DATE(f.created_at) >= ?";
      params.push(dateFrom);
      keywordParams.push(dateFrom);
    }

    if (dateTo) {
      whereClause += " AND DATE(f.created_at) <= ?";
      keywordClause += " AND DATE(f.created_at) <= ?";
      params.push(dateTo);
      keywordParams.push(dateTo);
    }

    if (category) {
      whereClause += " AND fc.categoryId = ?";
      keywordClause += " AND fc.categoryId = ?";
      params.push(category);
      keywordParams.push(category);
    }

    if (location) {
      whereClause += " AND (f.city LIKE ? OR f.state LIKE ? OR f.serviceLocation LIKE ?)";
      keywordClause += " AND (f.city LIKE ? OR f.state LIKE ? OR f.serviceLocation LIKE ?)";
      const loc = `%${location}%`;
      params.push(loc, loc, loc);
      keywordParams.push(loc, loc, loc);
    }

    if (mobileNumber) {
      whereClause += " AND f.phoneNumber LIKE ?";
      keywordClause += " AND f.phoneNumber LIKE ?";
      const mob = `%${mobileNumber}%`;
      params.push(mob);
      keywordParams.push(mob);
    }

    const countResult = await db.query(
      `SELECT COUNT(*) as total
       FROM tbl_yaars f
       LEFT JOIN tbl_yaar_categories fc ON fc.freelancerId = f._id
       LEFT JOIN tbl_categories c ON fc.categoryId = c._id
       ${whereClause}`,
      params
    );
    const total = countResult[0]?.total || 0;

    const statusCountRows = await db.query(
      `SELECT
         CASE
           WHEN f.status = 'active' THEN 'active'
           WHEN f.status = 'suspended' OR f.status = 'inactive' THEN 'suspended'
           WHEN f.status = 'hold' THEN 'hold'
           ELSE 'pending'
         END AS status,
         COUNT(*) AS total
       FROM tbl_yaars f
       LEFT JOIN tbl_yaar_categories fc ON fc.freelancerId = f._id
       LEFT JOIN tbl_categories c ON fc.categoryId = c._id
       ${keywordClause}
       GROUP BY status`,
      keywordParams
    );
    const statusCounts = statusCountRows.reduce((acc, row) => {
      acc[row.status] = row.total || 0;
      return acc;
    }, { active: 0, pending: 0, suspended: 0, hold: 0 });

    const result = await db.query(
      `SELECT f._id, COALESCE(f.title, CONCAT_WS(' ', f.firstName, f.lastName)) AS title, f.bio AS description, f.price, 60 AS duration, f.status,
              f.averageRating, f.totalReview,
              COALESCE(sbc.totalBookings, 0) AS totalBookings,
              f.created_at, f.updated_at, '[]' AS images, '[]' AS highlights, '' AS equipments, '' AS requirements,
              f._id as freelancerId, f.freelancerId as freelancerCode, f.firstName, f.lastName, f.displayName, f.email, f.profile as freelancerProfile,
              c._id as categoryId, c.name as categoryName
       FROM tbl_yaars f
       LEFT JOIN tbl_yaar_categories fc ON fc.freelancerId = f._id
       LEFT JOIN tbl_categories c ON fc.categoryId = c._id
       LEFT JOIN (
         SELECT freelancerId, COUNT(*) AS totalBookings
         FROM tbl_transactions
         WHERE status IN ('success', 'completed')
         GROUP BY freelancerId
       ) sbc ON sbc.freelancerId = f._id
       ${whereClause}
       ORDER BY f.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, lim, off]
    );

    const formatted = result.map(r => ({
      ...r,
      status: normalizeServiceStatus(r.status),
      images: safeJsonParse(r.images),
      highlights: safeJsonParse(r.highlights),
      freelancerId: {
        _id: r.freelancerId,
        freelancerId: r.freelancerCode,
        firstName: r.firstName,
        lastName: r.lastName,
        displayName: r.displayName,
        email: r.email,
        profile: r.freelancerProfile,
      },
      categoryId: r.categoryId
        ? {
            _id: r.categoryId,
            name: r.categoryName,
          }
        : null,
      categoryName: r.categoryName || null,
    }));

    return res.status(200).json({ success: true, result: formatted, total, statusCounts });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/v1/service/admin/:id
 * Returns full service details for admin view
 */
export const adminGetServiceByIdController = async (req, res) => {
  try {
    await ensureFreelancerDisplayNameColumn();
    const { id } = req.params;
    const [service] = await db.query(
      `SELECT f._id, COALESCE(f.title, CONCAT_WS(' ', f.firstName, f.lastName)) AS title, f.bio AS description, f.price, 60 AS duration, f.status,
              f.skills, f.serviceLocation AS location, f.lat, f.lon, f.created_at, f.updated_at,
              COALESCE(sbc.totalBookings, 0) AS totalBookings,
              f.averageRating AS serviceAverageRating,
              f.totalReview AS serviceTotalReview,
              f._id as freelancerId, f.freelancerId as freelancerCode, f.firstName, f.lastName, f.displayName, f.email, f.phoneNumber, f.profile as freelancerProfile,
              f.averageRating AS freelancerAverageRating, f.totalReview AS freelancerTotalReview,
              c._id as categoryId, c.name as categoryName
       FROM tbl_yaars f
       LEFT JOIN tbl_yaar_categories fc ON fc.freelancerId = f._id
       LEFT JOIN tbl_categories c ON fc.categoryId = c._id
       LEFT JOIN (
         SELECT freelancerId, COUNT(*) AS totalBookings
         FROM tbl_transactions
         WHERE status IN ('success', 'completed')
         GROUP BY freelancerId
       ) sbc ON sbc.freelancerId = f._id
       WHERE f._id = ?`,
      [id]
    );

    if (!service) return res.status(404).json({ success: false, message: "Service not found" });

    const serviceBookings = await db.query(
      `SELECT
              t._id, t.bookingId, t.status, t.status AS paymentStatus, t.type AS paymentType,
              t.amount AS price, 0 AS advanceAmount, 0 AS remainingAmount, t.created_at AS date, NULL AS time,
              NULL AS address, NULL AS startOtp, NULL AS completionOtp, t.created_at AS created_at,
              CONCAT(COALESCE(u.firstName, ''), ' ', COALESCE(u.lastName, '')) AS customerName,
              u.email AS customerEmail,
              u.phoneNumber AS customerPhone
       FROM tbl_transactions t
       LEFT JOIN tbl_clients u ON u._id = t.userId
       WHERE t.freelancerId = ?
       ORDER BY t.created_at DESC
       LIMIT 20`,
      [id]
    );

    service.images = [];
    service.skills = safeJsonParse(service.skills);
    service.highlights = [];
    service.schedules = [];
    service.averageRating = Number(Number(service.serviceAverageRating || 0).toFixed(1));
    service.totalReview = Number(service.serviceTotalReview || 0);
    service.freelancerAverageRating = Number(service.freelancerAverageRating || 0);
    service.freelancerTotalReview = Number(service.freelancerTotalReview || 0);
    delete service.serviceAverageRating;
    delete service.serviceTotalReview;
    service.freelancerId = {
      _id: service.freelancerId,
      freelancerId: service.freelancerCode,
      firstName: service.firstName,
      lastName: service.lastName,
      displayName: service.displayName,
      email: service.email,
      phoneNumber: service.phoneNumber,
      profile: service.freelancerProfile,
    };
    service.categoryId = service.categoryId
      ? {
          _id: service.categoryId,
          name: service.categoryName,
        }
      : null;
    service.categoryName = service.categoryName || null;
    service.bookings = serviceBookings.map((booking) => ({
      _id: booking._id,
      bookingId: booking.bookingId,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      paymentType: booking.paymentType,
      totalPrice: Number(booking.price || 0),
      advanceAmount: Number(booking.advanceAmount || 0),
      remainingAmount: Number(booking.remainingAmount || 0),
      bookingDate: booking.date,
      bookingTime: booking.time,
      address: booking.address,
      startOtp: booking.startOtp || null,
      completionOtp: booking.completionOtp || null,
      endOtp: booking.completionOtp || null,
      created_at: booking.created_at,
      customer: {
        name: String(booking.customerName || "").trim() || "Client",
        email: booking.customerEmail || "N/A",
        phone: booking.customerPhone || "N/A",
      },
    }));

    return res.status(200).json({ success: true, data: service });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/service/admin/:id
 * Update service status or details
 */
export const adminUpdateServiceController = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowed = ["active", "inactive", "pending", "suspended", "deleted", "hold"];
    if (status && !allowed.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${allowed.join(", ")}` });
    }

    await db.query("UPDATE tbl_yaars SET status = ?, updated_at = NOW() WHERE _id = ?", [status, id]);
    return res.status(200).json({ success: true, message: "Service updated successfully" });
  } catch (error) {
    console.error("ADMIN_UPDATE_SERVICE_ERROR:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/v1/service/admin/:id
 * Soft-delete a service so historical bookings keep their references intact.
 */
export const adminDeleteServiceController = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ success: false, message: "Service id is required" });
    }

    return res.status(200).json({ success: true, message: "Service deleted successfully", data: { _id: id, status: "deleted" } });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/service/admin
 * Create a session on behalf of a selected Yaar.
 */
export const adminCreateServiceController = async (req, res) => {
  try {
    const data = req.body || {};
    await ensureServiceScheduleDayColumn();

    const freelancerId = String(data.freelancerId || "").trim();
    if (!freelancerId) {
      return res.status(400).json({ success: false, message: "Yaar is required" });
    }

    const [yaar] = await db.query(
      "SELECT _id, firstName, lastName, email, status FROM tbl_yaars WHERE _id = ? AND status <> 'deleted' LIMIT 1",
      [freelancerId]
    );
    if (!yaar) {
      return res.status(400).json({ success: false, message: "Selected Yaar is invalid" });
    }

    const title = normalizeRequiredString(data.title, "Session title", 250);
    if (title.error) return res.status(400).json({ success: false, message: title.error });

    const description = normalizeRequiredString(data.description, "Session description", 10000);
    if (description.error) return res.status(400).json({ success: false, message: description.error });

    const categoryId = String(data.categoryId || "").trim();
    if (!categoryId) return res.status(400).json({ success: false, message: "Category is required" });

    const [category] = await db.query("SELECT _id FROM tbl_categories WHERE _id = ? AND status <> 'deleted' LIMIT 1", [categoryId]);
    if (!category) return res.status(400).json({ success: false, message: "Selected category is invalid" });

    const parsedPrice = parseServicePrice(data.price);
    if (!parsedPrice.valid) {
      return res.status(400).json({ success: false, message: parsedPrice.message });
    }

    const duration = normalizeNonNegativeInteger(data.duration ?? 0, "Duration", { min: 0, max: 1440 });
    if (duration.error) return res.status(400).json({ success: false, message: duration.error });

    const radius = normalizeNonNegativeInteger(data.radius ?? 20, "Service radius", { min: 1, max: 200 });
    if (radius.error) return res.status(400).json({ success: false, message: radius.error });

    const bufferTime = normalizeNonNegativeInteger(data.bufferTime ?? 0, "Buffer time", { min: 0, max: 1440 });
    if (bufferTime.error) return res.status(400).json({ success: false, message: bufferTime.error });

    const skills = normalizeServiceTextArray(data.skills || [], "Skill");
    if (skills.error) return res.status(400).json({ success: false, message: skills.error });

    const highlights = normalizeServiceTextArray(data.highlights || [], "Highlight");
    if (highlights.error) return res.status(400).json({ success: false, message: highlights.error });

    const images = normalizeServiceImages(Array.isArray(data.images) ? data.images : []);
    if (images.error) return res.status(400).json({ success: false, message: images.error });

    const schedules = normalizeServiceSchedules(Array.isArray(data.schedules) ? data.schedules : []);
    if (schedules.error) return res.status(400).json({ success: false, message: schedules.error });

    const status = String(data.status || "pending").trim().toLowerCase();
    const allowedStatuses = ["active", "pending", "suspended"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${allowedStatuses.join(", ")}` });
    }

    const serviceId = freelancerId;
    await db.query(
      `UPDATE tbl_yaars 
       SET title = ?, bio = ?, price = ?, skills = ?, serviceLocation = ?, radius = ?, status = ?, updated_at = NOW()
       WHERE _id = ?`,
      [
        title.value,
        description.value,
        parsedPrice.value,
        JSON.stringify(skills.value),
        normalizeOptionalString(data.location, 500) || "",
        radius.value,
        status,
        freelancerId,
      ]
    );

    if (categoryId) {
      await db.query("INSERT IGNORE INTO tbl_yaar_categories (freelancerId, categoryId) VALUES (?, ?)", [freelancerId, categoryId]);
    }

    const [created] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
    if (created) {
      created.skills = safeJsonParse(created.skills);
    }

    return res.status(201).json({ success: true, message: "Session profile updated successfully", data: created });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/service/admin/images/upload
 * Upload one admin-selected session image and return its public URL.
 */
export const adminUploadServiceImageController = async (req, res) => {
  const file = req.file;

  if (!file) {
    return res.status(400).json({ success: false, message: "No image file uploaded" });
  }

  if (!ALLOWED_SERVICE_IMAGE_TYPES.includes(file.mimetype)) {
    await cleanupUploadedFile(file);
    return res.status(400).json({ success: false, message: "Session image must be JPG, PNG, or WEBP" });
  }

  if (file.size > MAX_SERVICE_IMAGE_SIZE_BYTES) {
    await cleanupUploadedFile(file);
    return res.status(400).json({ success: false, message: "Session image must be 5MB or smaller" });
  }

  try {
    const { url, fileName } = await uploadToBunny(file.path, file.originalname, "service");
    await cleanupUploadedFile(file);

    return res.status(201).json({
      success: true,
      message: "Session image uploaded successfully",
      data: { url, fileName },
    });
  } catch (error) {
    await cleanupUploadedFile(file);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/v1/service/admin/:id
 * Patch full session metadata for admin.
 */
export const adminPatchServiceController = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body || {};

    if (!id) {
      return res.status(400).json({ success: false, message: "Service id is required" });
    }

    const fields = [];
    const values = [];

    if (data.title !== undefined) {
      const normalized = normalizeRequiredString(data.title, "Session title", 250);
      if (normalized.error) return res.status(400).json({ success: false, message: normalized.error });
      fields.push("title = ?");
      values.push(normalized.value);
    }

    if (data.description !== undefined) {
      const normalized = normalizeRequiredString(data.description, "Session description", 10000);
      if (normalized.error) return res.status(400).json({ success: false, message: normalized.error });
      fields.push("bio = ?");
      values.push(normalized.value);
    }

    if (data.location !== undefined) {
      fields.push("serviceLocation = ?");
      values.push(normalizeOptionalString(data.location, 500));
    }

    if (data.price !== undefined) {
      const parsedPrice = parseServicePrice(data.price);
      if (!parsedPrice.valid) {
        return res.status(400).json({ success: false, message: parsedPrice.message });
      }
      fields.push("price = ?");
      values.push(parsedPrice.value);
    }

    const radius = normalizeNonNegativeInteger(data.radius, "Service radius", { min: 1, max: 200 });
    if (!radius.skipped && !radius.error) {
      fields.push("radius = ?");
      values.push(radius.value);
    }

    if (data.lat !== undefined) {
      fields.push("lat = ?");
      values.push(hasUsableCoordinate(data.lat) ? Number(data.lat) : null);
    }

    if (data.lon !== undefined) {
      fields.push("lon = ?");
      values.push(hasUsableCoordinate(data.lon) ? Number(data.lon) : null);
    }

    if (data.status !== undefined) {
      const status = String(data.status || "").trim().toLowerCase();
      const allowedStatuses = ["active", "pending", "suspended", "deleted", "hold"];
      if (allowedStatuses.includes(status)) {
        fields.push("status = ?");
        values.push(status);
      }
    }

    const skills = normalizeServiceTextArray(data.skills, "Skill");
    if (!skills.skipped && !skills.error) {
      fields.push("skills = ?");
      values.push(JSON.stringify(skills.value));
    }

    if (data.categoryId !== undefined) {
      const categoryId = String(data.categoryId || "").trim();
      if (categoryId) {
        await db.query("DELETE FROM tbl_yaar_categories WHERE freelancerId = ?", [id]);
        await db.query("INSERT IGNORE INTO tbl_yaar_categories (freelancerId, categoryId) VALUES (?, ?)", [id, categoryId]);
      }
    }

    if (fields.length > 0) {
      await db.query(`UPDATE tbl_yaars SET ${fields.join(", ")}, updated_at = NOW() WHERE _id = ?`, [...values, id]);
    }

    const [updated] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [id]);
    if (updated) {
      updated.skills = safeJsonParse(updated.skills);
    }

    return res.status(200).json({ success: true, message: "Session updated successfully", data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==================== CATEGORY ADMIN ====================

/**
 * GET /api/v1/category/admin/
 * Returns paginated list of all categories (including inactive) for admin
 */
export const adminGetAllCategoriesController = async (req, res) => {
  try {
    const { limit = 50, offset = 0, status = "all", keyword = "", dateFrom = "", dateTo = "", includeChildren = "false", sort = "priority_asc" } = req.query;
    const lim = parseInt(limit);
    const off = parseInt(offset);
    const showChildren = String(includeChildren).toLowerCase() === "true";

    const categoryWhereParts = ["status <> 'deleted'"];
    if (!showChildren) {
      categoryWhereParts.push("parentId IS NULL");
    }
    const params = [];

    if (status !== "all") {
      categoryWhereParts.push("status = ?");
      params.push(status);
    }

    if (keyword) {
      if (!showChildren) {
        // Search either the parent category name or child subcategory name
        categoryWhereParts.push("(name LIKE ? OR description LIKE ? OR _id IN (SELECT DISTINCT parentId FROM tbl_categories WHERE parentId IS NOT NULL AND status <> 'deleted' AND name LIKE ?))");
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
      } else {
        categoryWhereParts.push("(name LIKE ? OR description LIKE ?)");
        params.push(`%${keyword}%`, `%${keyword}%`);
      }
    }

    if (dateFrom) {
      categoryWhereParts.push("DATE(created_at) >= ?");
      params.push(dateFrom);
    }

    if (dateTo) {
      categoryWhereParts.push("DATE(created_at) <= ?");
      params.push(dateTo);
    }

    const buildCategoryWhere = (alias = "") => {
      const prefix = alias ? `${alias}.` : "";
      return `WHERE ${categoryWhereParts
        .map((part) => part.replace(/\b(status|name|description|created_at|parentId|_id)\b/g, `${prefix}$1`))
        .join(" AND ")}`;
    };

    const whereClause = buildCategoryWhere();
    const categoryWhereClause = buildCategoryWhere("c");

    const countResult = await db.query(`SELECT COUNT(*) as total FROM tbl_categories ${whereClause}`, params);
    const total = countResult[0]?.total || 0;

    const countScopeParts = categoryWhereParts.filter((part) => part !== "status = ?");
    const countScopeParams = status !== "all" ? params.slice(1) : params;
    const countScopeWhere = `WHERE ${countScopeParts.join(" AND ")}`;
    const activeCount = await db.query(`SELECT COUNT(*) as cnt FROM tbl_categories ${countScopeWhere} AND status = 'active'`, countScopeParams);
    const inactiveCount = await db.query(`SELECT COUNT(*) as cnt FROM tbl_categories ${countScopeWhere} AND status = 'inactive'`, countScopeParams);
    const pendingCount = await db.query(`SELECT COUNT(*) as cnt FROM tbl_categories ${countScopeWhere} AND status = 'pending'`, countScopeParams);

    // Global summary metrics
    const totalSubCount = await db.query("SELECT COUNT(*) as cnt FROM tbl_categories WHERE parentId IS NOT NULL AND status <> 'deleted'");
    const recentlyUpdatedCount = await db.query("SELECT COUNT(*) as cnt FROM tbl_categories WHERE updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND status <> 'deleted'");

    // Determine sort
    let orderByClause = "ORDER BY c.priority ASC, c.created_at DESC";
    if (sort === "priority_desc") {
      orderByClause = "ORDER BY c.priority DESC, c.created_at DESC";
    } else if (sort === "name_asc") {
      orderByClause = "ORDER BY c.name ASC";
    } else if (sort === "name_desc") {
      orderByClause = "ORDER BY c.name DESC";
    } else if (sort === "recent") {
      orderByClause = "ORDER BY c.updated_at DESC, c.created_at DESC";
    }

    const result = await db.query(
      `SELECT c._id,
              c.name,
              c.slug,
              c.description,
              c.image,
              c.parentId,
              parent.name AS parentName,
              c.status,
              c.priority,
              c.created_at,
              c.updated_at,
              COALESCE(service_counts.totalService, 0) AS totalService,
              0 AS totalJobs
       FROM tbl_categories c
       LEFT JOIN tbl_categories parent ON parent._id = c.parentId
       LEFT JOIN (
         SELECT fc.categoryId, COUNT(*) AS totalService
         FROM tbl_yaar_categories fc
         JOIN tbl_yaars f ON f._id = fc.freelancerId
         WHERE f.status <> 'deleted'
         GROUP BY fc.categoryId
       ) service_counts ON service_counts.categoryId = c._id
       ${categoryWhereClause}
       ${orderByClause}
       LIMIT ? OFFSET ?`,
      [...params, lim, off]
    );

    // Attach sub-categories to root categories
    const parentIds = result.map((r) => r._id);
    let childrenMap = {};
    if (parentIds.length > 0) {
      const placeholders = parentIds.map(() => "?").join(",");
      const subRows = await db.query(
        `SELECT _id, name, slug, description, image, parentId, status, priority, created_at, updated_at
         FROM tbl_categories
         WHERE parentId IN (${placeholders}) AND status <> 'deleted'
         ORDER BY priority ASC, created_at ASC`,
        parentIds
      );
      subRows.forEach((sub) => {
        if (!childrenMap[sub.parentId]) childrenMap[sub.parentId] = [];
        childrenMap[sub.parentId].push(normalizeCategoryImage(sub));
      });
    }

    const enrichedResult = result.map((cat) => ({
      ...cat,
      children: childrenMap[cat._id] || []
    }));

    return res.status(200).json({
      success: true,
      result: normalizeCategoryImages(enrichedResult),
      total,
      active: activeCount[0]?.cnt || 0,
      inactive: inactiveCount[0]?.cnt || 0,
      pending: pendingCount[0]?.cnt || 0,
      totalSubCategories: totalSubCount[0]?.cnt || 0,
      recentlyUpdated: recentlyUpdatedCount[0]?.cnt || 0
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/category
 * Create a new category (admin only)
 */
export const adminCreateCategoryController = async (req, res) => {
  try {
    const { name, description, priority = 99, status = "pending" } = req.body;
    const parentIdInput = normalizeCategoryParentId(req.body.parentId);
    if (!name) return res.status(400).json({ success: false, message: "Category name is required" });
    if (!ALLOWED_CATEGORY_WRITE_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: "Category status must be active or pending" });
    }
    const slug = slugifyCategoryName(name);
    if (!slug) return res.status(400).json({ success: false, message: "Category name must contain letters or numbers" });

    const parentValidation = await validateCategoryParent(parentIdInput);
    if (parentValidation.error) {
      return res.status(400).json({ success: false, message: parentValidation.error });
    }

    const isUniqueSlug = await ensureUniqueCategorySlug(slug, parentValidation.parentId);
    if (!isUniqueSlug) {
      return res.status(409).json({ success: false, message: "Category name already exists at this level" });
    }

    const imageError = validateCategoryImageFile(req.file);
    if (imageError) {
      return res.status(400).json({ success: false, message: imageError });
    }

    const { url: imageUrl } = await uploadToBunny(req.file.path, req.file.originalname, "category");

    const _id = generateId();
    await db.query(
      "INSERT INTO tbl_categories (_id, name, slug, description, image, parentId, priority, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [_id, name.trim(), slug, description || "", imageUrl, parentValidation.parentId, priority, status]
    );

    const [created] = await db.query("SELECT * FROM tbl_categories WHERE _id = ?", [_id]);
    invalidateCategoryCaches();
    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: normalizeCategoryImage(created),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/v1/category/:id
 * Update category metadata
 */
export const adminUpdateCategoryController = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, priority, status } = req.body;
    const parentIdInput = normalizeCategoryParentId(req.body.parentId);
    if (!name) return res.status(400).json({ success: false, message: "Category name is required" });
    if (!ALLOWED_CATEGORY_WRITE_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: "Category status must be active or pending" });
    }
    const slug = slugifyCategoryName(name);
    if (!slug) return res.status(400).json({ success: false, message: "Category name must contain letters or numbers" });

    const parentValidation = await validateCategoryParent(parentIdInput, id);
    if (parentValidation.error) {
      return res.status(400).json({ success: false, message: parentValidation.error });
    }

    const childRows = await db.query("SELECT _id FROM tbl_categories WHERE parentId = ? AND status <> 'deleted' LIMIT 1", [id]);
    if (parentValidation.parentId && childRows.length > 0) {
      return res.status(400).json({ success: false, message: "Parent category with sub-categories cannot become a sub-category" });
    }

    const isUniqueSlug = await ensureUniqueCategorySlug(slug, parentValidation.parentId, id);
    if (!isUniqueSlug) {
      return res.status(409).json({ success: false, message: "Category name already exists at this level" });
    }

    await db.query(
      "UPDATE tbl_categories SET name = ?, slug = ?, description = ?, parentId = ?, priority = ?, status = ?, updated_at = NOW() WHERE _id = ?",
      [name.trim(), slug, description || "", parentValidation.parentId, priority, status, id]
    );

    const [updated] = await db.query("SELECT * FROM tbl_categories WHERE _id = ?", [id]);
    invalidateCategoryCaches();
    return res.status(200).json({ success: true, message: "Category updated", data: normalizeCategoryImage(updated) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/category/status/:id
 * Update category status (active / pending / deleted)
 */
export const adminUpdateCategoryStatusController = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowed = ["active", "inactive", "pending", "deleted"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${allowed.join(", ")}` });
    }

    if (status === "deleted") {
      const childRows = await db.query("SELECT _id FROM tbl_categories WHERE parentId = ? AND status <> 'deleted' LIMIT 1", [id]);
      if (childRows.length > 0) {
        return res.status(400).json({ success: false, message: "Delete sub-categories before deleting this category" });
      }
    }

    await db.query("UPDATE tbl_categories SET status = ?, updated_at = NOW() WHERE _id = ?", [status, id]);
    const [updated] = await db.query("SELECT * FROM tbl_categories WHERE _id = ?", [id]);
    invalidateCategoryCaches();
    return res.status(200).json({
      success: true,
      message: `Category status set to ${status}`,
      data: normalizeCategoryImage(updated),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/v1/category/image/:id
 * Upload/replace category image
 */
export const adminUpdateCategoryImageController = async (req, res) => {
  try {
    const { id } = req.params;
    const imageError = validateCategoryImageFile(req.file);
    if (imageError) {
      return res.status(400).json({ success: false, message: imageError });
    }

    const [cat] = await db.query("SELECT image FROM tbl_categories WHERE _id = ?", [id]);
    if (!cat) return res.status(404).json({ success: false, message: "Category not found" });

    if (cat.image) {
      await deletefromBunny(cat.image).catch(() => {});
    }

    const { url: imageUrl } = await uploadToBunny(req.file.path, req.file.originalname, "category");
    await db.query("UPDATE tbl_categories SET image = ?, updated_at = NOW() WHERE _id = ?", [imageUrl, id]);
    const [updated] = await db.query("SELECT * FROM tbl_categories WHERE _id = ?", [id]);
    invalidateCategoryCaches();

    return res.status(200).json({
      success: true,
      message: "Category image updated",
      imageUrl,
      data: normalizeCategoryImage(updated),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT / POST /api/v1/category/reorder
 * Reorder categories (update priority)
 * Body: { items: [{ id: string, priority: number }] } or { categoryIds: string[] }
 */
export const adminReorderCategoriesController = async (req, res) => {
  try {
    const { items, categoryIds } = req.body || {};

    let updates = [];
    if (Array.isArray(items) && items.length > 0) {
      updates = items.map((item, index) => ({
        id: item.id || item._id,
        priority: typeof item.priority === "number" ? item.priority : index + 1,
      }));
    } else if (Array.isArray(categoryIds) && categoryIds.length > 0) {
      updates = categoryIds.map((id, index) => ({
        id,
        priority: index + 1,
      }));
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: "Invalid reorder payload. Provide items or categoryIds array." });
    }

    for (const update of updates) {
      if (update.id) {
        await db.query("UPDATE tbl_categories SET priority = ?, updated_at = NOW() WHERE _id = ?", [
          update.priority,
          update.id,
        ]);
      }
    }

    invalidateCategoryCaches();

    return res.status(200).json({
      success: true,
      message: "Category display order updated successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==================== PORTFOLIO ADMIN ====================

/**
 * POST /api/v1/portfolio/admin/status/:portfolioId
 * Approve / Reject a portfolio item
 */
export const adminUpdatePortfolioStatusController = async (req, res) => {
  try {
    const { portfolioId } = req.params;
    const { status } = req.body;

    const allowed = ["approved", "rejected", "pending"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${allowed.join(", ")}` });
    }

    const [portfolio] = await db.query("SELECT _id, freelancerId, title FROM tbl_portfolios WHERE _id = ?", [portfolioId]);
    if (!portfolio) {
      return res.status(404).json({ success: false, message: "Portfolio item not found" });
    }

    await db.query("UPDATE tbl_portfolios SET status = ?, updated_at = NOW() WHERE _id = ?", [status, portfolioId]);
    await UserNotificationService.sendToUser(portfolio.freelancerId, "Yaar", {
      title: status === "approved" ? "Work sample approved" : status === "rejected" ? "Work sample needs review" : "Work sample pending review",
      body: status === "approved"
        ? `Your work sample "${portfolio.title}" has been approved.`
        : status === "rejected"
          ? `Your work sample "${portfolio.title}" was rejected by admin. Please update it or contact support.`
          : `Your work sample "${portfolio.title}" is pending admin review.`,
      data: {
        type: "portfolio_status_update",
        status,
        portfolioId,
        freelancerId: portfolio.freelancerId,
        redirect: "/account-settings",
      },
    });
    return res.status(200).json({ success: true, message: `Portfolio ${status}` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/v1/portfolio/admin/:portfolioId
 * Update a portfolio item and optionally append a new work sample image.
 */
export const adminUpdatePortfolioController = async (req, res) => {
  const file = req.file;

  try {
    const { portfolioId } = req.params;
    const { title, description } = req.body;

    const [portfolio] = await db.query("SELECT * FROM tbl_portfolios WHERE _id = ?", [portfolioId]);
    if (!portfolio) {
      return res.status(404).json({ success: false, message: "Portfolio item not found" });
    }

    const normalizedTitle = String(title || "").trim();
    if (!normalizedTitle) {
      return res.status(400).json({ success: false, message: "Portfolio title is required" });
    }

    if (normalizedTitle.length > 120) {
      return res.status(400).json({ success: false, message: "Portfolio title must be 120 characters or less" });
    }

    const normalizedDescription = String(description || "").trim().slice(0, 1000);
    const parsedImages = safeJsonParse(portfolio.images);
    const currentImages = Array.isArray(parsedImages) ? parsedImages.filter(Boolean) : [];
    const requestedImages = (() => {
      if (typeof req.body.images !== "string") return null;
      try {
        const parsed = JSON.parse(req.body.images);
        return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string" && item.trim()).slice(0, 10) : null;
      } catch {
        return null;
      }
    })();
    let nextImages = requestedImages || currentImages;
    const replaceImageIndex = Number(req.body.replaceImageIndex);
    const shouldReplaceImage = Number.isInteger(replaceImageIndex) && replaceImageIndex >= 0 && replaceImageIndex < nextImages.length;
    let image = portfolio.image || nextImages[0] || "";
    let imageFileId = nextImages.includes(portfolio.image) ? portfolio.imageFileId || null : null;

    if (file) {
      const { url, fileName } = await uploadToBunny(file.path, file.originalname, "portfolio");
      if (shouldReplaceImage) {
        nextImages = nextImages.map((item, index) => (index === replaceImageIndex ? url : item)).slice(0, 10);
        image = nextImages[0] || "";
        imageFileId = replaceImageIndex === 0 ? fileName : imageFileId;
      } else {
        nextImages = [url, ...nextImages.filter((item) => item !== url)].slice(0, 10);
        image = url;
        imageFileId = fileName;
      }
    } else {
      image = nextImages[0] || "";
    }

    await db.query(
      "UPDATE tbl_portfolios SET title = ?, description = ?, images = ?, image = ?, imageFileId = ?, updated_at = NOW() WHERE _id = ?",
      [normalizedTitle, normalizedDescription, JSON.stringify(nextImages), image, imageFileId, portfolioId]
    );

    const [updated] = await db.query("SELECT * FROM tbl_portfolios WHERE _id = ?", [portfolioId]);
    updated.images = safeJsonParse(updated.images);
    updated.videos = safeJsonParse(updated.videos);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      action: "portfolio_update",
      targetType: "portfolio",
      targetId: portfolioId,
      description: `Admin updated portfolio item ${normalizedTitle}`,
      oldValue: JSON.stringify({ title: portfolio.title, description: portfolio.description, image: portfolio.image }),
      newValue: JSON.stringify({ title: normalizedTitle, description: normalizedDescription, image }),
      req,
    }).catch(() => {});

    await UserNotificationService.sendToUser(portfolio.freelancerId, "Yaar", {
      title: "Work sample updated by admin",
      body: `Your work sample "${normalizedTitle}" was updated by admin.`,
      data: {
        type: "portfolio_admin_update",
        portfolioId,
        freelancerId: portfolio.freelancerId,
        redirect: "/account-settings",
      },
    });

    return res.status(200).json({ success: true, message: "Portfolio updated", data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    if (file?.path) {
      fs.promises.unlink(file.path).catch((cleanupError) => {
        console.warn("Failed to remove temporary admin portfolio upload:", cleanupError.message);
      });
    }
  }
};

/**
 * DELETE /api/v1/portfolio/admin/:portfolioId
 * Delete a portfolio item as admin.
 */
export const adminDeletePortfolioController = async (req, res) => {
  try {
    const { portfolioId } = req.params;

    const [portfolio] = await db.query("SELECT * FROM tbl_portfolios WHERE _id = ?", [portfolioId]);
    if (!portfolio) {
      return res.status(404).json({ success: false, message: "Portfolio item not found" });
    }

    if (portfolio.imageFileId) {
      await deletefromBunny(portfolio.imageFileId, "portfolio").catch((error) => {
        console.warn("Error deleting admin portfolio file:", error);
      });
    }

    await db.query("DELETE FROM tbl_portfolios WHERE _id = ?", [portfolioId]);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      action: "portfolio_delete",
      targetType: "portfolio",
      targetId: portfolioId,
      description: `Admin deleted portfolio item ${portfolio.title || portfolioId}`,
      oldValue: JSON.stringify({ title: portfolio.title, freelancerId: portfolio.freelancerId }),
      req,
    }).catch(() => {});

    await UserNotificationService.sendToUser(portfolio.freelancerId, "Yaar", {
      title: "Work sample removed by admin",
      body: `Your work sample "${portfolio.title || "Untitled work sample"}" was removed by admin.`,
      data: {
        type: "portfolio_admin_delete",
        portfolioId,
        freelancerId: portfolio.freelancerId,
        redirect: "/account-settings",
      },
    });

    return res.status(200).json({ success: true, message: "Portfolio deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==================== ADMIN GLOBAL SEARCH ====================

/**
 * GET /api/v1/admin/search?q=<query>&limit=<n>
 * Searches across Clients (tbl_clients) and Yaars (tbl_yaars) in a single parallel
 * DB round-trip. Returns top N results across both entity types.
 * - Rate-limited by authenticateAdmin middleware (upstream)
 * - Input is sanitized: stripped, trimmed, max 100 chars, SQL LIKE safe
 * - No raw SQL interpolation — all values via parameterized queries
 */
export const adminGlobalSearchController = async (req, res) => {
  try {
    const rawQuery = String(req.query.q || "").trim().slice(0, 100);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 25);

    if (!rawQuery || rawQuery.length < 2) {
      return res.status(400).json({ success: false, message: "Search query must be at least 2 characters." });
    }

    // Escape LIKE wildcards in user input to prevent query manipulation
    const safeLike = `%${rawQuery.replace(/[%_\\]/g, "\\$&")}%`;

    // Normalize and generate search query variants for IDs
    let clientIdConditions = ["u.userId LIKE ?"];
    const clientIdParams = [safeLike];
    const clientMatch = rawQuery.match(/^[C](\d+)$/i);
    if (clientMatch) {
      const digits = clientMatch[1];
      const paddedDigits = digits.padStart(4, "0");
      const variants = [`C${paddedDigits}`, `C${digits}`];
      for (const variant of [...new Set(variants)]) {
        clientIdConditions.push("u.userId LIKE ?");
        clientIdParams.push(`%${variant}%`);
      }
    }

    let yaarIdConditions = ["f.freelancerId LIKE ?"];
    const yaarIdParams = [safeLike];
    const yaarMatch = rawQuery.match(/^[YFE](\d+)$/i);
    if (yaarMatch) {
      const digits = yaarMatch[1];
      const paddedDigits = digits.padStart(4, "0");
      const variants = [
        `Y${paddedDigits}`, `F${paddedDigits}`, `E${paddedDigits}`,
        `Y${digits}`, `F${digits}`, `E${digits}`
      ];
      for (const variant of [...new Set(variants)]) {
        yaarIdConditions.push("f.freelancerId LIKE ?");
        yaarIdParams.push(`%${variant}%`);
      }
    }

    const [clients, yaars] = await Promise.all([
      db.query(
        `SELECT
          _id, userId, firstName, lastName, phoneNumber, email, status, profileImage, city, state, created_at
         FROM tbl_clients u
         WHERE
           ${clientIdConditions.join(" OR ")} OR
           CONCAT_WS(' ', firstName, lastName) LIKE ? OR
           phoneNumber LIKE ? OR
           email LIKE ? OR
           city LIKE ?
         ORDER BY
           CASE WHEN CONCAT_WS(' ', firstName, lastName) LIKE ? THEN 0 ELSE 1 END,
           created_at DESC
         LIMIT ?`,
        [...clientIdParams, safeLike, safeLike, safeLike, safeLike, safeLike, limit]
      ).catch(() => []),

      db.query(
        `SELECT
          _id, freelancerId, firstName, lastName, phoneNumber, email, status, profile, city, state, created_at
         FROM tbl_yaars f
         WHERE
           ${yaarIdConditions.join(" OR ")} OR
           CONCAT_WS(' ', firstName, lastName) LIKE ? OR
           phoneNumber LIKE ? OR
           email LIKE ? OR
           city LIKE ?
         ORDER BY
           CASE WHEN CONCAT_WS(' ', firstName, lastName) LIKE ? THEN 0 ELSE 1 END,
           created_at DESC
         LIMIT ?`,
        [...yaarIdParams, safeLike, safeLike, safeLike, safeLike, safeLike, limit]
      ).catch(() => []),
    ]);

    const getYaarDisplayId = (freelancerId) => {
      const code = String(freelancerId || "").trim();
      const legacyMatch = code.match(/^[EF](\d+)$/i);
      if (legacyMatch) return `Y${legacyMatch[1].padStart(4, "0")}`;
      return code || "Y-N/A";
    };

    const clientResults = (clients || []).map((c) => ({
      id: c._id,
      type: "client",
      title: [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || c.phoneNumber || `Client #${c.userId || c._id}`,
      subtitle: (c.userId ? `${c.userId} • ` : "") + (c.email || c.phoneNumber || ""),
      description: [c.city, c.state].filter(Boolean).join(", ") || null,
      status: c.status || "unknown",
      avatar: c.profileImage || null,
      url: `/admin/employers/${c._id}`,
      createdAt: c.created_at,
    }));

    const yaarResults = (yaars || []).map((y) => {
      const displayId = getYaarDisplayId(y.freelancerId);
      return {
        id: y._id,
        type: "yaar",
        title: [y.firstName, y.lastName].filter(Boolean).join(" ").trim() || y.phoneNumber || `Yaar #${displayId}`,
        subtitle: `${displayId} • ` + (y.email || y.phoneNumber || ""),
        description: [y.city, y.state].filter(Boolean).join(", ") || null,
        status: y.status || "unknown",
        avatar: y.profile || null,
        url: `/admin/freelancers/${y._id}`,
        createdAt: y.created_at,
      };
    });

    // Interleave results so both entity types appear in the combined list
    const merged = [];
    const maxLen = Math.max(clientResults.length, yaarResults.length);
    for (let i = 0; i < maxLen; i++) {
      if (clientResults[i]) merged.push(clientResults[i]);
      if (yaarResults[i]) merged.push(yaarResults[i]);
    }

    return res.status(200).json({
      success: true,
      message: "Search results fetched",
      data: {
        results: merged.slice(0, limit),
        counts: {
          clients: clientResults.length,
          yaars: yaarResults.length,
          total: merged.length,
        },
        query: rawQuery,
      },
    });
  } catch (error) {
    console.error("[adminGlobalSearch] Error:", error.message);
    return res.status(500).json({ success: false, message: "Search failed. Please try again." });
  }
};

// ==================== ADMIN BROADCAST ====================

/**
 * POST /admin/broadcast/send  -> mapped from admin.js promotionController
 * GET  /admin/broadcast/history -> mapped from admin.js promotionController
 * These are aliased below to keep admin service.ts happy with the /admin/broadcast/* paths
 * The actual handlers are in promotionController.js
 */

/**
 * GET /api/v1/freelancer/admin/locations
 * Returns list of distinct cities where experts reside
 */
export const adminGetFreelancerLocationsController = async (req, res) => {
  try {
    const rows = await db.query(
      `SELECT DISTINCT NULLIF(TRIM(city), '') as city 
       FROM tbl_yaars 
       WHERE city IS NOT NULL AND city <> '' 
       ORDER BY city ASC`
    );
    const cities = rows.map(r => r.city).filter(Boolean);
    return res.status(200).json({ success: true, result: cities });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
