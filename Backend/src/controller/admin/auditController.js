/**
 * @fileoverview Audit Controller — API endpoints for managing and retrieving audit data.
 */

import Joi from 'joi';
import auditModel from '../../models/audit.js';
import { handleSuccess, handleError, joiErrorHandle } from '../../utils/responseHandler.js';

/**
 * Get all audit logs with filters
 */
export const get_audit_logs = async (req, res) => {
  try {
    const schema = Joi.object({
      actor_id: Joi.number().optional().allow(null, ''),
      actor_type: Joi.string().valid('admin', 'user', 'system').optional().allow(''),
      action_category: Joi.string().optional().allow(''),
      action_type: Joi.string().optional().allow(''),
      status: Joi.string().valid('success', 'failure').optional().allow(''),
      start_date: Joi.string().optional().allow(''),
      end_date: Joi.string().optional().allow(''),
      search: Joi.string().optional().allow(''),
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(500).default(50),
    });

    const { error, value } = schema.validate(req.query);
    if (error) return joiErrorHandle(res, error);

    const { page, limit, ...filters } = value;
    const offset = (page - 1) * limit;

    const { logs, total } = await auditModel.fetchAuditLogs({ ...filters, limit, offset });

    return handleSuccess(res, 200, "Audit logs fetched successfully", {
      logs,
      pagination: { total, page, limit, total_pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};

/**
 * Get actions performed by a specific admin
 */
export const get_admin_actions = async (req, res) => {
  try {
    const { admin_id } = req.params;
    const schema = Joi.object({
      start_date: Joi.string().optional(),
      end_date: Joi.string().optional(),
      action_category: Joi.string().optional(),
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(500).default(50),
    });

    const { error, value } = schema.validate(req.query);
    if (error) return joiErrorHandle(res, error);

    const { page, limit, ...filters } = value;
    const offset = (page - 1) * limit;

    const { logs, summary } = await auditModel.fetchAdminActions(admin_id, { ...filters, limit, offset });

    return handleSuccess(res, 200, "Admin actions fetched successfully", { logs, summary });
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};

/**
 * Get complete event timeline for a user
 */
export const get_user_timeline = async (req, res) => {
  try {
    const { user_id } = req.params;
    const timeline = await auditModel.fetchUserTimeline(user_id);
    return handleSuccess(res, 200, "User timeline fetched successfully", timeline);
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};

/**
 * Get summary KPIs of audit logs (used for dashboard charts)
 */
export const get_audit_summary = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    const summary = await auditModel.fetchAuditSummary({ start_date, end_date });
    return handleSuccess(res, 200, "Audit summary fetched successfully", summary);
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};

/**
 * Get security events logs
 */
export const get_security_events = async (req, res) => {
  try {
    const schema = Joi.object({
      event_type: Joi.string().optional().allow(''),
      risk_level: Joi.string().valid('low', 'medium', 'high', 'critical').optional().allow(''),
      resolved: Joi.string().valid('0', '1').optional().allow(''),
      start_date: Joi.string().optional().allow(''),
      end_date: Joi.string().optional().allow(''),
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(500).default(50),
    });

    const { error, value } = schema.validate(req.query);
    if (error) return joiErrorHandle(res, error);

    const { page, limit, ...filters } = value;
    const offset = (page - 1) * limit;

    const { events, total } = await auditModel.fetchSecurityEvents({ ...filters, limit, offset });

    return handleSuccess(res, 200, "Security events fetched successfully", {
      events,
      pagination: { total, page, limit }
    });
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};

/**
 * Resolve a security event
 */
export const resolve_security_event = async (req, res) => {
  try {
    const { event_id } = req.params;
    const admin = req.admin;

    await auditModel.resolveSecurityEvent(event_id, admin.admin_id);

    return handleSuccess(res, 200, "Security event marked as resolved");
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};

/**
 * Get full platform analytics report
 */
export const get_platform_report = async (req, res) => {
  try {
    const { range, type } = req.query; // range: 7d, 30d, 90d, custom
    const { start_date, end_date } = req.query;

    const report = await auditModel.fetchPlatformReportClean(start_date, end_date);
    
    return handleSuccess(res, 200, "Platform report generated successfully", report);
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};

/**
 * Export audit logs to CSV
 */
export const export_audit_logs = async (req, res) => {
  try {
    const { start_date, end_date, action_category } = req.query;
    
    // Fetch logs (limit 10k for CSV export to avoid memory crash)
    const { logs } = await auditModel.fetchAuditLogs({ 
      start_date, 
      end_date, 
      action_category, 
      limit: 10000 
    });

    if (!logs.length) return handleError(res, 404, "No logs found to export");

    // Simple CSV generation
    const headers = ['ID', 'Date', 'Actor', 'Role', 'Category', 'Action', 'Target', 'Status', 'Description', 'IP'];
    const rows = logs.map(l => [
      l.audit_id,
      l.created_at,
      l.actor_name,
      l.actor_role,
      l.action_category,
      l.action_type,
      l.target_name || `${l.target_entity}(${l.target_id || ''})`,
      l.status,
      l.description || '',
      l.ip_address
    ]);

    let csvContent = headers.join(',') + '\n';
    rows.forEach(row => {
      csvContent += row.map(val => {
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      }).join(',') + '\n';
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=audit_logs_${new Date().toISOString().split('T')[0]}.csv`);
    return res.status(200).send(csvContent);
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};
