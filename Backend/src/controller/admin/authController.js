import Joi from "joi";
import bcrypt from "bcrypt";
import crypto from "crypto";
import path from "path";
import { fileURLToPath } from 'url';
import 'dotenv/config';

import { joiErrorHandle, handleError, handleSuccess } from "../../utils/responseHandler.js";
import adminModel from "../../models/admin.js";
import { isPrimaryAdminEmail } from "../../utils/protectedAdmin.js";
import { generateAdminAccessToken } from "../../utils/helper.js";
import { sendEmail } from "../../utils/send_mail.js";
import { getEffectivePermissions } from "../../utils/rolePermissions.js";
import auditLogger from "../../utils/auditLogger.js";


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


// Image constants for EJS templates
const image_logo = process.env.LOGO_URL || '/images/logo.png';
const CAR_IMAGE = process.env.CAR_IMAGE_URL || '/images/car.png';
const RIGHT_ICON = process.env.RIGHT_ICON_URL || '/images/success.png';

const normalizePermissionOverrides = (permissions) => {
  if (!permissions) return null;

  if (Array.isArray(permissions)) {
    return permissions.reduce((acc, permission) => {
      if (permission?.module) {
        acc[permission.module] = Boolean(permission.canWrite);
      }
      return acc;
    }, {});
  }

  return permissions;
};

export const admin_login = async (req, res) => {
  try {
    const loginSchema = Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().min(6).required(),
    });

    const { error, value } = loginSchema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const { email, password } = value;

    const [admin] = await adminModel.fetch_admin_by_email(email.toLowerCase());
    if (!admin) {
      auditLogger.logSecurityEvent({
        eventType: 'login_failure',
        details: `Login attempt for non-existent email: ${email}`,
        riskLevel: 'medium',
        req
      });
      return handleError(res, 404, "Admin not found");
    }

    if (!admin.is_active) {
      auditLogger.logSecurityEvent({
        eventType: 'login_failure',
        actorType: 'admin',
        actorId: admin.admin_id,
        actorName: admin.full_name,
        details: 'Login attempt on deactivated account',
        riskLevel: 'high',
        req
      });
      return handleError(res, 403, "Your account has been deactivated");
    }

    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
      auditLogger.logSecurityEvent({
        eventType: 'login_failure',
        actorType: 'admin',
        actorId: admin.admin_id,
        actorName: admin.full_name,
        details: 'Invalid password',
        riskLevel: 'medium',
        req
      });
      return handleError(res, 401, "Invalid credentials");
    }

    await adminModel.update_admin_login(admin.admin_id);

    auditLogger.logSecurityEvent({
      eventType: 'login_success',
      actorType: 'admin',
      actorId: admin.admin_id,
      actorName: admin.full_name,
      req
    });

    const effectivePermissions = getEffectivePermissions(admin.role, admin.permissions);

    const payload = {
      admin_id: admin.admin_id,
      email: admin.email,
      full_name: admin.full_name,
      role: admin.role,
      permissions: effectivePermissions
    };
    const token = await generateAdminAccessToken(payload);

    // Store token hash for single-session login
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await adminModel.update_admin_token_hash(admin.admin_id, tokenHash);

    return handleSuccess(res, 200, "Login successful", {
      token,
      admin: {
        admin_id: admin.admin_id,
        full_name: admin.full_name,
        email: admin.email,
        role: admin.role,
        permissions: effectivePermissions
      }
    });
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const admin_register = async (req, res) => {
  try {
    const registerSchema = Joi.object({
      full_name: Joi.string().trim().min(3).optional(),
      name: Joi.string().trim().min(3).optional(),
      email: Joi.string().email().required(),
      password: Joi.string().min(6).required(),
      role: Joi.string().valid('admin', 'manager', 'executive').optional(),
      type: Joi.string().valid('admin', 'manager', 'executive').optional(),
      status: Joi.string().optional(),
      permissions: Joi.alternatives().try(
        Joi.object(),
        Joi.array().items(Joi.object({
          module: Joi.string().required(),
          canWrite: Joi.boolean().required()
        }))
      ).optional()
    }).or('full_name', 'name');

    const { error, value } = registerSchema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const full_name = value.full_name || value.name;
    const role = value.role || value.type || 'manager';
    const { email, password } = value;
    let isBootstrapAdminCreate = false;

    if (!req.admin) {
      const adminCount = await adminModel.count_admins();
      if (adminCount > 0) {
        return handleError(res, 403, "Admin creation requires an authenticated admin account");
      }
      isBootstrapAdminCreate = true;
    }

    if (role === 'admin' && req.admin?.role !== 'admin' && !isBootstrapAdminCreate) {
      return handleError(res, 403, "Only a full admin can create another full admin account");
    }

    const [existingAdmin] = await adminModel.fetch_admin_by_email(email.toLowerCase());
    if (existingAdmin) {
      return handleError(res, 409, "Email already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const adminData = {
      full_name,
      email: email.toLowerCase(),
      password_hash: hashedPassword,
      role,
      permissions: value.permissions ? JSON.stringify(normalizePermissionOverrides(value.permissions)) : null,
      created_by: req.admin?.admin_id || null,
      is_active: true
    };

    const result = await adminModel.create_admin(adminData);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: 'user_management',
      actionType: 'ADMIN_REGISTERED',
      targetEntity: 'admin',
      targetId: result.insertId,
      targetName: full_name,
      newValue: { full_name, email, role },
      req
    });

    const [createdAdmin] = await adminModel.fetch_admin_by_id(result.insertId);
    if (createdAdmin) {
      delete createdAdmin.password_hash;
    }

    return handleSuccess(res, 201, "Admin created successfully", createdAdmin || {
      admin_id: result.insertId,
      full_name,
      email: email.toLowerCase(),
      role
    });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return handleError(res, 409, "Email already exists");
    }
    return handleError(res, 500, error.message);
  }
};

