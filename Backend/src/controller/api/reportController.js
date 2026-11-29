import db from "../../config/db.js";
import { handleError, handleSuccess } from "../../utils/responseHandler.js";
import { UserNotificationService } from "../../utils/notificationService.js";
import { getGlobalSocketIO } from "../../utils/socketManager.js";
import auditLogger from "../../utils/auditLogger.js";

let reportsTableChecked = false;

export const ensureReportsTable = async () => {
  if (reportsTableChecked) return;
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS tbl_reports (
        _id VARCHAR(64) PRIMARY KEY,
        reporterId VARCHAR(64) NOT NULL,
        reporterRole VARCHAR(32) DEFAULT 'client',
        reportedUserId VARCHAR(64) NULL,
        bookingId VARCHAR(64) NULL,
        reason VARCHAR(255) NOT NULL,
        reasonId VARCHAR(64) NULL,
        description TEXT NULL,
        status VARCHAR(32) DEFAULT 'pending',
        report_status VARCHAR(32) DEFAULT 'pending',
        adminNotes TEXT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        reviewed_at DATETIME NULL,
        reviewed_by VARCHAR(64) NULL,
        INDEX idx_reporter (reporterId),
        INDEX idx_reported (reportedUserId),
        INDEX idx_booking (bookingId),
        INDEX idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    reportsTableChecked = true;
  } catch (err) {
    console.error("[ensureReportsTable] Error:", err.message);
  }
};

/**
 * POST /api/user/report or /api/v1/user/report or /api/client/report
 * Submit a report/dispute against a user or booking
 */
export const submitReportController = async (req, res) => {
  try {
    await ensureReportsTable();

    const reporterId = req.user?._id || req.userId || req.freelancer?._id || req.body?.reporter_id || req.body?.reporterId || 'anonymous';
    const reporterRole = req.freelancer?._id ? 'freelancer' : 'client';

    const reportedUserId = req.body?.reported_user_id || req.body?.reportedUserId || req.body?.target_user_id || req.body?.userId || null;
    const bookingId = req.body?.booking_id || req.body?.bookingId || null;
    const reason = req.body?.reason || req.body?.title || req.body?.report_reason || 'General Report';
    const reasonId = req.body?.reason_id || req.body?.reasonId || 'other';
    const description = req.body?.description || req.body?.details || req.body?.message || '';

    if (!reason && !description) {
      return res.status(400).json({ success: false, message: "Please provide a reason or description for the report." });
    }

    const reportId = `REP_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    await db.query(
      `INSERT INTO tbl_reports (
        _id, reporterId, reporterRole, reportedUserId, bookingId,
        reason, reasonId, description, status, report_status,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', NOW(), NOW())`,
      [
        reportId,
        String(reporterId),
        reporterRole,
        reportedUserId ? String(reportedUserId) : null,
        bookingId ? String(bookingId) : null,
        reason,
        reasonId,
        description,
      ]
    );

    // If attached to a booking, update disputeStatus on transaction
    if (bookingId) {
      try {
        await db.query(
          "UPDATE tbl_transactions SET disputeStatus = 'open', updated_at = NOW() WHERE _id = ? OR bookingId = ?",
          [bookingId, bookingId]
        );
      } catch (e) {
        console.warn("[submitReportController] Could not update booking disputeStatus:", e.message);
      }
    }

    // Real-time socket notification to Admin panel
    try {
      const io = getGlobalSocketIO();
      if (io) {
        io.emit("admin_new_report", {
          reportId,
          reporterId,
          reporterRole,
          reportedUserId,
          bookingId,
          reason,
          description,
          created_at: new Date().toISOString(),
        });
      }
    } catch (_) {}

    // Send confirmation in-app notification to reporter
    try {
      if (reporterId && reporterId !== 'anonymous') {
        const userType = reporterRole === 'freelancer' ? 'Expert' : 'Employer';
        await UserNotificationService.sendToUser(reporterId, userType, {
          type: "report_submitted",
          title: "🛡️ Report Received",
          body: "We have received your report. Our safety and support team is actively reviewing it and will take appropriate action.",
          data: {
            type: "report_submitted",
            reportId,
            bookingId: bookingId || "",
          },
        }).catch(console.error);
      }
    } catch (_) {}

    // Audit log
    try {
      auditLogger.log({
        actor: {
          actor_type: reporterRole,
          actor_id: reporterId,
          actor_role: reporterRole,
        },
        category: "safety_and_reports",
        actionType: "USER_REPORT_SUBMITTED",
        targetEntity: "report",
        targetId: reportId,
        description: `User filed report ${reportId} for ${reason}${bookingId ? ` on booking ${bookingId}` : ''}`,
        req,
        status: "success",
        metadata: { reportId, reportedUserId, bookingId, reason, description },
      });
    } catch (_) {}

    return res.status(200).json({
      success: true,
      message: "Report submitted successfully. Our team will review this shortly.",
      data: {
        _id: reportId,
        reportId,
        bookingId,
        reportedUserId,
        reason,
        status: "pending",
        created_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("[submitReportController] Error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to submit report" });
  }
};

/**
 * GET /api/user/reports/booking/:bookingId
 * Check report/dispute status for a specific booking
 */
export const getBookingReportStatusController = async (req, res) => {
  try {
    await ensureReportsTable();
    const bookingId = req.params.bookingId || req.query.bookingId;
    if (!bookingId) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }

    const rows = await db.query(
      "SELECT * FROM tbl_reports WHERE bookingId = ? ORDER BY created_at DESC LIMIT 1",
      [bookingId]
    );

    if (!rows || rows.length === 0) {
      return res.status(200).json({ success: true, hasReport: false, data: null });
    }

    return res.status(200).json({
      success: true,
      hasReport: true,
      data: rows[0],
    });
  } catch (error) {
    console.error("[getBookingReportStatusController] Error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
