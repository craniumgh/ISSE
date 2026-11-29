import jwt from "jsonwebtoken";
import crypto from "crypto";
import adminModel from "../models/admin.js";
import { handleError } from "../utils/responseHandler.js";
import { getEffectivePermissions } from "../utils/rolePermissions.js";
import { t } from "../utils/localization.js";

const JWT_SECRET_ADMIN = process.env.JWT_SECRET_ADMIN;

const canUseAdminQueryToken = (req) => {
  if (req.method !== "GET") return false;
  const path = req.originalUrl || req.url || "";
  return path.includes("/api/v1/invoices/admin/preview-booking")
    || path.includes("/api/v1/invoices/admin/download-preview-booking");
};

const getAdminBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length).trim();
  }

  if (canUseAdminQueryToken(req) && typeof req.query.token === "string") {
    return req.query.token.trim();
  }

  return "";
};

export const authenticateAdmin = async (req, res, next) => {
  try {
    const token = getAdminBearerToken(req);
    if (!token) return handleError(res, 401, t("token_not_provided", 'en'), { errorCode: "TOKEN_NOT_PROVIDED" });

    const decoded = jwt.verify(token, JWT_SECRET_ADMIN);

    if (!decoded?.admin_id) return handleError(res, 401, t("invalid_token_format", 'en'), { errorCode: "INVALID_TOKEN_FORMAT" });

    const [admin] = await adminModel.fetch_admin_by_id(decoded.admin_id);
    if (!admin) return handleError(res, 401, t("admin_not_found", 'en'), { errorCode: "ADMIN_NOT_FOUND" });

    if (!admin.is_active) {
      return handleError(res, 403, t("admin_deactivated", 'en'), { errorCode: "ADMIN_DEACTIVATED" });
    }

    // Single-device login check for admin
    if (admin.current_token_hash) {
      const incomingHash = crypto.createHash('sha256').update(token).digest('hex');
      if (incomingHash !== admin.current_token_hash) {
        return res.status(401).json({
          success: false,
          message: t("session_expired", 'en'),
          errorCode: "SESSION_EXPIRED"
        });
      }
    }

    req.admin = {
      ...admin,
      permissions: getEffectivePermissions(admin.role, admin.permissions)
    };
    next();
  } catch (error) {
    return handleError(res, 401, t("access_forbidden", 'en'), { errorCode: "INVALID_TOKEN" });
  }
};


/**
 * Middleware factory to enforce specific permissions.
 * Must be used AFTER authenticateAdmin.
 * 
 * @param {string|string[]} permissionKey - Key or allowed keys from PERMISSIONS in rolePermissions.js
 */
export const requirePermission = (permissionKey) => {
  return (req, res, next) => {
    try {
      const admin = req.admin;
      if (!admin) {
        return handleError(res, 401, t("admin_auth_required", 'en'));
      }

      const allowedPermissions = Array.isArray(permissionKey) ? permissionKey : [permissionKey];
      const hasAllowedPermission = allowedPermissions.some((key) => admin.permissions?.[key]);

      // Check if at least one required permission exists and is true
      if (!hasAllowedPermission) {
        const permissionLabel = allowedPermissions
          .map((key) => key.toLowerCase().replace(/_/g, ' '))
          .join(" or ");
        return handleError(res, 403, t("permission_denied", 'en', { permission: permissionLabel }));
      }

      next();
    } catch (error) {
      return handleError(res, 500, error.message);
    }
  };
};
