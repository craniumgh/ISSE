/**
 * @fileoverview Audit Middleware — Auto-logs admin actions after response.
 * @description Intercepts response finish event to record audit log without blocking main flow.
 */

import auditLogger from '../utils/auditLogger.js';

/**
 * Filter sensitive fields from body/params/query for logging.
 * (Redacts passwords, tokens, etc.)
 */
const redact = (data) => {
  if (!data || typeof data !== 'object') return data;
  const sensitiveKeys = ['password', 'confirmPassword', 'otp', 'token', 'secret', 'pin', 'oldPassword', 'newPassword'];
  const clean = Array.isArray(data) ? [...data] : { ...data };
  
  for (const key in clean) {
    if (sensitiveKeys.includes(key)) {
      clean[key] = '[REDACTED]';
    } else if (typeof clean[key] === 'object') {
      clean[key] = redact(clean[key]);
    }
  }
  return clean;
};

/**
 * Audit Middleware
 * Hooks into res.on('finish') to log the action after it's completed.
 */
const auditMiddleware = (req, res, next) => {
  // Only audit mutating methods (POST, PUT, DELETE, PATCH) or specific GET reports
  const isMutating = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method);
  const isTargetRoot = req.path.startsWith('/admin') || req.baseUrl.startsWith('/admin');

  if (!isTargetRoot || !isMutating) {
    return next();
  }

  // Pre-fetch 'oldValue' if possible (useful for updates) 
  // Note: For now we let individual controllers handle detail-rich oldValue,
  // but we can capture req.body as 'newValue' and req.params as part of metadata.
  
  res.on('finish', () => {
    // Only log if admin is authenticated (req.admin is set by authMiddleware)
    if (req.admin) {
      const { category, actionType } = inferActionDetails(req);
      
      const status = res.statusCode >= 200 && res.statusCode < 300 ? 'success' : 'failure';
      
      // Extract Target ID from URL params if common names used
      const targetId = req.params.user_id || req.params.id || req.params.report_id || req.params.subscription_id || req.params.plan_id || null;
      const targetEntity = inferTargetEntity(req.path);

      auditLogger.log({
        actor: auditLogger.actorFromAdmin(req),
        category,
        actionType,
        targetEntity,
        targetId,
        newValue: redact(req.body),
        req,
        status,
        errorMessage: status === 'failure' ? `HTTP ${res.statusCode}` : null,
        metadata: {
          path: req.originalUrl,
          method: req.method,
          query: redact(req.query),
          params: redact(req.params),
          statusCode: res.statusCode
        }
      });
    }
  });

  next();
};

/**
 * Infer action category and type from request path/method
 */
function inferActionDetails(req) {
  const method = req.method.toUpperCase();
  const path = req.baseUrl + req.path; // e.g., /admin/users/approve

  // User Management
  if (path.includes('/users/approve')) return { category: 'user_management', actionType: 'USER_APPROVED' };
  if (path.includes('/users/reject')) return { category: 'user_management', actionType: 'USER_REJECTED' };
  if (path.includes('/users/suspend')) return { category: 'user_management', actionType: 'USER_SUSPENDED' };
  if (path.includes('/users/block')) return { category: 'user_management', actionType: 'USER_BLOCKED' };
  if (path.includes('/users/unblock')) return { category: 'user_management', actionType: 'USER_UNBLOCKED' };
  if (path.includes('/users/restore')) return { category: 'user_management', actionType: 'USER_RESTORED' };
  if (path.includes('/users') && method === 'DELETE') return { category: 'user_management', actionType: 'USER_DELETED' };
  if (path.includes('/users') && method === 'PUT') return { category: 'user_management', actionType: 'USER_UPDATED' };

  // Subscriptions & Plans
  if (path.includes('/subscription-plans') || path.includes('/plans')) {
    if (method === 'POST') return { category: 'subscription', actionType: 'PLAN_CREATED' };
    if (method === 'PUT') return { category: 'subscription', actionType: 'PLAN_UPDATED' };
    if (method === 'DELETE') return { category: 'subscription', actionType: 'PLAN_DELETED' };
  }
  if (path.includes('/subscriptions')) {
    if (path.includes('/activate')) return { category: 'subscription', actionType: 'SUBSCRIPTION_ACTIVATED' };
    if (path.includes('/cancel')) return { category: 'subscription', actionType: 'SUBSCRIPTION_CANCELLED' };
    if (method === 'PUT') return { category: 'subscription', actionType: 'SUBSCRIPTION_UPDATED' };
  }

  // Reports
  if (path.includes('/reports/review')) return { category: 'report_management', actionType: 'REPORT_REVIEWED' };
  if (path.includes('/reports/dismiss')) return { category: 'report_management', actionType: 'REPORT_DISMISSED' };

  // Verification
  if (path.includes('/verify-document')) return { category: 'document_verification', actionType: 'DOCUMENT_VERIFIED' };

  // Matches
  if (path.includes('/matches') || path.includes('/manual-matches')) {
    if (method === 'POST') return { category: 'match_management', actionType: 'MATCH_CREATED' };
    if (method === 'DELETE') return { category: 'match_management', actionType: 'MATCH_DELETED' };
  }

  // Promo Codes
  if (path.includes('/promo-codes')) {
    if (method === 'POST') return { category: 'promo_code', actionType: 'PROMO_CREATED' };
    if (method === 'PUT') return { category: 'promo_code', actionType: 'PROMO_UPDATED' };
    if (method === 'DELETE') return { category: 'promo_code', actionType: 'PROMO_DELETED' };
  }

  // Settings
  if (path.includes('/settings')) return { category: 'settings', actionType: 'SETTINGS_UPDATED' };

  // FAQ/MCQ
  if (path.includes('/faq')) return { category: 'faq', actionType: `${method}_FAQ` };
  if (path.includes('/mcq')) return { category: 'mcq', actionType: `${method}_MCQ` };

  return { category: 'system', actionType: `${method}_${path.replace(/\//g, '_').toUpperCase()}` };
}

/**
 * Infer target entity from path
 */
function inferTargetEntity(path) {
  if (path.includes('/users')) return 'user';
  if (path.includes('/plans')) return 'plan';
  if (path.includes('/subscriptions')) return 'subscription';
  if (path.includes('/reports')) return 'report';
  if (path.includes('/matches')) return 'match';
  if (path.includes('/promo-codes')) return 'promo_code';
  if (path.includes('/settings')) return 'settings';
  if (path.includes('/faq')) return 'faq';
  if (path.includes('/mcq')) return 'mcq';
  return null;
}

export default auditMiddleware;
