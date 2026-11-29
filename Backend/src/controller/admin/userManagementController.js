import { handleError, handleSuccess } from "../../utils/responseHandler.js";
import apiModel from "../../models/api.js";
import db from "../../config/db.js";
import { UserNotificationService } from "../../utils/notificationService.js";
import { getClientOnboardingState } from "../../services/onboardingService.js";
import { resolveInterestsList } from "../../utils/categoryHelper.js";

const safeQuery = async (sql, params = []) => {
  try {
    return await db.query(sql, params);
  } catch (error) {
    console.warn("[admin:user-control-center] skipped query:", error.message);
    return [];
  }
};

export const get_all_users = async (req, res) => {
  try {
    const { account_status, search } = req.query;
    const filters = {};
    if (account_status) {
      if (account_status === 'approved' || account_status === 'active') {
        filters.status = 'active';
      } else if (account_status === 'suspended') {
        filters.status = 'suspended';
      } else if (account_status === 'pending' || account_status === 'pending_approval') {
        return handleSuccess(res, 200, "Clients fetched successfully", []);
      } else {
        filters.status = 'inactive';
      }
    }
    if (search) filters.search = search;

    const users = await apiModel.fetch_all_users(filters);
    const mapped = users.map(u => ({
      ...u,
      user_id: u._id,
      mobile_number: u.phoneNumber,
      onboarding_status: {
        profile_completed: u.firstName ? true : false,
        preferences_completed: true,
        mcq_completed: true,
        kundli_completed: true,
        photos_uploaded: true,
        selfie_verified: true,
        id_verified: u.isAadharVerified ? true : false
      }
    }));

    return handleSuccess(res, 200, "Clients fetched successfully", mapped);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const get_all_users_for_matches = async (req, res) => {
  return get_all_users(req, res);
};

export const get_user_management_statistics = async (req, res) => {
  try {
    const stats = await apiModel.fetch_user_filter_counts();
    return handleSuccess(res, 200, "Client management statistics fetched successfully", stats);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const get_onboarding_funnel_stats = async (req, res) => {
  try {
    const stats = await apiModel.fetch_onboarding_funnel_stats();
    return handleSuccess(res, 200, "Client onboarding funnel statistics fetched successfully", stats);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const get_user_details = async (req, res) => {
  try {
    const { user_id } = req.params;
    const [user] = await apiModel.fetch_user_by_id(user_id);
    if (!user) {
      return handleError(res, 404, "Client not found");
    }

    let interests = [];
    let lookingFor = [];
    try {
      interests = await resolveInterestsList(user.interests);
    } catch {
      interests = [];
    }
    try {
      lookingFor = typeof user.lookingFor === "string" ? JSON.parse(user.lookingFor) : user.lookingFor || [];
    } catch {
      lookingFor = [];
    }

    let onboardingState = null;
    try {
      onboardingState = await getClientOnboardingState(user_id);
    } catch (e) {
      console.error("Error getting client onboarding state in get_user_details:", e);
    }

    // 1. Fetch Real Transactions/Bookings for this Client
    const bookings = await safeQuery(
      `SELECT
        t._id,
        t._id AS id,
        t.bookingId,
        t.freelancerId,
        t.created_at AS bookingDate,
        t.amount,
        COALESCE(t.bookingStatus, t.status) AS status,
        t.bookingStatus,
        t.status AS paymentStatus,
        t.description AS notes,
        t.created_at AS created_at,
        COALESCE(f.title, 'InstaYaar Booking') AS serviceTitle,
        CONCAT_WS(' ', f.firstName, f.lastName) AS yaarName,
        f.profile AS yaarProfile,
        f.phoneNumber AS yaarPhone
      FROM tbl_transactions t
      LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
      WHERE t.userId = ?
        AND (t.type = 'credit' OR t.bookingStatus IS NOT NULL)
        AND t.freelancerId IS NOT NULL
        AND t.freelancerId != ''
        AND (t.withdrawMethod IS NULL OR t.withdrawMethod = '')
      ORDER BY t.created_at DESC
      LIMIT 100`,
      [user_id]
    );

    // 2. Fetch Real Reviews Given by this Client
    const reviews = await safeQuery(
      `SELECT
        cr._id,
        cr.bookingId,
        cr.freelancerId,
        cr.rating,
        cr.created_at,
        CONCAT_WS(' ', f.firstName, f.lastName) AS yaarName,
        f.profile AS yaarProfile,
        COALESCE(f.title, 'Direct Review') AS serviceTitle
      FROM tbl_client_reviews cr
      LEFT JOIN tbl_yaars f ON f._id = cr.freelancerId
      WHERE cr.clientId = ?
      ORDER BY cr.created_at DESC
      LIMIT 50`,
      [user_id]
    );

    // 3. Fetch Real Support Conversations
    const supportTickets = await safeQuery(
      `SELECT
        sc.id AS ticketId,
        COALESCE(sc.id, 0) AS id,
        'Support Inquiry' AS subject,
        sc.status,
        sc.created_at,
        sc.updated_at
      FROM support_conversations sc
      WHERE sc.user_id = ? AND sc.user_type IN ('employer', 'user', 'client')
      ORDER BY sc.created_at DESC
      LIMIT 20`,
      [user_id]
    );

    // 4. Fetch Real Admin Notes
    await ensureAdminNotesTable();
    const adminNotes = await safeQuery(
      "SELECT * FROM tbl_admin_notes WHERE (targetType = 'client' OR targetType = 'user' OR targetType = 'employer') AND targetId = ? ORDER BY created_at DESC",
      [user_id]
    );

    // 5. Fetch Real Audit Logs
    const auditLogs = await safeQuery(
      `SELECT * FROM tbl_audit_logs WHERE target_id = ? OR actor_id = ? ORDER BY created_at DESC LIMIT 50`,
      [user_id, user_id]
    );

    // 6. Calculate Stats
    const totalBookings = bookings.length;
    const completedBookings = bookings.filter(b => b.status === 'completed').length;
    const cancelledBookings = bookings.filter(b => b.status === 'cancelled' || b.status === 'rejected').length;
    const totalSpent = bookings
      .filter(b => b.status === 'completed' || b.paymentStatus === 'paid' || b.paymentStatus === 'escrowed')
      .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

    const totalReviewScore = reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
    const averageRating = reviews.length > 0 ? (totalReviewScore / reviews.length).toFixed(1) : '0.0';

    // Find Favourite Activity / Category
    const categoryCounts = {};
    bookings.forEach(b => {
      const cat = b.categoryName || b.serviceTitle || 'General';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });
    let favouriteActivity = 'None';
    let maxCount = 0;
    Object.entries(categoryCounts).forEach(([cat, count]) => {
      if (count > maxCount) {
        maxCount = count;
        favouriteActivity = cat;
      }
    });

    const lastBooking = bookings[0] ? bookings[0].created_at : null;

    const stats = {
      totalBookings,
      completedBookings,
      cancelledBookings,
      totalSpent,
      refundsIssued: 0,
      averageRating: parseFloat(averageRating),
      totalReviews: reviews.length,
      favouriteActivity: favouriteActivity !== 'None' ? favouriteActivity : (interests[0] || 'Explore'),
      mostBookedCategory: favouriteActivity !== 'None' ? favouriteActivity : (interests[0] || 'Explore'),
      lastBookingDate: lastBooking
    };

    const enriched = {
      ...user,
      user_id: user._id,
      mobile_number: user.phoneNumber,
      interests,
      lookingFor,
      onboardingState,
      profile: user.profile || null,
      photos: user.profile ? [{ id: 'primary', url: user.profile, title: 'Profile Photo' }] : [],
      documents: [],
      kundli: null,
      preferences: {
        interests,
        lookingFor,
        preferredAreas: user.city ? [user.city] : [],
      },
      subscriptions: [],
      bookings,
      reviews,
      supportTickets,
      adminNotes,
      auditLogs,
      stats,
      onboarding_status: {
        profile_completed: Boolean(user.firstName),
        preferences_completed: interests.length > 0,
        mcq_completed: true,
        kundli_completed: true,
        photos_uploaded: Boolean(user.profile),
        selfie_verified: Boolean(user.isSelfieVerified),
        id_verified: Boolean(user.isAadharVerified || user.isVerified)
      }
    };
    return handleSuccess(res, 200, "Client details fetched successfully", enriched);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};


export const get_user_control_center = async (req, res) => {
  try {
    const { user_id } = req.params;
    const [user] = await apiModel.fetch_user_by_id(user_id);

    if (!user) {
      return handleError(res, 404, "Client not found");
    }

    const [
      jobs,
      serviceBookings,
      jobApplications,
      reports,
      auditLogs,
      activityLogs,
    ] = await Promise.all([
      Promise.resolve([]), // jobs (deprecated)
      safeQuery(
        `SELECT
          t.*,
          COALESCE(f.title, 'InstaYaar Service') AS serviceTitle,
          f.price AS servicePrice,
          CONCAT_WS(' ', f.firstName, f.lastName) AS freelancerName,
          f.phoneNumber AS freelancerPhone
        FROM tbl_transactions t
        LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
        WHERE t.userId = ?
          AND (t.type = 'credit' OR t.bookingStatus IS NOT NULL)
          AND t.freelancerId IS NOT NULL
          AND t.freelancerId != ''
          AND (t.withdrawMethod IS NULL OR t.withdrawMethod = '')
        ORDER BY t.created_at DESC
        LIMIT 100`,
        [user_id]
      ),
      Promise.resolve([]), // jobApplications (deprecated)
      safeQuery(
        `SELECT *
        FROM tbl_reports
        WHERE reporter_user_id = ? OR reported_user_id = ?
        ORDER BY reported_at DESC
        LIMIT 100`,
        [user_id, user_id]
      ),
      safeQuery(
        `SELECT *
        FROM tbl_audit_logs
        WHERE target_id = ? OR actor_id = ?
        ORDER BY created_at DESC
        LIMIT 100`,
        [user_id, user_id]
      ),
      safeQuery(
        `SELECT *
        FROM tbl_user_activity_log
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 100`,
        [user_id]
      ),
    ]);

    const scheduledJobs = jobs.filter((job) => (job.type || "scheduled") !== "instant");
    const instantPosts = jobs.filter((job) => job.type === "instant");
    const workBookings = [...serviceBookings, ...jobApplications].sort((a, b) => {
      const left = new Date(a.created_at || 0).getTime();
      const right = new Date(b.created_at || 0).getTime();
      return right - left;
    });

    return handleSuccess(res, 200, "User control center fetched successfully", {
      summary: {
        total_posts: jobs.length,
        scheduled_jobs: scheduledJobs.length,
        instant_posts: instantPosts.length,
        service_bookings: serviceBookings.length,
        job_applications: jobApplications.length,
        reports: reports.length,
        history_events: auditLogs.length + activityLogs.length,
      },
      posts: {
        jobs: scheduledJobs,
        instant: instantPosts,
      },
      work: {
        service_bookings: serviceBookings,
        job_applications: jobApplications,
        combined: workBookings,
      },
      reports,
      history: {
        audit_logs: auditLogs,
        activity_logs: activityLogs,
      },
    });
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const update_user_details = async (req, res) => {
  try {
    const { user_id } = req.params;
    const data = { ...req.body };
    if (data.mobile_number) {
      data.phoneNumber = data.mobile_number;
      delete data.mobile_number;
    }
    if (data.user_id) delete data.user_id;

    await apiModel.update_user(user_id, data);
    return handleSuccess(res, 200, "User updated successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const approve_user = async (req, res) => {
  try {
    const { user_id } = req.body;
    const [client] = await apiModel.fetch_user_by_id(user_id);
    if (!client) {
      return handleError(res, 404, "User not found");
    }
    const previousStatus = String(client.status || "unknown").trim().toLowerCase();
    await apiModel.update_account_status(user_id, 'active');
    if (previousStatus !== "active") {
      const name = [client.firstName, client.lastName].filter(Boolean).join(" ").trim() || "Client";
      await UserNotificationService.sendToUser(user_id, "Employer", {
        title: "Your Client account is active",
        body: `Congratulations ${name}. Your InstaYaar Client account has been approved and you can now book Yaars.`,
        data: {
          type: "client_status_update",
          status: "active",
          previousStatus,
          userId: user_id,
          redirect: "/discover",
        },
      });
    }
    return handleSuccess(res, 200, "User approved successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const reject_user = async (req, res) => {
  try {
    const { user_id } = req.body;
    await apiModel.update_account_status(user_id, 'inactive');
    return handleSuccess(res, 200, "User rejected successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const suspend_user = async (req, res) => {
  try {
    const { user_id } = req.body;
    await apiModel.update_account_status(user_id, 'suspended');
    return handleSuccess(res, 200, "User suspended successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const hold_user = async (req, res) => {
  try {
    const { user_id } = req.body;
    await apiModel.update_account_status(user_id, 'hold');
    return handleSuccess(res, 200, "User placed on hold successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const block_user = async (req, res) => {
  try {
    const { user_id } = req.body;
    await apiModel.update_account_status(user_id, 'suspended');
    return handleSuccess(res, 200, "User blocked successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const unblock_user = async (req, res) => {
  try {
    const { user_id } = req.body;
    await apiModel.update_account_status(user_id, 'active');
    return handleSuccess(res, 200, "User unblocked successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const restore_user = async (req, res) => {
  try {
    const { user_id } = req.body;
    await apiModel.update_account_status(user_id, 'active');
    return handleSuccess(res, 200, "User restored successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const get_deleted_users = async (req, res) => {
  try {
    const users = await apiModel.fetch_deleted_users();
    const mapped = users.map(u => ({
      ...u,
      user_id: u._id,
      mobile_number: u.phoneNumber
    }));
    return handleSuccess(res, 200, "Deleted users fetched successfully", mapped);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

// Photo and Document Verification Stubs (Legacy compatibility)
export const approve_photo = async (req, res) => handleSuccess(res, 200, "Photo approved successfully");
export const reject_photo = async (req, res) => handleSuccess(res, 200, "Photo rejected successfully");
export const delete_user_photo = async (req, res) => handleSuccess(res, 200, "Photo deleted successfully");
export const replace_primary_photo = async (req, res) => handleSuccess(res, 200, "Primary photo replaced successfully");
export const replace_user_photo = async (req, res) => handleSuccess(res, 200, "Photo replaced successfully");
export const set_primary_photo = async (req, res) => handleSuccess(res, 200, "Primary photo set successfully");
export const upload_user_photo = async (req, res) => handleSuccess(res, 200, "Photo uploaded successfully");

export const increase_verification_attempts = async (req, res) => handleSuccess(res, 200, "Verification attempts updated");
export const bypass_verification = async (req, res) => handleSuccess(res, 200, "Verification bypassed successfully");
export const reset_verification = async (req, res) => handleSuccess(res, 200, "Verification reset successfully");

// Subscription Stubs (Legacy compatibility)
export const get_subscription_plans = async (req, res) => handleSuccess(res, 200, "Plans fetched", []);
export const create_subscription_plan = async (req, res) => handleSuccess(res, 201, "Plan created");
export const update_subscription_plan = async (req, res) => handleSuccess(res, 200, "Plan updated");
export const delete_subscription_plan = async (req, res) => handleSuccess(res, 200, "Plan deleted");
export const get_all_subscriptions = async (req, res) => handleSuccess(res, 200, "Subscriptions fetched", []);
export const get_subscription_details = async (req, res) => handleSuccess(res, 200, "Details fetched", {});
export const update_subscription = async (req, res) => handleSuccess(res, 200, "Subscription updated");
export const cancel_subscription = async (req, res) => handleSuccess(res, 200, "Subscription cancelled");
export const activate_subscription = async (req, res) => handleSuccess(res, 200, "Subscription activated");
export const get_subscription_statistics = async (req, res) => handleSuccess(res, 200, "Stats fetched", {});
export const get_payment_transactions = async (req, res) => handleSuccess(res, 200, "Transactions fetched", []);
export const get_expiring_subscriptions = async (req, res) => handleSuccess(res, 200, "Expiring subscriptions fetched", []);

// ======================= ADMIN NOTES =======================
export const ensureAdminNotesTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS tbl_admin_notes (
      _id VARCHAR(50) PRIMARY KEY,
      targetType VARCHAR(50) NOT NULL DEFAULT 'yaar',
      targetId VARCHAR(50) NOT NULL,
      adminId VARCHAR(50) NULL,
      adminName VARCHAR(255) NULL,
      note TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_target (targetType, targetId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

export const get_admin_notes = async (req, res) => {
  try {
    await ensureAdminNotesTable();
    const { targetType = 'yaar', targetId } = req.params;
    const notes = await db.query(
      "SELECT * FROM tbl_admin_notes WHERE targetType = ? AND targetId = ? ORDER BY created_at DESC",
      [targetType, targetId]
    );
    return handleSuccess(res, 200, "Notes fetched successfully", notes);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const create_admin_note = async (req, res) => {
  try {
    await ensureAdminNotesTable();
    const { targetType = 'yaar', targetId } = req.params;
    const { note } = req.body;
    if (!note || !note.trim()) {
      return handleError(res, 400, "Note content is required");
    }
    const _id = new Date().getTime().toString() + Math.random().toString(36).substring(2, 7);
    const adminId = req.admin?._id || req.admin?.id || "admin";
    const adminName = req.admin?.name || req.admin?.email || "Admin";

    await db.query(
      "INSERT INTO tbl_admin_notes (_id, targetType, targetId, adminId, adminName, note) VALUES (?, ?, ?, ?, ?, ?)",
      [_id, targetType, targetId, adminId, adminName, note.trim()]
    );

    const [created] = await db.query("SELECT * FROM tbl_admin_notes WHERE _id = ?", [_id]);
    return handleSuccess(res, 201, "Note added successfully", created);
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};

export const delete_admin_note = async (req, res) => {
  try {
    await ensureAdminNotesTable();
    const { noteId } = req.params;
    await db.query("DELETE FROM tbl_admin_notes WHERE _id = ?", [noteId]);
    return handleSuccess(res, 200, "Note deleted successfully");
  } catch (error) {
    return handleError(res, 500, error.message);
  }
};
