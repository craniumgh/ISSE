/**
 * @fileoverview Centralized Audit Logger Utility
 * @description Fire-and-forget async logger. All audit inserts are non-blocking —
 *              they must NEVER throw or delay the main API response.
 *
 * Usage:
 *   import auditLogger from '../utils/auditLogger.js';
 *   auditLogger.log({ actor, category, actionType, targetEntity, targetId, oldValue, newValue, req, status });
 */ 

import db from '../config/db.js';
import crypto from 'crypto';

// ─── PII fields to strip before storing in old_value / new_value ────────────
const SENSITIVE_FIELDS = [
  'password_hash', 'otp_code', 'temp_password_token',
  'otp_expiry', 'token', 'secret', 'pin'
];

let auditColumnCache = null;

async function getAuditColumnSet() {
  if (auditColumnCache) return auditColumnCache;
  const columns = await db.query('SHOW COLUMNS FROM tbl_audit_logs');
  auditColumnCache = new Set(columns.map((column) => column.Field));
  return auditColumnCache;
}

/**
 * Recursively strip PII fields from an object before JSON storage.
 * @param {object|null} data
 * @returns {object|null}
 */
function sanitizeForLog(data) {
  if (!data || typeof data !== 'object') return data;
  const clean = { ...data };
  for (const field of SENSITIVE_FIELDS) {
    if (field in clean) clean[field] = '[REDACTED]';
  }
  return clean;
}

/**
 * Map an Express request to a human-readable action type and category.
 * Falls back to method + path if no known mapping exists.
 * @param {import('express').Request} req
 * @returns {{ category: string, actionType: string }}
 */
function inferActionFromRequest(req) {
  const method = req.method?.toUpperCase();
  const path = req.route?.path || req.path || '';

  const map = {
    'POST /users/approve':          { category: 'user_management',       actionType: 'USER_APPROVED' },
    'POST /users/reject':           { category: 'user_management',       actionType: 'USER_REJECTED' },
    'POST /users/suspend':          { category: 'user_management',       actionType: 'USER_SUSPENDED' },
    'POST /users/block':            { category: 'user_management',       actionType: 'USER_BLOCKED' },
    'POST /users/unblock':          { category: 'user_management',       actionType: 'USER_UNBLOCKED' },
    'DELETE /users/:id':            { category: 'user_management',       actionType: 'USER_DELETED' },
    'POST /users/restore':          { category: 'user_management',       actionType: 'USER_RESTORED' },
    'PUT /users/:id':               { category: 'user_management',       actionType: 'USER_UPDATED' },
    'POST /reports/review':         { category: 'report_management',     actionType: 'REPORT_REVIEWED' },
    'POST /reports/dismiss':        { category: 'report_management',     actionType: 'REPORT_DISMISSED' },
    'POST /login':                  { category: 'auth',                  actionType: 'ADMIN_LOGIN' },
    'POST /logout':                 { category: 'auth',                  actionType: 'ADMIN_LOGOUT' },
    'POST /subscriptions':          { category: 'subscription',          actionType: 'SUBSCRIPTION_CREATED' },
    'PUT /subscriptions/:id':       { category: 'subscription',          actionType: 'SUBSCRIPTION_UPDATED' },
    'DELETE /subscriptions/:id':    { category: 'subscription',          actionType: 'SUBSCRIPTION_CANCELLED' },
    'POST /subscriptions/:id/activate': { category: 'subscription',     actionType: 'SUBSCRIPTION_ACTIVATED' },
    'POST /plans':                  { category: 'subscription',          actionType: 'PLAN_CREATED' },
    'PUT /plans/:id':               { category: 'subscription',          actionType: 'PLAN_UPDATED' },
    'DELETE /plans/:id':            { category: 'subscription',          actionType: 'PLAN_DELETED' },
    'POST /documents/verify':       { category: 'document_verification', actionType: 'DOCUMENT_VERIFIED' },
    'POST /matches':                { category: 'match_management',      actionType: 'MATCH_CREATED' },
    'DELETE /matches/:id':          { category: 'match_management',      actionType: 'MATCH_DELETED' },
    'POST /promo-codes':            { category: 'promo_code',            actionType: 'PROMO_CREATED' },
    'PUT /promo-codes/:id':         { category: 'promo_code',            actionType: 'PROMO_UPDATED' },
    'DELETE /promo-codes/:id':      { category: 'promo_code',            actionType: 'PROMO_DELETED' },
    'PUT /settings':                { category: 'settings',              actionType: 'SETTINGS_UPDATED' },
    'POST /faqs':                   { category: 'faq',                   actionType: 'FAQ_CREATED' },
    'PUT /faqs/:id':                { category: 'faq',                   actionType: 'FAQ_UPDATED' },
    'DELETE /faqs/:id':             { category: 'faq',                   actionType: 'FAQ_DELETED' },
    'POST /mcqs':                   { category: 'mcq',                   actionType: 'MCQ_CREATED' },
    'PUT /mcqs/:id':                { category: 'mcq',                   actionType: 'MCQ_UPDATED' },
    'DELETE /mcqs/:id':             { category: 'mcq',                   actionType: 'MCQ_DELETED' },
  };

  const key = `${method} ${path}`;
  return map[key] || { category: 'system', actionType: `${method}_${path.replace(/\//g, '_').toUpperCase()}` };
}

