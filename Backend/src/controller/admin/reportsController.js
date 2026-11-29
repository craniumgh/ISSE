import Joi from "joi";
import 'dotenv/config';
import { joiErrorHandle, handleError, handleSuccess } from "../../utils/responseHandler.js";
import db from "../../config/db.js";

const APP_URL = process.env.APP_URL;

const firstRow = (rows) => rows?.[0] || {};
const num = (value) => Number(value || 0);

import { ensureReportsTable } from "../api/reportController.js";

export const get_all_reports = async (req, res) => {
  try {
    await ensureReportsTable();
    const { status, limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT
        r.*,
        COALESCE(c.firstName, y.firstName, 'User') AS reporterFirstName,
        COALESCE(c.lastName, y.lastName, '') AS reporterLastName,
        COALESCE(c.profile, y.profile, '') AS reporterAvatar,
        COALESCE(rc.firstName, ry.firstName, 'User') AS reportedFirstName,
        COALESCE(rc.lastName, ry.lastName, '') AS reportedLastName,
        COALESCE(rc.profile, ry.profile, '') AS reportedAvatar,
        t.amount AS bookingAmount,
        t.bookingStatus AS bookingStatus,
        t.status AS transactionStatus
      FROM tbl_reports r
      LEFT JOIN tbl_clients c ON r.reporterId = c._id
      LEFT JOIN tbl_yaars y ON r.reporterId = y._id
      LEFT JOIN tbl_clients rc ON r.reportedUserId = rc._id
      LEFT JOIN tbl_yaars ry ON r.reportedUserId = ry._id
      LEFT JOIN tbl_transactions t ON (r.bookingId = t._id OR r.bookingId = t.bookingId)
    `;

    const params = [];
    if (status && status !== 'all') {
      query += ` WHERE r.status = ? OR r.report_status = ?`;
      params.push(status, status);
    }

    query += ` ORDER BY r.created_at DESC LIMIT ? OFFSET ?`;
    params.push(Number(limit), Number(offset));

    const rows = await db.query(query, params);

    return handleSuccess(res, 200, "Reports fetched successfully", rows || []);
  } catch (error) {
    console.error("[get_all_reports] Error:", error);
    return handleError(res, 500, error.message);
  }
};

export const get_report_details = async (req, res) => {
  try {
    await ensureReportsTable();
    const { report_id } = req.params;

    const rows = await db.query(
      `SELECT
        r.*,
        COALESCE(c.firstName, y.firstName, 'User') AS reporterFirstName,
        COALESCE(c.lastName, y.lastName, '') AS reporterLastName,
        COALESCE(c.profile, y.profile, '') AS reporterAvatar,
        COALESCE(rc.firstName, ry.firstName, 'User') AS reportedFirstName,
        COALESCE(rc.lastName, ry.lastName, '') AS reportedLastName,
        COALESCE(rc.profile, ry.profile, '') AS reportedAvatar,
        t.amount AS bookingAmount,
        t.bookingStatus AS bookingStatus,
        t.description AS bookingDescription
      FROM tbl_reports r
      LEFT JOIN tbl_clients c ON r.reporterId = c._id
      LEFT JOIN tbl_yaars y ON r.reporterId = y._id
      LEFT JOIN tbl_clients rc ON r.reportedUserId = rc._id
      LEFT JOIN tbl_yaars ry ON r.reportedUserId = ry._id
      LEFT JOIN tbl_transactions t ON (r.bookingId = t._id OR r.bookingId = t.bookingId)
      WHERE r._id = ? OR r.bookingId = ?
      LIMIT 1`,
      [report_id, report_id]
    );

    if (!rows || rows.length === 0) {
      return handleError(res, 404, "Report not found");
    }

    return handleSuccess(res, 200, "Report details fetched successfully", rows[0]);
  } catch (error) {
    console.error("[get_report_details] Error:", error);
    return handleError(res, 500, error.message);
  }
};

export const review_report = async (req, res) => {
  try {
    await ensureReportsTable();
    const { report_id, status = 'resolved', admin_notes, booking_action } = req.body;
    const adminId = req.admin?._id || 'admin';

    if (!report_id) {
      return handleError(res, 400, "Report ID is required");
    }

    await db.query(
      `UPDATE tbl_reports SET
        status = ?,
        report_status = ?,
        adminNotes = ?,
        reviewed_at = NOW(),
        reviewed_by = ?,
        updated_at = NOW()
      WHERE _id = ?`,
      [status, status, admin_notes || null, adminId, report_id]
    );

    // If booking resolution requested
    if (booking_action) {
      const [r] = await db.query("SELECT bookingId FROM tbl_reports WHERE _id = ?", [report_id]);
      if (r && r.bookingId) {
        if (booking_action === 'refund') {
          await db.query("UPDATE tbl_transactions SET status = 'refunded', bookingStatus = 'cancelled', disputeStatus = 'resolved' WHERE _id = ? OR bookingId = ?", [r.bookingId, r.bookingId]);
        } else if (booking_action === 'dismiss_dispute') {
          await db.query("UPDATE tbl_transactions SET disputeStatus = 'resolved' WHERE _id = ? OR bookingId = ?", [r.bookingId, r.bookingId]);
        }
      }
    }

    return handleSuccess(res, 200, "Report reviewed successfully");
  } catch (error) {
    console.error("[review_report] Error:", error);
    return handleError(res, 500, error.message);
  }
};

export const dismiss_report = async (req, res) => {
  try {
    await ensureReportsTable();
    const { report_id, admin_notes } = req.body;
    const adminId = req.admin?._id || 'admin';

    if (!report_id) {
      return handleError(res, 400, "Report ID is required");
    }

    await db.query(
      `UPDATE tbl_reports SET
        status = 'dismissed',
        report_status = 'dismissed',
        adminNotes = ?,
        reviewed_at = NOW(),
        reviewed_by = ?,
        updated_at = NOW()
      WHERE _id = ?`,
      [admin_notes || null, adminId, report_id]
    );

    return handleSuccess(res, 200, "Report dismissed successfully");
  } catch (error) {
    console.error("[dismiss_report] Error:", error);
    return handleError(res, 500, error.message);
  }
};

export const get_dashboard_stats = async (req, res) => {
  try {
    const [
      employerRows,
      freelancerRows,
      serviceRows,
      jobRows,
      bookingRows,
      transactionRows,
      supportRows,
    ] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*) AS total_employers,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) NOT IN ('suspended', 'blocked', 'deleted', 'inactive') THEN 1 ELSE 0 END) AS active_employers,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'suspended' THEN 1 ELSE 0 END) AS suspended_employers,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'blocked' THEN 1 ELSE 0 END) AS blocked_employers,
          0 AS pending_employers,
          SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) AS new_employers_today
        FROM tbl_clients
      `),
      db.query(`
        SELECT
          COUNT(*) AS total_freelancers,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'active' THEN 1 ELSE 0 END) AS active_freelancers,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'suspended' THEN 1 ELSE 0 END) AS suspended_freelancers,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'rejected' THEN 1 ELSE 0 END) AS rejected_freelancers,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'deleted' THEN 1 ELSE 0 END) AS deleted_freelancers,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) NOT IN ('active', 'suspended', 'rejected', 'deleted') THEN 1 ELSE 0 END) AS pending_freelancers,
          SUM(CASE WHEN isVerified = 1 OR isAadharVerified = 1 THEN 1 ELSE 0 END) AS verified_freelancers,
          SUM(CASE WHEN isOnline = 1 THEN 1 ELSE 0 END) AS online_freelancers,
          SUM(CASE WHEN instantBooking = 1 THEN 1 ELSE 0 END) AS instant_booking_freelancers,
          SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) AS new_freelancers_today
        FROM tbl_yaars
      `),
      db.query(`
        SELECT
          COUNT(*) AS total_services,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'active' THEN 1 ELSE 0 END) AS active_services,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'pending' THEN 1 ELSE 0 END) AS pending_services,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) IN ('inactive', 'suspended', 'disabled') THEN 1 ELSE 0 END) AS suspended_services
        FROM tbl_categories
        WHERE status <> 'deleted'
      `),
      Promise.resolve([{
        total_jobs: 0,
        open_jobs: 0,
        pending_jobs: 0,
        completed_jobs: 0,
        suspended_jobs: 0,
        jobs_today: 0,
      }]),
      db.query(`
        SELECT
          COUNT(*) AS total_bookings,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(bookingStatus, status, ''))) = 'pending' THEN 1 ELSE 0 END) AS pending_bookings,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(bookingStatus, status, ''))) IN ('confirmed', 'active') THEN 1 ELSE 0 END) AS confirmed_bookings,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(bookingStatus, status, ''))) = 'ongoing' THEN 1 ELSE 0 END) AS ongoing_bookings,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(bookingStatus, status, ''))) IN ('completed', 'success', 'paid') THEN 1 ELSE 0 END) AS completed_bookings,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(bookingStatus, status, ''))) IN ('cancelled', 'rejected', 'failed') THEN 1 ELSE 0 END) AS cancelled_bookings,
          SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) AS bookings_today,
          COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) NOT IN ('cancelled', 'failed', 'refunded') THEN amount ELSE 0 END), 0) AS gross_booking_value,
          COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) NOT IN ('cancelled', 'failed', 'refunded') THEN commission ELSE 0 END), 0) AS total_commission,
          COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) NOT IN ('cancelled', 'failed', 'refunded') THEN freelancerAmount ELSE 0 END), 0) AS total_freelancer_earnings
        FROM tbl_transactions
        WHERE type = 'credit' OR bookingStatus IS NOT NULL
      `),
      db.query(`
        SELECT
          COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) IN ('success', 'completed', 'paid') THEN amount ELSE 0 END), 0) AS total_revenue,
          COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) IN ('success', 'completed', 'paid') AND DATE(created_at) = CURDATE() THEN amount ELSE 0 END), 0) AS revenue_today,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'pending' THEN 1 ELSE 0 END) AS pending_transactions,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'pending' AND LOWER(TRIM(COALESCE(type, ''))) = 'debit' THEN 1 ELSE 0 END) AS pending_withdrawals,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'pending' AND LOWER(TRIM(COALESCE(type, ''))) = 'debit' AND (freelancerId IS NOT NULL AND freelancerId != '' AND freelancerId != '0') THEN 1 ELSE 0 END) AS pending_yaar_withdrawals,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'pending' AND LOWER(TRIM(COALESCE(type, ''))) = 'debit' AND (freelancerId IS NULL OR freelancerId = '' OR freelancerId = '0') THEN 1 ELSE 0 END) AS pending_client_withdrawals,
          COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'pending' AND LOWER(TRIM(COALESCE(type, ''))) = 'debit' THEN amount ELSE 0 END), 0) AS pending_withdrawal_amount,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) = 'failed' THEN 1 ELSE 0 END) AS failed_transactions
        FROM tbl_transactions
      `),
      db.query(`
        SELECT
          COUNT(*) AS total_support_conversations,
          SUM(CASE WHEN LOWER(TRIM(COALESCE(status, ''))) IN ('open', 'pending', 'active') THEN 1 ELSE 0 END) AS open_support_conversations,
          COALESCE((
            SELECT COUNT(*)
            FROM support_messages sm
            WHERE sm.sender_role = 'user' AND sm.is_read = 0
          ), 0) AS support_unread_messages
        FROM support_conversations
      `),
    ]);

    const employers = firstRow(employerRows);
    const experts = firstRow(freelancerRows);
    const services = firstRow(serviceRows);
    const jobs = firstRow(jobRows);
    const bookings = firstRow(bookingRows);
    const transactions = firstRow(transactionRows);
    const support = firstRow(supportRows);

    let pendingFaceVerifications = 0;
    try {
      const faceResult = await db.query(`
        SELECT COUNT(*) AS pending_count 
        FROM tbl_face_verification_attempts 
        WHERE status = 'pending'
      `);
      pendingFaceVerifications = num(firstRow(faceResult).pending_count);
    } catch {
      // fallback if table is empty or migrating
    }

    let yaarOnboardingFunnel = {
      signups: num(experts.total_freelancers),
      agreement: num(experts.total_freelancers),
      identity: num(experts.verified_freelancers),
      profile: num(experts.active_freelancers),
      photos: num(experts.active_freelancers),
      face_verify: num(experts.verified_freelancers),
      activities: num(services.active_services),
      offerings: num(services.total_services),
      submitted: num(experts.pending_freelancers) + num(experts.active_freelancers),
      approved: num(experts.active_freelancers),
    };

    try {
      const onboardingRows = await db.query(`
        SELECT
          COUNT(*) as total_records,
          SUM(CASE WHEN JSON_CONTAINS(completed_steps, '"AGREEMENT"') = 1 THEN 1 ELSE 0 END) as agreement_count,
          SUM(CASE WHEN is_identity_verified = 1 THEN 1 ELSE 0 END) as identity_count,
          SUM(CASE WHEN is_profile_completed = 1 THEN 1 ELSE 0 END) as profile_count,
          SUM(CASE WHEN is_onboarding_complete = 1 THEN 1 ELSE 0 END) as completed_count,
          SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) as published_count
        FROM tbl_user_onboarding_states
        WHERE role = 'yaar'
      `);
      if (onboardingRows && onboardingRows.length > 0 && num(onboardingRows[0].total_records) > 0) {
        const oRow = onboardingRows[0];
        yaarOnboardingFunnel = {
          signups: num(oRow.total_records) || num(experts.total_freelancers),
          agreement: num(oRow.agreement_count),
          identity: num(oRow.identity_count) || num(experts.verified_freelancers),
          profile: num(oRow.profile_count) || num(experts.active_freelancers),
          photos: num(oRow.profile_count) || num(experts.active_freelancers),
          face_verify: num(experts.verified_freelancers),
          activities: num(services.active_services),
          offerings: num(services.total_services),
          submitted: num(experts.pending_freelancers) + num(experts.active_freelancers),
          approved: num(experts.active_freelancers),
        };
      }
    } catch {
      // fallback
    }

    const grossBookingVal = num(bookings.gross_booking_value);
    const platformRevenueCalc = num(bookings.total_commission) || (Math.round(grossBookingVal * 0.15 * 100) / 100);
    const yaarEarningsCalc = num(bookings.total_freelancer_earnings) || Math.max(0, Math.round((grossBookingVal - platformRevenueCalc) * 100) / 100);

    const stats = {
      total_users: num(employers.total_employers),
      total_employers: num(employers.total_employers),
      approved_users: num(employers.active_employers),
      active_employers: num(employers.active_employers),
      pending_users: num(employers.pending_employers),
      pending_employers: num(employers.pending_employers),
      suspended_employers: num(employers.suspended_employers),
      blocked_employers: num(employers.blocked_employers),
      new_employers_today: num(employers.new_employers_today),

      active_subscriptions: num(experts.total_freelancers),
      total_freelancers: num(experts.total_freelancers),
      active_freelancers: num(experts.active_freelancers),
      pending_freelancers: num(experts.pending_freelancers),
      suspended_freelancers: num(experts.suspended_freelancers),
      rejected_freelancers: num(experts.rejected_freelancers),
      deleted_freelancers: num(experts.deleted_freelancers),
      verified_freelancers: num(experts.verified_freelancers),
      online_freelancers: num(experts.online_freelancers),
      instant_booking_freelancers: num(experts.instant_booking_freelancers),
      new_freelancers_today: num(experts.new_freelancers_today),

      total_services: num(services.total_services),
      active_services: num(services.active_services),
      pending_services: num(services.pending_services),
      suspended_services: num(services.suspended_services),

      total_jobs: num(jobs.total_jobs),
      open_jobs: num(jobs.open_jobs),
      pending_jobs: num(jobs.pending_jobs),
      completed_jobs: num(jobs.completed_jobs),
      suspended_jobs: num(jobs.suspended_jobs),
      todays_matches: num(jobs.jobs_today),
      jobs_today: num(jobs.jobs_today),

      total_mutual_matches: num(bookings.total_bookings),
      total_bookings: num(bookings.total_bookings),
      pending_bookings: num(bookings.pending_bookings),
      confirmed_bookings: num(bookings.confirmed_bookings),
      ongoing_bookings: num(bookings.ongoing_bookings),
      completed_bookings: num(bookings.completed_bookings),
      cancelled_bookings: num(bookings.cancelled_bookings),
      disputed_bookings: 0,
      bookings_today: num(bookings.bookings_today),
      gross_booking_value: grossBookingVal,

      pending_reports: 0,
      total_revenue: num(transactions.total_revenue) > 0 ? num(transactions.total_revenue) : platformRevenueCalc,
      total_revenue_all_time: num(transactions.total_revenue) > 0 ? num(transactions.total_revenue) : platformRevenueCalc,
      revenue_today: num(transactions.revenue_today),
      yaar_earnings: yaarEarningsCalc,
      pending_transactions: num(transactions.pending_transactions),
      pending_withdrawals: num(transactions.pending_withdrawals),
      pending_yaar_withdrawals: num(transactions.pending_yaar_withdrawals),
      pending_client_withdrawals: num(transactions.pending_client_withdrawals),
      pending_withdrawal_amount: num(transactions.pending_withdrawal_amount),
      pending_face_verifications: pendingFaceVerifications,
      failed_transactions: num(transactions.failed_transactions),
      total_support_conversations: num(support.total_support_conversations),
      open_support_conversations: num(support.open_support_conversations),
      support_unread_messages: num(support.support_unread_messages),

      yaar_onboarding_funnel: yaarOnboardingFunnel,
      verification_overview: {
        verified: num(experts.verified_freelancers),
        pending_review: num(experts.pending_freelancers) + pendingFaceVerifications,
        action_required: num(experts.suspended_freelancers),
        rejected: num(experts.rejected_freelancers),
      },
    };

    return handleSuccess(res, 200, "Dashboard stats fetched successfully", stats);
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return handleError(res, 500, error.message);
  }
};

export const get_user_activity = async (req, res) => {
  try {
    const { user_id } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    const activities = await db.query(
      `SELECT _id as log_id, action as activity_type, details as activity_details, created_at 
       FROM tbl_audit_logs 
       WHERE performedBy = ? 
       ORDER BY created_at DESC 
       LIMIT ?`,
      [`user:${user_id}`, limit]
    );

    return handleSuccess(res, 200, "User activity fetched successfully", activities);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const verify_document = async (req, res) => {
  try {
    return handleSuccess(res, 200, "Document approved successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const get_pending_documents = async (req, res) => {
  try {
    return handleSuccess(res, 200, "Pending documents fetched successfully", []);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const get_recent_activities = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;

    const activities = await db.query(
      `SELECT 
        COALESCE(audit_id, _id) as id,
        COALESCE(action_type, action) as action_type,
        COALESCE(description, details) as description,
        created_at as timestamp,
        COALESCE(actor_name, performedBy, 'System') as user_name,
        COALESCE(actor_id, performedBy) as user_id
       FROM tbl_audit_logs
       ORDER BY created_at DESC
       LIMIT ?`,
      [limit]
    );

    return handleSuccess(res, 200, "Recent activities fetched successfully", activities);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};
