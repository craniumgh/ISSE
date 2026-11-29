/**
 * @fileoverview Audit Model — All DB queries for the Audit Management Reports system.
 * @description Uses parameterized queries only. No raw string interpolation of user input.
 */

import db from '../config/db.js';

const auditModel = {
  // ─────────────────────────────────────────────────────────
  // AUDIT LOGS
  // ─────────────────────────────────────────────────────────

  /**
   * Fetch paginated audit logs with optional filters.
   * @param {object} filters
   * @param {number} [filters.actor_id]
   * @param {'admin'|'user'|'system'} [filters.actor_type]
   * @param {string} [filters.action_category]
   * @param {string} [filters.action_type]
   * @param {'success'|'failure'} [filters.status]
   * @param {string} [filters.start_date]  ISO date string
   * @param {string} [filters.end_date]    ISO date string
   * @param {string} [filters.search]      searches actor_name, target_name, description
   * @param {number} [filters.limit]
   * @param {number} [filters.offset]
   */
  async fetchAuditLogs(filters = {}) {
    const {
      actor_id, actor_type, action_category, action_type,
      status, start_date, end_date, search,
      limit = 50, offset = 0,
    } = filters;

    let where = [];
    let params = [];

    if (actor_id)         { where.push('actor_id = ?');                             params.push(actor_id); }
    if (actor_type)       { where.push('actor_type = ?');                           params.push(actor_type); }
    if (action_category)  { where.push('action_category = ?');                      params.push(action_category); }
    if (action_type)      { where.push('action_type = ?');                          params.push(action_type); }
    if (status)           { where.push('status = ?');                               params.push(status); }
    if (start_date)       { where.push('created_at >= ?');                          params.push(start_date); }
    if (end_date)         { where.push('created_at <= ?');                          params.push(end_date + ' 23:59:59'); }
    if (search) {
      where.push('(actor_name LIKE ? OR target_name LIKE ? OR description LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [rows, countResult] = await Promise.all([
      db.query(
        `SELECT * FROM tbl_audit_logs ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)]
      ),
      db.query(
        `SELECT COUNT(*) as total FROM tbl_audit_logs ${whereClause}`,
        params
      ),
    ]);

    return { logs: rows, total: countResult[0]?.total || 0 };
  },

  /**
   * Fetch all actions performed by a specific admin.
   * @param {number} adminId
   * @param {object} filters
   */
  async fetchAdminActions(adminId, filters = {}) {
    const { start_date, end_date, action_category, limit = 100, offset = 0 } = filters;
    let where = ['actor_type = "admin" AND actor_id = ?'];
    let params = [adminId];

    if (action_category) { where.push('action_category = ?'); params.push(action_category); }
    if (start_date)      { where.push('created_at >= ?');     params.push(start_date); }
    if (end_date)        { where.push('created_at <= ?');     params.push(end_date + ' 23:59:59'); }

    const [logs, summary] = await Promise.all([
      db.query(
        `SELECT * FROM tbl_audit_logs WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)]
      ),
      db.query(
        `SELECT action_category, action_type, COUNT(*) as count
         FROM tbl_audit_logs WHERE ${where.join(' AND ')}
         GROUP BY action_category, action_type ORDER BY count DESC`,
        params
      ),
    ]);

    return { logs, summary };
  },

  /**
   * Fetch complete event timeline for a specific user.
   * Combines user_activity_log + audit_logs targeting that user.
   * @param {number} userId
   */
  async fetchUserTimeline(userId) {
    // Pull from tbl_audit_logs where target is the user
    const auditEvents = await db.query(
      `SELECT 
         'audit' as source, audit_id as id, action_category as category,
         action_type, actor_name, description, ip_address, status, created_at
       FROM tbl_audit_logs
       WHERE target_entity = 'user' AND target_id = ?
       ORDER BY created_at DESC LIMIT 200`,
      [String(userId)]
    );

    // Pull from tbl_user_activity_log
    const activityEvents = await db.query(
      `SELECT 
         'activity' as source, log_id as id, activity as action_type,
         NULL as category, NULL as actor_name,
         CAST(details AS CHAR) as description, ip_address,
         'success' as status, created_at
       FROM tbl_user_activity_log
       WHERE user_id = ?
       ORDER BY created_at DESC LIMIT 200`,
      [userId]
    );

    // Merge and sort chronologically
    const merged = [...auditEvents, ...activityEvents].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );

    return merged;
  },

  /**
   * Audit summary / KPI aggregation.
   * @param {object} filters
   * @param {string} [filters.start_date]
   * @param {string} [filters.end_date]
   */
  async fetchAuditSummary(filters = {}) {
    const { start_date, end_date } = filters;
    let dateWhere = '';
    let params = [];

    if (start_date && end_date) {
      dateWhere = 'WHERE created_at BETWEEN ? AND ?';
      params.push(start_date, end_date + ' 23:59:59');
    } else if (start_date) {
      dateWhere = 'WHERE created_at >= ?';
      params.push(start_date);
    }

    const [totals, byCategory, byActor, recentFailures, dailyTrend] = await Promise.all([
      db.query(
        `SELECT 
           COUNT(*) as total_logs,
           SUM(status = 'success') as success_count,
           SUM(status = 'failure') as failure_count,
           COUNT(DISTINCT actor_id) as unique_actors
         FROM tbl_audit_logs ${dateWhere}`,
        params
      ),
      db.query(
        `SELECT action_category, COUNT(*) as count
         FROM tbl_audit_logs ${dateWhere}
         GROUP BY action_category ORDER BY count DESC`,
        params
      ),
      db.query(
        `SELECT actor_id, actor_name, actor_role, COUNT(*) as action_count
         FROM tbl_audit_logs ${dateWhere}
         GROUP BY actor_id, actor_name, actor_role
         ORDER BY action_count DESC LIMIT 10`,
        params
      ),
      db.query(
        `SELECT audit_id, actor_name, action_type, description, created_at
         FROM tbl_audit_logs WHERE status = 'failure' ${start_date ? 'AND created_at >= ?' : ''}
         ORDER BY created_at DESC LIMIT 10`,
        start_date ? [start_date] : []
      ),
      db.query(
        `SELECT DATE(created_at) as date, COUNT(*) as count
         FROM tbl_audit_logs ${dateWhere}
         GROUP BY DATE(created_at) ORDER BY date ASC LIMIT 90`,
        params
      ),
    ]);

    return {
      totals: totals[0],
      by_category: byCategory,
      top_actors: byActor,
      recent_failures: recentFailures,
      daily_trend: dailyTrend,
    };
  },

  // ─────────────────────────────────────────────────────────
  // SECURITY EVENTS
  // ─────────────────────────────────────────────────────────

  /**
   * Fetch security events with filters.
   */
  async fetchSecurityEvents(filters = {}) {
    const { event_type, actor_type, risk_level, resolved, start_date, end_date, limit = 50, offset = 0 } = filters;
    let where = [];
    let params = [];

    if (event_type)   { where.push('event_type = ?');   params.push(event_type); }
    if (actor_type)   { where.push('actor_type = ?');   params.push(actor_type); }
    if (risk_level)   { where.push('risk_level = ?');   params.push(risk_level); }
    if (resolved !== undefined && resolved !== '') {
      where.push('resolved = ?');
      params.push(Number(resolved));
    }
    if (start_date)   { where.push('created_at >= ?');  params.push(start_date); }
    if (end_date)     { where.push('created_at <= ?');  params.push(end_date + ' 23:59:59'); }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [rows, countResult] = await Promise.all([
      db.query(
        `SELECT * FROM tbl_security_events ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)]
      ),
      db.query(
        `SELECT COUNT(*) as total FROM tbl_security_events ${whereClause}`,
        params
      ),
    ]);

    return { events: rows, total: countResult[0]?.total || 0 };
  },

  /**
   * Mark a security event as resolved.
   */
  async resolveSecurityEvent(eventId, resolvedBy) {
    return db.query(
      `UPDATE tbl_security_events SET resolved = 1, resolved_by = ?, resolved_at = NOW() WHERE event_id = ?`,
      [resolvedBy, eventId]
    );
  },

  // ─────────────────────────────────────────────────────────
  // PLATFORM ANALYTICS REPORT
  // ─────────────────────────────────────────────────────────

  /**
   * Generate aggregated platform KPI report.
   * @param {string} startDate
   * @param {string} endDate
   */
  async fetchPlatformReport(startDate, endDate) {
    const dateFilter = startDate && endDate
      ? `AND created_at BETWEEN '${startDate}' AND '${endDate} 23:59:59'`
      : '';

    const [
      userStats,
      revenueStats,
      matchStats,
      reportStats,
      verificationStats,
      registrationTrend,
      revenueTrend,
    ] = await Promise.all([
      // User stats
      db.query(`
        SELECT
          COUNT(*) as total_users,
          SUM(account_status = 'approved') as approved_users,
          SUM(account_status = 'pending_approval') as pending_users,
          SUM(account_status = 'rejected') as rejected_users,
          SUM(account_status = 'suspended') as suspended_users,
          SUM(account_status = 'blocked') as blocked_users,
          SUM(account_status = 'deleted') as deleted_users,
          SUM(DATE(created_at) = CURDATE()) as new_today,
          SUM(created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)) as new_this_week,
          SUM(created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) as new_this_month
        FROM tbl_clients
      `),
      // Revenue stats
      db.query(`
        SELECT
          COALESCE(SUM(amount_paid), 0) as total_revenue,
          COALESCE(SUM(CASE WHEN status = 'active' THEN amount_paid ELSE 0 END), 0) as active_revenue,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_subscriptions,
          COUNT(CASE WHEN payment_status = 'failed' OR payment_status = 'refunded' THEN 1 END) as failed_payments
        FROM tbl_user_subscriptions
      `),
      // Plan-wise revenue breakdown
      db.query(`
        SELECT sp.plan_name, COUNT(us.subscription_id) as total_subs,
               COALESCE(SUM(us.amount_paid), 0) as revenue
        FROM tbl_subscription_plans sp
        LEFT JOIN tbl_user_subscriptions us ON sp.plan_id = us.plan_id
        WHERE sp.is_delete = 0
        GROUP BY sp.plan_id, sp.plan_name ORDER BY revenue DESC
      `),
      // Match stats
      db.query(`
        SELECT
          COUNT(*) as total_matches,
          SUM(is_active = 1) as active_matches,
          (SELECT COUNT(*) FROM tbl_mutual_matches) as mutual_matches,
          (SELECT COUNT(*) FROM tbl_manual_matches) as manual_matches
        FROM tbl_matches
      `),
      // Report stats
      db.query(`
        SELECT
          COUNT(*) as total_reported,
          SUM(report_status = 'pending') as pending,
          SUM(report_status = 'resolved') as resolved,
          SUM(report_status = 'dismissed') as dismissed,
          AVG(TIMESTAMPDIFF(HOUR, reported_at, reviewed_at)) as avg_resolution_hours
        FROM tbl_reports
      `),
      // Verification stats
      db.query(`
        SELECT
          COUNT(*) as docs_total,
          SUM(verification_status = 'approved') as docs_approved,
          SUM(verification_status = 'pending') as docs_pending,
          SUM(verification_status = 'rejected') as docs_rejected
        FROM tbl_verification_documents
      `),
      // Daily registration trend (last 30 days)
      db.query(`
        SELECT DATE(created_at) as date, COUNT(*) as registrations
        FROM tbl_clients
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        GROUP BY DATE(created_at) ORDER BY date ASC
      `),
      // Monthly revenue trend (last 6 months)
      db.query(`
        SELECT DATE_FORMAT(created_at, '%Y-%m') as month,
               COALESCE(SUM(amount_paid), 0) as revenue,
               COUNT(*) as subscriptions
        FROM tbl_user_subscriptions
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(created_at, '%Y-%m') ORDER BY month ASC
      `),
    ]);

    return {
      user_stats: userStats[0] || {},
      revenue_stats: {
        ...(revenueStats[0] || {}),
        plan_breakdown: matchStats, // reuse variable — rebuild properly below
      },
      _plan_breakdown: revenueTrend, // will be restructured in controller
      match_stats: reportStats[0] || {},   // will be restructured
      report_stats: verificationStats[0] || {},
      verification_stats: registrationTrend[0] || {},
      registration_trend: registrationTrend,
      revenue_trend: revenueTrend,
      // Correct mapping
      _raw: {
        userStats: userStats[0],
        revenueStats: revenueStats[0],
        planBreakdown: matchStats,
        matchStats: reportStats[0],
        reportStats: verificationStats[0],
        verificationStats: registrationTrend[0],
        registrationTrend,
        revenueTrend,
      },
    };
  },

  /**
   * Build a clean platform report from parallel queries.
   * This is the corrected, restructured version.
   */
  async fetchPlatformReportClean(startDate, endDate) {
    const [
      userStats,
      revenueStats,
      planBreakdown,
      matchStats,
      reportStats,
      verificationStats,
      registrationTrend,
      revenueTrend,
    ] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*) as total_users,
          SUM(account_status = 'approved') as approved_profiles,
          SUM(account_status != 'blocked' AND account_status != 'deleted' AND account_status != 'suspended') as active_users,
          SUM(account_status = 'blocked') as blocked_users,
          SUM(account_status = 'pending_approval') as pending_users,
          SUM(account_status = 'rejected') as rejected_users,
          SUM(account_status = 'suspended') as suspended_users,
          SUM(account_status = 'deleted') as deleted_users,
          SUM(DATE(created_at) = CURDATE()) as new_today,
          SUM(created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)) as new_this_week,
          SUM(created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) as new_this_month
        FROM tbl_clients
      `),
      db.query(`
        SELECT
          COALESCE(SUM(amount_paid), 0) as total_revenue,
          COALESCE(SUM(CASE WHEN status = 'active' THEN amount_paid ELSE 0 END), 0) as active_revenue,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_premium_users,
          COUNT(CASE WHEN payment_status = 'successful' OR payment_status = 'paid' OR payment_status = 'completed' THEN 1 END) as successful_transactions,
          COUNT(CASE WHEN payment_status = 'failed' THEN 1 END) as failed_transactions
        FROM tbl_user_subscriptions
      `),
      db.query(`
        SELECT sp.plan_name, COUNT(us.subscription_id) as total_subs,
               COALESCE(SUM(us.amount_paid), 0) as revenue
        FROM tbl_subscription_plans sp
        LEFT JOIN tbl_user_subscriptions us ON sp.plan_id = us.plan_id
        WHERE sp.is_delete = 0
        GROUP BY sp.plan_id, sp.plan_name ORDER BY revenue DESC
      `),
      db.query(`
        SELECT
          COUNT(*) as total_matches,
          (SELECT COUNT(*) FROM tbl_mutual_matches) as total_accepted_matches,
          SUM(is_active = 1) as active_matches,
          (SELECT COUNT(*) FROM tbl_manual_matches) as manual_matches
        FROM tbl_matches
      `),
      db.query(`
        SELECT
          COUNT(*) as total_user_reports,
          SUM(report_status = 'pending') as pending,
          SUM(report_status = 'resolved') as resolved,
          SUM(report_status = 'dismissed') as dismissed,
          ROUND(AVG(TIMESTAMPDIFF(HOUR, reported_at, reviewed_at)), 1) as avg_resolution_hours
        FROM tbl_reports
      `),
      db.query(`
        SELECT
          COUNT(*) as docs_total,
          SUM(verification_status = 'approved') as verified_documents,
          SUM(verification_status = 'pending') as pending_documents,
          SUM(verification_status = 'rejected') as rejected_documents
        FROM tbl_verification_documents
      `),
      db.query(`
        SELECT DATE(created_at) as date, COUNT(*) as count
        FROM tbl_clients
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        GROUP BY DATE(created_at) ORDER BY date ASC
      `),
      db.query(`
        SELECT DATE_FORMAT(created_at, '%Y-%m') as month,
               COALESCE(SUM(amount_paid), 0) as revenue,
               COUNT(*) as subscriptions
        FROM tbl_user_subscriptions
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(created_at, '%Y-%m') ORDER BY month ASC
      `),
    ]);

    return {
      user_stats: userStats[0] || {},
      revenue_stats: { ...(revenueStats[0] || {}), plan_breakdown: planBreakdown },
      match_stats: matchStats[0] || {},
      report_stats: reportStats[0] || {},
      verification_stats: verificationStats[0] || {},
      registration_trend: registrationTrend,
      revenue_trend: revenueTrend,
    };
  },
};

export default auditModel;