const auditLogger = {
  /**
   * Log an audit event. Non-blocking — errors are swallowed and only logged
   * to console so they never affect API responses.
   *
   * @param {object} opts
   * @param {{ actor_type: 'admin'|'user'|'system', actor_id: number, actor_name?: string, actor_role?: string }} opts.actor
   * @param {string} opts.category  - action_category enum value
   * @param {string} opts.actionType - action_type string
   * @param {string} [opts.targetEntity] - e.g. 'user', 'subscription'
   * @param {string|number} [opts.targetId]
   * @param {string} [opts.targetName]
   * @param {string} [opts.description]
   * @param {object} [opts.oldValue]
   * @param {object} [opts.newValue]
   * @param {import('express').Request} [opts.req]
   * @param {'success'|'failure'} [opts.status]
   * @param {string} [opts.errorMessage]
   * @param {object} [opts.metadata]
   */
  /**
   * Log an audit event.
   *
   * @param {object} opts
   * @param {object} opts.actor
   * @param {string} opts.category  - action_category enum value
   * @param {string} opts.actionType - action_type string
   * @param {string} [opts.targetEntity] - e.g. 'client', 'expert', 'user'
   * @param {string|number} [opts.targetId]
   * @param {string} [opts.targetName]
   * @param {string} [opts.description]
   * @param {object} [opts.oldValue]
   * @param {object} [opts.newValue]
   * @param {import('express').Request} [opts.req]
   * @param {string} [opts.ip]
   * @param {string} [opts.userAgent]
   * @param {'success'|'failure'} [opts.status]
   * @param {string} [opts.errorMessage]
   * @param {object} [opts.metadata]
   */
  async log({
    actor,
    category = 'general',
    actionType,
    targetEntity = null,
    targetId = null,
    targetName = null,
    description = null,
    oldValue = null,
    newValue = null,
    req = null,
    ip = null,
    userAgent = null,
    status = 'success',
    errorMessage = null,
    metadata = null,
  }) {
    const actorId = actor?.actor_id || actor?.id || actor?._id || null;
    const actorType = actor?.actor_type || actor?.type || (actor?.role ? String(actor.role).toLowerCase() : 'system');
    const actorName = actor?.actor_name || actor?.name || actor?.displayName || (actorId ? String(actorId) : 'System');
    const actorRole = actor?.actor_role || actor?.role || actorType;

    const resolvedIp = ip || (req ? (req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || null) : null);
    const resolvedUserAgent = userAgent || (req ? (typeof req.get === 'function' ? req.get('user-agent') : req.headers?.['user-agent']) || null : null);

    let normalizedActorType = 'system';
    const rawActorType = String(actorType).toLowerCase();
    if (['admin', 'staff', 'superadmin', 'manager'].includes(rawActorType)) {
      normalizedActorType = 'admin';
    } else if (['user', 'client', 'freelancer', 'expert', 'yaar', 'customer'].includes(rawActorType)) {
      normalizedActorType = 'user';
    }

    const validCategories = new Set([
      'user_management', 'subscription', 'match_management', 'document_verification',
      'report_management', 'auth', 'settings', 'promo_code', 'faq', 'mcq', 'system'
    ]);
    const normalizedCategory = validCategories.has(category) ? category : 'system';

    const executeInsert = async () => {
      try {
        const columnSet = await getAuditColumnSet();
        const payload = {
          _id: crypto.randomBytes(12).toString('hex'),
          action: actionType,
          details: description || targetName || targetEntity || actionType,
          performedBy: actorName || actorId || 'system',
          actor_type: normalizedActorType,
          actor_id: null,
          actor_name: actorName,
          actor_role: actorRole,
          action_category: normalizedCategory,
          action_type: actionType,
          target_entity: targetEntity,
          target_id: targetId !== null && targetId !== undefined ? String(targetId) : null,
          target_name: targetName || null,
          description,
          old_value: oldValue ? JSON.stringify(sanitizeForLog(oldValue)) : null,
          new_value: newValue ? JSON.stringify(sanitizeForLog(newValue)) : null,
          ip_address: resolvedIp,
          user_agent: resolvedUserAgent,
          status,
          error_message: errorMessage,
          metadata: metadata ? JSON.stringify(sanitizeForLog(metadata)) : null,
        };
        const fields = Object.keys(payload).filter((field) => columnSet.has(field));
        const placeholders = fields.map(() => '?').join(', ');
        const values = fields.map((field) => payload[field]);

        await db.query(
          `INSERT INTO tbl_audit_logs (${fields.join(', ')}) VALUES (${placeholders})`,
          values
        );
        return payload;
      } catch (err) {
        console.error('[AuditLogger] Failed to write audit log:', err.message);
        return null;
      }
    };

    return executeInsert();
  },

  /**
   * Log a security event (login attempt, lockout, etc.)
   * @param {object} opts
   */
  async logSecurityEvent({
    eventType,
    actorType = 'admin',
    actorId = null,
    actorName = null,
    req = null,
    riskLevel = 'low',
    details = null,
  }) {
    try {
      const ip = req
        ? (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || null)
        : null;
      const userAgent = req ? req.get('user-agent') || null : null;

      await db.query(
        `INSERT INTO tbl_security_events
          (event_type, actor_type, actor_id, actor_name, ip_address, user_agent, risk_level, details)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [eventType, actorType, actorId, actorName, ip, userAgent, riskLevel, details]
      );
    } catch (err) {
      console.error('[AuditLogger] Failed to write security event:', err.message);
    }
  },

  /**
   * Build actor object from an Express admin request.
   * @param {import('express').Request} req
   * @returns {{ actor_type: 'admin', actor_id: string, actor_name: string, actor_role: string }}
   */
  actorFromAdmin(req) {
    const admin = req?.admin;
    return {
      actor_type: 'admin',
      actor_id: admin?.admin_id || admin?._id || 'admin',
      actor_name: admin?.full_name || admin?.name || admin?.email || 'Admin',
      actor_role: admin?.role || 'admin',
    };
  },

  /**
   * Build actor object from an Express user request.
   * @param {import('express').Request} req
   * @returns {{ actor_type: 'client'|'expert'|'user', actor_id: string, actor_name: string, actor_role: string }}
   */
  actorFromUser(req) {
    const user = req?.user || req?.client || req?.expert || req?.freelancer;
    const isExpert = Boolean(req?.expert || req?.freelancer || user?.role === 'expert' || user?.role === 'freelancer');
    return {
      actor_type: isExpert ? 'expert' : 'client',
      actor_id: user?._id || user?.id || req?.userId,
      actor_name: [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.displayName || user?.name || user?.phoneNumber || 'User',
      actor_role: isExpert ? 'expert' : 'client',
    };
  },
};

export default auditLogger;