export const get_profile = async (req, res) => {
  try {
    const [adminInfo] = await adminModel.fetch_admin_by_id(req.admin.admin_id);
    if (!adminInfo) return handleError(res, 404, "Admin not found");

    const effectivePermissions = getEffectivePermissions(adminInfo.role, adminInfo.permissions);
    delete adminInfo.password_hash;
    adminInfo.permissions = effectivePermissions;

    return handleSuccess(res, 200, "Profile fetched successfully", adminInfo);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const update_profile = async (req, res) => {
  try {
    const updateSchema = Joi.object({
      full_name: Joi.string().min(3).required()
    });

    const { error, value } = updateSchema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const admin = req.admin;
    const { full_name } = value;

    await adminModel.update_admin_profile(admin.admin_id, full_name);

    const [updatedAdmin] = await adminModel.fetch_admin_by_id(admin.admin_id);
    if (!updatedAdmin) return handleError(res, 404, "Update failed: could not retrieve profile");

    const effectivePermissions = getEffectivePermissions(updatedAdmin.role, updatedAdmin.permissions);
    delete updatedAdmin.password_hash;
    updatedAdmin.permissions = effectivePermissions;

    return handleSuccess(res, 200, "Profile updated successfully", updatedAdmin);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const change_password = async (req, res) => {
  try {
    const changePasswordSchema = Joi.object({
      current_password: Joi.string().min(6).required(),
      new_password: Joi.string().min(6).required()
    });

    const { error, value } = changePasswordSchema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const admin = req.admin;
    const { current_password, new_password } = value;

    const [adminInfo] = await adminModel.fetch_admin_by_id(admin.admin_id);

    const isMatch = await bcrypt.compare(current_password, adminInfo.password_hash);
    if (!isMatch) {
      return handleError(res, 400, "Current password is incorrect", { errorCode: "INVALID_CURRENT_PASSWORD" });
    }

    if (current_password === new_password) {
      return handleError(res, 400, "New password must be different from current password");
    }

    const hashedPassword = await bcrypt.hash(new_password, 10);
    await adminModel.update_admin_password(adminInfo.admin_id, hashedPassword);

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: 'auth',
      actionType: 'PASSWORD_CHANGED',
      targetEntity: 'admin',
      targetId: adminInfo.admin_id,
      req
    });

    return handleSuccess(res, 200, "Password changed successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const get_all_admins = async (req, res) => {
  try {
    const admins = await adminModel.fetch_all_admins();
    return handleSuccess(res, 200, "Admins fetched successfully", admins);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const update_admin_status = async (req, res) => {
  try {
    const statusSchema = Joi.object({
      admin_id: Joi.number().integer().required(),
      is_active: Joi.boolean().required()
    });

    const { error, value } = statusSchema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const { admin_id, is_active } = value;

    if (!isPrimaryAdminEmail(req.admin?.email)) {
      return handleError(res, 403, "Only the primary admin can activate or deactivate admin accounts");
    }

    const [admin] = await adminModel.fetch_admin_by_id(admin_id);
    if (!admin) {
      return handleError(res, 404, "Admin not found");
    }

    // Protection for Super Admin
    if (isPrimaryAdminEmail(admin.email) && is_active === false) {
      return handleError(res, 403, "The primary admin account cannot be deactivated");
    }

    await adminModel.update_admin_status(admin_id, is_active);

    return handleSuccess(res, 200, `Admin ${is_active ? 'activated' : 'deactivated'} successfully`);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const forgot_password = async (req, res) => {
  try {
    const forgotPasswordSchema = Joi.object({
      email: Joi.string().email().required()
    });

    const { error, value } = forgotPasswordSchema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const { email } = value;

    const [admin] = await adminModel.fetch_admin_by_email(email.toLowerCase());
    if (!admin) {
      // For security, return success even if admin not found
      return handleSuccess(res, 200, "Password reset link has been sent to your registered email address");
    }

    // Generate reset token
    const crypto = await import('crypto');
    const resetToken = crypto.randomBytes(32).toString('hex');
    const tokenExpiry = new Date(Date.now() + 3600000); // 1 hour from now

    // Save token to admin table
    await adminModel.update_admin_reset_password_token(admin.admin_id, resetToken, tokenExpiry);

    // Generate reset link - Use backend server URL for GET route
    const protocol = req.protocol || 'http';
    const host = req.get('host') || 'localhost:4000';
    const resetLink = `${protocol}://${host}/admin/reset-password?token=${resetToken}`;

    const emailHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; background: #ffffff; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 40px 30px; border-radius: 0 0 10px 10px; }
          .button { 
            display: inline-block; 
            padding: 14px 40px; 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
            color: white !important; 
            text-decoration: none; 
            border-radius: 8px; 
            margin: 25px 0;
            font-weight: 600;
            font-size: 16px;
            box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
          }
          .button:hover {
            box-shadow: 0 6px 16px rgba(102, 126, 234, 0.4);
          }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
          .warning { 
            background: #fff3cd; 
            border-left: 4px solid #ffc107; 
            padding: 15px; 
            margin: 20px 0;
            border-radius: 4px;
          }
          .note {
            background: #e0e7ff;
            border-left: 4px solid #667eea;
            padding: 12px;
            margin: 20px 0;
            border-radius: 4px;
            font-size: 14px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">🔐 Password Reset Request</h1>
          </div>
          <div class="content">
            <p style="font-size: 16px;">Hi <strong>${admin.full_name}</strong>,</p>
            <p style="font-size: 15px;">We received a request to reset your password for your InstaYaar admin account.</p>
            <p style="font-size: 15px;">Click the button below to reset your password:</p>
            
            <div style="text-align: center;">
              <a href="${resetLink}" class="button">Reset Password</a>
            </div>

            <div class="note">
              <strong>💡 Note:</strong> If the button doesn't work, please contact support.
            </div>
            
            <div class="warning">
              <strong>⚠️ Important:</strong>
              <ul style="margin: 10px 0; padding-left: 20px;">
                <li>This link will expire in <strong>1 hour</strong></li>
                <li>If you didn't request this, please ignore this email</li>
                <li>Your password won't change until you create a new one</li>
              </ul>
            </div>
            <p style="font-size: 14px; color: #666;">For security reasons, this link can only be used once.</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} InstaYaar - Admin Portal</p>
            <p>This is an automated email, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      await sendEmail({
        to: admin.email,
        subject: '🔐 Password Reset Request - InstaYaar Admin',
        html: emailHTML
      });
      console.log(`✅ Password reset email sent to ${admin.email}`);
    } catch (emailError) {
      console.error('❌ Failed to send password reset email:', emailError);
      // Don't fail the request if email fails, token is still created
    }

    return handleSuccess(res, 200, "Password reset link has been sent to your registered email address", {
      // Return token in development mode only
      ...(process.env.NODE_ENV === 'development' && { reset_token: resetToken })
    });
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const forgot_password_page = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return handleError(res, 400, "Token is required");
    }

    // Validate the token exists and is not expired
    const [admin] = await adminModel.fetch_admin_by_reset_password_token(token);

    if (!admin) {
      return handleError(res, 400, "Invalid or expired token");
    }

    // Check if token has expired
    if (admin.reset_password_token_expiry && new Date() > new Date(admin.reset_password_token_expiry)) {
      return handleError(res, 400, "Token has expired");
    }

    return res.render("reset_password/en.ejs", {
      image_logo,
      car_image: CAR_IMAGE,
      token: token
    });
  } catch (error) {
    console.error("Error rendering forgot password page:", error);
    return handleError(res, 500, "An error occurred while rendering the page");
  }
};

export const reset_password = async (req, res) => {
  try {
    const resetPasswordSchema = Joi.object({
      token: Joi.string().required(),
      newPassword: Joi.string().min(8).required().messages({
        "string.min": "Password must be at least 8 characters long",
        "any.required": "New password is required",
      }),
    });

    const { error, value } = resetPasswordSchema.validate(req.body);
    if (error) return joiErrorHandle(res, error);

    const { token, newPassword } = value;
    const [admin] = await adminModel.fetch_admin_by_reset_password_token(token);

    if (!admin) {
      return handleError(res, 400, "Invalid or expired token");
    }

    const isSamePassword = await bcrypt.compare(newPassword, admin.password_hash);
    if (isSamePassword) {
      return handleError(res, 400, "Password cannot be the same as the previous password.");
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await adminModel.update_admin_reset_password_token(admin.admin_id, null, null);
    await adminModel.update_admin_password(admin.admin_id, hashedPassword);

    return handleSuccess(res, 200, "Password reset successfully.");
  } catch (error) {
    console.error("Error in reset password controller:", error);
    return handleError(res, 500, error.message);
  }
};

export const render_success_reset = async (req, res) => {
  try {
    return res.render("success_reset/en.ejs", {
      image_logo,
      right_icon: RIGHT_ICON
    });
  } catch (error) {
    console.error("Error rendering success reset page:", error);
    return handleError(res, 500, "An error occurred while rendering the success page");
  }
};
