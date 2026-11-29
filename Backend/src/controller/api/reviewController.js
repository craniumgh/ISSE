import crypto from "crypto";
import db from "../../config/db.js";
import auditLogger from "../../utils/auditLogger.js";
import { UserNotificationService } from "../../utils/notificationService.js";

// Ensure columns exist in tbl_client_reviews
export const ensureClientReviewTableColumns = async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS tbl_client_reviews (
        _id VARCHAR(24) PRIMARY KEY,
        sourceType ENUM('service', 'job', 'direct') NOT NULL DEFAULT 'direct',
        bookingId VARCHAR(50) NULL,
        applicationId VARCHAR(50) NULL,
        clientId VARCHAR(50) NOT NULL,
        freelancerId VARCHAR(50) NOT NULL,
        rating INT NOT NULL,
        review TEXT NULL,
        tags TEXT NULL,
        reviewerRole ENUM('client', 'yaar') DEFAULT 'client',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_client_rating_client (clientId),
        INDEX idx_client_rating_freelancer (freelancerId),
        INDEX idx_client_rating_booking (bookingId)
      )
    `);

    const cols = await db.query("SHOW COLUMNS FROM tbl_client_reviews");
    const colSet = new Set((cols || []).map((c) => c.Field));
    if (!colSet.has("review")) {
      await db.query("ALTER TABLE tbl_client_reviews ADD COLUMN review TEXT NULL AFTER rating");
    }
    if (!colSet.has("tags")) {
      await db.query("ALTER TABLE tbl_client_reviews ADD COLUMN tags TEXT NULL AFTER review");
    }
    if (!colSet.has("bookingId")) {
      await db.query("ALTER TABLE tbl_client_reviews ADD COLUMN bookingId VARCHAR(50) NULL AFTER sourceType");
    }
    if (!colSet.has("reviewerRole")) {
      await db.query("ALTER TABLE tbl_client_reviews ADD COLUMN reviewerRole ENUM('client', 'yaar') DEFAULT 'client' AFTER tags");
    }

    // Clean up any obsolete single-column unique indexes and ensure composite unique indexes
    try {
      const existingIndexes = await db.query("SHOW INDEX FROM tbl_client_reviews");
      const indexNames = new Set((existingIndexes || []).map((idx) => idx.Key_name));
      if (indexNames.has("uniq_client_service_review")) {
        await db.query("ALTER TABLE tbl_client_reviews DROP INDEX uniq_client_service_review").catch(() => {});
      }
      if (indexNames.has("uniq_client_job_review")) {
        await db.query("ALTER TABLE tbl_client_reviews DROP INDEX uniq_client_job_review").catch(() => {});
      }
      if (!indexNames.has("uniq_service_review_per_role")) {
        await db.query("ALTER TABLE tbl_client_reviews ADD UNIQUE INDEX uniq_service_review_per_role (bookingId, reviewerRole)").catch(() => {});
      }
      if (!indexNames.has("uniq_job_review_per_role")) {
        await db.query("ALTER TABLE tbl_client_reviews ADD UNIQUE INDEX uniq_job_review_per_role (applicationId, reviewerRole)").catch(() => {});
      }
    } catch (_) {}
  } catch (err) {
    console.error("❌ Error ensuring client review table columns:", err.message);
  }
};

// Run table initialization
ensureClientReviewTableColumns();

export const updateFreelancerRating = async (freelancerId) => {
  try {
    const reviews = await db.query(
      "SELECT rating FROM tbl_client_reviews WHERE freelancerId = ? AND (reviewerRole = 'client' OR reviewerRole IS NULL)",
      [freelancerId]
    );

    const totalReviews = reviews.length;
    if (totalReviews === 0) {
      await db.query("UPDATE tbl_yaars SET averageRating = 0, totalReview = 0 WHERE _id = ?", [freelancerId]);
      return;
    }

    const sumRating = reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
    const avgRating = sumRating / totalReviews;

    await db.query(
      "UPDATE tbl_yaars SET averageRating = ?, totalReview = ? WHERE _id = ?",
      [Number(avgRating.toFixed(1)), totalReviews, freelancerId]
    );
  } catch (err) {
    console.error("❌ Error updating expert rating:", err);
  }
};

export const getClientRatingSummary = async (clientId) => {
  try {
    const rows = await db.query(
      "SELECT AVG(rating) AS averageRating, COUNT(*) AS totalReview FROM tbl_client_reviews WHERE clientId = ? AND reviewerRole = 'yaar'",
      [clientId]
    );
    const row = rows?.[0] || {};
    const totalReview = Number(row.totalReview || 0);
    const averageRating = totalReview ? Number(Number(row.averageRating || 0).toFixed(1)) : 0;
    return { averageRating, totalReview };
  } catch (err) {
    return { averageRating: 0, totalReview: 0 };
  }
};

export const addServiceReviewController = async (req, res) => {
  try {
    const clientId = req.userId || req.user?._id;
    let { freelancerId, yaarId, bookingId, bookingCode, rating, review, comment, tags } = req.body;
    const normalizedRating = Number(rating);

    let effectiveFreelancerId = freelancerId || yaarId;
    const effectiveBookingId = bookingId || bookingCode;

    if (!effectiveFreelancerId && effectiveBookingId) {
      const rows = await db.query(
        "SELECT freelancerId, userId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
        [effectiveBookingId, effectiveBookingId]
      );
      if (rows && rows.length > 0) {
        effectiveFreelancerId = rows[0].freelancerId;
      }
    }

    if (!effectiveFreelancerId) {
      return res.status(400).json({ success: false, message: "Yaar ID (freelancerId) or Booking ID is required" });
    }

    if (!Number.isInteger(normalizedRating) || normalizedRating < 1 || normalizedRating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
    }

    await ensureClientReviewTableColumns();

    const effectiveReviewText = review || comment || "";
    const effectiveTagsString = Array.isArray(tags) ? JSON.stringify(tags) : (typeof tags === 'string' ? tags : null);

    const _id = crypto.randomBytes(12).toString("hex");
    await db.query(
      `INSERT INTO tbl_client_reviews (_id, sourceType, bookingId, clientId, freelancerId, rating, review, tags, reviewerRole)
       VALUES (?, 'service', ?, ?, ?, ?, ?, ?, 'client')`,
      [_id, effectiveBookingId || null, clientId || 'client', effectiveFreelancerId, normalizedRating, effectiveReviewText, effectiveTagsString]
    );

    await updateFreelancerRating(effectiveFreelancerId);

    // Audit log for client review submission
    try {
      auditLogger.log({
        actor: {
          actor_type: "client",
          actor_id: clientId,
          actor_role: "client",
        },
        category: "review_management",
        actionType: "CLIENT_REVIEW_SUBMITTED",
        targetEntity: "expert",
        targetId: String(effectiveFreelancerId),
        description: `Client submitted a ${normalizedRating}-star rating review for Yaar.`,
        req,
        status: "success",
        metadata: { rating: normalizedRating, reviewId: _id, freelancerId: effectiveFreelancerId, bookingId: effectiveBookingId },
      });
    } catch (_) {}

    // Notify expert via FCM
    try {
      await UserNotificationService.sendToUser(effectiveFreelancerId, "Yaar", {
        type: "review_received",
        title: "New Review Received! 🌟",
        body: `You received a ${normalizedRating}-star review.`,
        data: {
          type: "review_received",
          rating: String(normalizedRating),
          bookingId: effectiveBookingId,
          freelancerId: effectiveFreelancerId,
        },
      });
    } catch (_) {}

    return res.status(201).json({ success: true, message: "Review submitted successfully", data: { _id } });
  } catch (error) {
    console.error("Error in addServiceReviewController:", error);
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const addJobReviewController = async (req, res) => {
  return res.status(404).json({ success: false, message: "Endpoint no longer supported" });
};

export const addClientReviewByFreelancerController = async (req, res) => {
  try {
    const freelancerId = req.userId || req.user?._id || req.freelancer?._id;
    let { clientId, userId, bookingId, bookingCode, rating, review, comment, tags, sourceType } = req.body;
    const normalizedRating = Number(rating);

    let effectiveClientId = clientId || userId;
    const effectiveBookingId = bookingId || bookingCode;

    if (!effectiveClientId && effectiveBookingId) {
      const rows = await db.query(
        "SELECT userId, freelancerId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
        [effectiveBookingId, effectiveBookingId]
      );
      if (rows && rows.length > 0) {
        effectiveClientId = rows[0].userId;
      }
    }

    if (!effectiveClientId) {
      return res.status(400).json({ success: false, message: "Client ID or Booking ID is required" });
    }

    if (!Number.isInteger(normalizedRating) || normalizedRating < 1 || normalizedRating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
    }

    await ensureClientReviewTableColumns();

    const effectiveReviewText = review || comment || "";
    const effectiveTagsString = Array.isArray(tags) ? JSON.stringify(tags) : (typeof tags === 'string' ? tags : null);

    let _id;
    if (effectiveBookingId) {
      const existing = await db.query(
        "SELECT _id FROM tbl_client_reviews WHERE (bookingId = ? OR bookingId = ?) AND reviewerRole = 'yaar' LIMIT 1",
        [effectiveBookingId, effectiveBookingId]
      );
      if (existing && existing.length > 0) {
        _id = existing[0]._id;
        await db.query(
          `UPDATE tbl_client_reviews 
           SET rating = ?, review = ?, tags = ?, clientId = ?, freelancerId = ?, sourceType = ?
           WHERE _id = ?`,
          [normalizedRating, effectiveReviewText, effectiveTagsString, effectiveClientId, freelancerId || 'yaar', sourceType || 'service', _id]
        );
      }
    }

    if (!_id) {
      _id = crypto.randomBytes(12).toString("hex");
      await db.query(
        `INSERT INTO tbl_client_reviews (_id, sourceType, bookingId, clientId, freelancerId, rating, review, tags, reviewerRole)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'yaar')`,
        [_id, sourceType || 'service', effectiveBookingId || null, effectiveClientId, freelancerId || 'yaar', normalizedRating, effectiveReviewText, effectiveTagsString]
      );
    }

    // Audit log
    try {
      auditLogger.log({
        actor: {
          actor_type: "freelancer",
          actor_id: freelancerId,
          actor_role: "freelancer",
        },
        category: "review_management",
        actionType: "YAAR_REVIEW_SUBMITTED",
        targetEntity: "client",
        targetId: String(effectiveClientId),
        description: `Yaar submitted a ${normalizedRating}-star rating review for Client.`,
        req,
        status: "success",
        metadata: { rating: normalizedRating, reviewId: _id, freelancerId, clientId: effectiveClientId, bookingId: effectiveBookingId },
      });
    } catch (_) {}

    // Notify client via FCM
    try {
      await UserNotificationService.sendToUser(effectiveClientId, "Client", {
        type: "review_received",
        title: "New Review Received! 🌟",
        body: `Your Yaar rated you ${normalizedRating} stars.`,
        data: {
          type: "review_received",
          rating: String(normalizedRating),
          bookingId: effectiveBookingId,
          freelancerId,
        },
      });
    } catch (_) {}

    return res.status(201).json({ success: true, message: "Client review submitted successfully", data: { _id } });
  } catch (error) {
    console.error("Error in addClientReviewByFreelancerController:", error);
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const addClientReviewController = addClientReviewByFreelancerController;

export const getMyFreelancerReviewsController = async (req, res) => {
  try {
    const freelancerId = req.userId || req.user?._id;
    if (!freelancerId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    await ensureClientReviewTableColumns();

    const reviews = await db.query(
      `SELECT r._id, r.rating, r.review, r.tags, r.bookingId, r.sourceType, r.reviewerRole, r.created_at,
        c._id AS clientId, c.firstName AS clientFirstName, c.lastName AS clientLastName,
        c.profile AS clientProfile, c.city AS clientCity, c.state AS clientState
       FROM tbl_client_reviews r
       LEFT JOIN tbl_clients c ON c._id = r.clientId
       WHERE r.freelancerId = ? AND (r.reviewerRole = 'client' OR r.reviewerRole IS NULL)
       ORDER BY r.created_at DESC`,
      [freelancerId]
    );

    const totalReviews = reviews.length;
    let sumRating = 0;
    const ratingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    const formattedReviews = reviews.map((r) => {
      const numRating = Math.max(1, Math.min(5, Number(r.rating) || 5));
      sumRating += numRating;
      if (ratingBreakdown[numRating] !== undefined) {
        ratingBreakdown[numRating]++;
      }

      let parsedTags = [];
      if (r.tags) {
        try {
          parsedTags = typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags;
          if (!Array.isArray(parsedTags)) parsedTags = [String(r.tags)];
        } catch (_) {
          parsedTags = String(r.tags).split(',').map((t) => t.trim()).filter(Boolean);
        }
      }

      const reviewerFirstName = r.clientFirstName || 'Client';
      const reviewerLastName = r.clientLastName || '';
      const reviewerFullName = `${reviewerFirstName} ${reviewerLastName}`.trim();
      const locationParts = [r.clientCity, r.clientState].filter(Boolean);

      return {
        _id: r._id,
        id: r._id,
        rating: numRating,
        review: r.review || '',
        comment: r.review || '',
        tags: parsedTags,
        bookingId: r.bookingId || '',
        reviewerRole: r.reviewerRole || 'client',
        reviewerId: r.clientId || '',
        reviewerName: reviewerFullName || 'Verified Client',
        reviewerFirstName: reviewerFirstName,
        reviewerLastName: reviewerLastName,
        reviewerAvatar: r.clientProfile || '',
        reviewerCity: locationParts.join(', '),
        created_at: r.created_at,
        createdAt: r.created_at,
      };
    });

    const averageRating = totalReviews > 0 ? Number((sumRating / totalReviews).toFixed(1)) : 0;

    const summary = {
      averageRating,
      totalReviews,
      ratingBreakdown,
    };

    return res.status(200).json({
      success: true,
      message: "Freelancer reviews fetched successfully",
      data: formattedReviews,
      result: formattedReviews,
      reviews: formattedReviews,
      summary,
    });
  } catch (error) {
    console.error("Error in getMyFreelancerReviewsController:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getMyClientReviewsController = async (req, res) => {
  try {
    const clientId = req.userId || req.user?._id;
    if (!clientId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    await ensureClientReviewTableColumns();

    const reviews = await db.query(
      `SELECT r._id, r.rating, r.review, r.tags, r.bookingId, r.sourceType, r.reviewerRole, r.created_at,
        y._id AS yaarId, y.firstName AS yaarFirstName, y.lastName AS yaarLastName,
        y.profile AS yaarProfile, y.city AS yaarCity, y.state AS yaarState
       FROM tbl_client_reviews r
       LEFT JOIN tbl_yaars y ON y._id = r.freelancerId
       WHERE r.clientId = ? AND r.reviewerRole = 'yaar'
       ORDER BY r.created_at DESC`,
      [clientId]
    );

    const totalReviews = reviews.length;
    let sumRating = 0;
    const ratingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    const formattedReviews = reviews.map((r) => {
      const numRating = Math.max(1, Math.min(5, Number(r.rating) || 5));
      sumRating += numRating;
      if (ratingBreakdown[numRating] !== undefined) {
        ratingBreakdown[numRating]++;
      }

      let parsedTags = [];
      if (r.tags) {
        try {
          parsedTags = typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags;
          if (!Array.isArray(parsedTags)) parsedTags = [String(r.tags)];
        } catch (_) {
          parsedTags = String(r.tags).split(',').map((t) => t.trim()).filter(Boolean);
        }
      }

      const reviewerFirstName = r.yaarFirstName || 'Yaar';
      const reviewerLastName = r.yaarLastName || '';
      const reviewerFullName = `${reviewerFirstName} ${reviewerLastName}`.trim();
      const locationParts = [r.yaarCity, r.yaarState].filter(Boolean);

      return {
        _id: r._id,
        id: r._id,
        rating: numRating,
        review: r.review || '',
        comment: r.review || '',
        tags: parsedTags,
        bookingId: r.bookingId || '',
        reviewerRole: r.reviewerRole || 'yaar',
        reviewerId: r.yaarId || '',
        reviewerName: reviewerFullName || 'Verified Yaar',
        reviewerFirstName: reviewerFirstName,
        reviewerLastName: reviewerLastName,
        reviewerAvatar: r.yaarProfile || '',
        reviewerCity: locationParts.join(', '),
        created_at: r.created_at,
        createdAt: r.created_at,
      };
    });

    const averageRating = totalReviews > 0 ? Number((sumRating / totalReviews).toFixed(1)) : 0;

    const summary = {
      averageRating,
      totalReviews,
      ratingBreakdown,
    };

    return res.status(200).json({
      success: true,
      message: "Client reviews fetched successfully",
      data: formattedReviews,
      result: formattedReviews,
      reviews: formattedReviews,
      summary,
    });
  } catch (error) {
    console.error("Error in getMyClientReviewsController:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};


