import Joi from "joi";
import bcrypt from "bcrypt";
import { joiErrorHandle, handleError, handleSuccess } from "../../utils/responseHandler.js";
import adminModel from "../../models/admin.js";
import { getPermissionsGrouped, getRoleDefaults } from "../../utils/rolePermissions.js";
import auditLogger from "../../utils/auditLogger.js";
import { isPrimaryAdminEmail } from "../../utils/protectedAdmin.js";

/**
 * Get all possible permission keys grouped by module (for UI checkbox rendering)
 */
export const get_permission_config = async (req, res) => {
  try {
    const config = getPermissionsGrouped();
    return handleSuccess(res, 200, "Permission config fetched", config);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

/**
 * Get role default permissions
 */
export const get_role_defaults = async (req, res) => {
  try {
    const { role } = req.query;
    if (!role) return handleError(res, 400, "Role is required");
    
    const defaults = getRoleDefaults(role);
    return handleSuccess(res, 200, "Role defaults fetched", defaults);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

/**
 * Update an admin's role and permissions overrides
 */
export const update_admin_rbac = async (req, res) => {
  try {
    const schema = Joi.object({
      admin_id: Joi.number().required(),
      role: Joi.string().valid('admin', 'manager', 'executive').required(),
      permissions: Joi.object().allow(null).required()
    });

    const { error, value } = schema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const { admin_id, role, permissions } = value;

    // Protection for Super Admin
    const [targetAdmin] = await adminModel.fetch_admin_by_id(admin_id);
    if (targetAdmin && isPrimaryAdminEmail(targetAdmin.email) && req.admin.admin_id !== targetAdmin.admin_id) {
      return handleError(res, 403, "You do not have permission to modify the primary admin's role or permissions");
    }

    // Prevent de-ranking last admin if necessary (omitted for now as per simple req)
    
    await adminModel.update_admin_permissions(admin_id, role, permissions);
    const updatedAdmin = await adminModel.fetch_admin_details(admin_id);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: 'user_management',
      actionType: 'ADMIN_PERMISSIONS_UPDATED',
      targetEntity: 'admin',
      targetId: admin_id,
      targetName: targetAdmin?.full_name || updatedAdmin?.full_name,
      oldValue: { role: targetAdmin?.role, permissions: targetAdmin?.permissions },
      newValue: { role, permissions },
      req,
    });

    return handleSuccess(res, 200, "Admin permissions updated successfully", updatedAdmin);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

/**
 * Delete an admin (for Admin role only)
 */
export const delete_admin = async (req, res) => {
  try {
    const { admin_id } = req.params;
    
    if (parseInt(admin_id) === req.admin.admin_id) {
      return handleError(res, 400, "You cannot delete your own account");
    }

    // Protection for Super Admin
    const [targetAdmin] = await adminModel.fetch_admin_by_id(admin_id);
    if (targetAdmin && isPrimaryAdminEmail(targetAdmin.email)) {
      return handleError(res, 403, "This primary admin account cannot be deleted");
    }

    await adminModel.delete_admin(admin_id);
    return handleSuccess(res, 200, "Admin deleted successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

/**
 * Update an admin's basic details (name, email, optional new password)
 * Only callable by admins with manage_admins permission
 */
export const update_admin = async (req, res) => {
  try {
    const schema = Joi.object({
      full_name: Joi.string().min(2).optional(),
      email: Joi.string().email().optional(),
      password: Joi.string().min(6).optional()
    }).min(1); // at least one field required

    const { error, value } = schema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const { admin_id } = req.params;
    const targetId = parseInt(admin_id, 10);

    // Fetch existing admin
    const [existing] = await adminModel.fetch_admin_by_id(targetId);
    if (!existing) return handleError(res, 404, 'Admin not found');

    // Protection for Super Admin - only self can edit
    if (isPrimaryAdminEmail(existing.email) && req.admin.admin_id !== existing.admin_id) {
      return handleError(res, 403, "You do not have permission to modify the primary admin account");
    }

    const fields = {};

    if (value.full_name) fields.full_name = value.full_name;

    if (value.email) {
      const normalizedEmail = value.email.toLowerCase();
      // Check uniqueness only if email is changing
      if (normalizedEmail !== existing.email) {
        const [dup] = await adminModel.fetch_admin_by_email(normalizedEmail);
        if (dup) return handleError(res, 409, 'Email already in use by another admin');
      }
      fields.email = normalizedEmail;
    }

    if (value.password) {
      fields.password_hash = await bcrypt.hash(value.password, 10);
    }

    await adminModel.update_admin_details(targetId, fields);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: 'user_management',
      actionType: 'ADMIN_UPDATED',
      targetEntity: 'admin',
      targetId: targetId,
      targetName: value.full_name || existing.full_name,
      newValue: { ...fields, password_hash: value.password ? '[CHANGED]' : undefined },
      req
    });

    return handleSuccess(res, 200, 'Admin updated successfully');
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};
