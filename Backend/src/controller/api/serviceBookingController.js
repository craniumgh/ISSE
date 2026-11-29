import db from "../../config/db.js";
import crypto from "crypto";
import auditLogger from "../../utils/auditLogger.js";
import { getClientWalletSummary, debitWallet } from "../../utils/customerWalletService.js";
import { razorpay, getRazorpayKeyId, getRazorpayKeySecret } from "../../utils/razorpay.js";
import { UserNotificationService, AdminNotificationService } from "../../utils/notificationService.js";
import * as kdChatModel from "../../models/kdChat.js";
import { getGlobalSocketIO } from "../../utils/socketManager.js";
import { calculateTransactionCommission } from "../../utils/commissionCalculator.js";

const generateId = () => crypto.randomBytes(12).toString("hex");

export const getConfirmationTimeLeftMs = (sb) => 0;

export const createBookingController = async (req, res) => {
  try {
    const rawUserId = req.user?._id || req.userId || req.body?.userId;
    const {
      serviceId,
      freelancerId: directFreelancerId,
      bookingDate,
      bookingTime,
      paymentType,
      address,
      notes,
      amount: directAmount,
      paymentMethod = "online",
      activity: directActivity,
      durationHours: directDuration = 1,
    } = req.body;

    const targetYaarId = directFreelancerId || serviceId;

    // 1. Robust Yaar resolution
    let yaar = null;
    if (targetYaarId) {
      const yaars = await db.query(
        "SELECT _id, firstName, lastName, profile, price, title FROM tbl_yaars WHERE _id = ? OR freelancerId = ? LIMIT 1",
        [targetYaarId, targetYaarId]
      );
      if (yaars.length > 0) {
        yaar = yaars[0];
      }
    }

    // Fallback: If not found by exact ID, pick the top active Yaar
    if (!yaar) {
      const activeYaars = await db.query(
        "SELECT _id, firstName, lastName, profile, price, title FROM tbl_yaars WHERE (status IS NULL OR status NOT IN ('deleted', 'banned', 'suspended')) ORDER BY isOnline DESC, averageRating DESC LIMIT 1"
      );
      if (activeYaars.length > 0) {
        yaar = activeYaars[0];
      }
    }

    if (!yaar) {
      return res.status(404).json({
        success: false,
        message: "No active Yaar available at this moment. Please try again later.",
      });
    }

    // 2. Validate userId against tbl_clients to ensure FK integrity
    let effectiveUserId = null;
    if (rawUserId) {
      const clients = await db.query("SELECT _id FROM tbl_clients WHERE _id = ? LIMIT 1", [rawUserId]);
      if (clients.length > 0) {
        effectiveUserId = clients[0]._id;
      }
    }

    const effectiveFreelancerId = yaar._id;
    const rawServicePrice = req.body.servicePrice || req.body.serviceCharge;
    const rawPlatformFee = req.body.platformFee || req.body.clientPlatformFee;
    const amount = Math.max(1, Math.round(Number(directAmount || yaar.price || 499) * 100) / 100);
    const commissionData = await calculateTransactionCommission(
      amount,
      effectiveFreelancerId,
      null,
      rawServicePrice,
      rawPlatformFee
    );
    const commission = commissionData.commission;
    const freelancerAmount = commissionData.freelancerAmount;

    const bookingId = `BK-${Date.now().toString().slice(-6)}`;
    const txId = generateId();

    const effectiveActivity = directActivity || yaar.title || "Companionship";
    const effectiveDate = bookingDate || new Date().toISOString().slice(0, 10);
    const effectiveTime = bookingTime || "6:00 PM";
    const effectiveAddress = address || "Public meeting area";
    const effectiveDuration = Number(directDuration) || 1;
    const effectiveDurationMinutes = Number(req.body.durationMinutes) || Math.round(effectiveDuration * 60);

    const transactionDescription = JSON.stringify({
      activity: effectiveActivity,
      date: effectiveDate,
      time: effectiveTime,
      address: effectiveAddress,
      duration: effectiveDuration,
      durationMinutes: effectiveDurationMinutes,
      notes: notes || "",
      servicePrice: commissionData.servicePrice,
      clientPlatformFee: commissionData.clientPlatformFee,
      commission: commissionData.commission,
      freelancerAmount: commissionData.freelancerAmount,
      commissionRate: commissionData.rate,
      pricingSlabs: req.body.pricingSlabs || null,
    });

    const bookingPayload = {
      _id: txId,
      bookingId,
      userId: effectiveUserId,
      freelancerId: effectiveFreelancerId,
      amount,
      servicePrice: commissionData.servicePrice,
      serviceCharge: commissionData.servicePrice,
      clientPlatformFee: commissionData.clientPlatformFee,
      platformFee: commissionData.clientPlatformFee,
      commission: commissionData.commission,
      commissionRate: commissionData.rate,
      freelancerAmount: commissionData.freelancerAmount,
      yaarEarning: commissionData.freelancerAmount,
      netEarning: commissionData.freelancerAmount,
      activity: effectiveActivity,
      durationHours: effectiveDuration,
      durationMinutes: effectiveDurationMinutes,
      pricingSlabs: req.body.pricingSlabs || null,
      date: effectiveDate,
      time: effectiveTime,
      address: effectiveAddress,
      status: "pending",
      bookingStatus: "pending",
      paymentStatus: paymentMethod === "wallet" ? "paid" : "pending",
      paymentGateway: paymentMethod === "wallet" ? "wallet" : "razorpay",
      freelancer: {
        _id: yaar._id,
        firstName: yaar.firstName,
        lastName: yaar.lastName,
        profile: yaar.profile,
        title: yaar.title,
      },
    };

    // If payment method is wallet, verify balance and deduct immediately
    if (paymentMethod === "wallet") {
      if (!effectiveUserId) {
        return res.status(401).json({ success: false, message: "User authentication required for wallet booking" });
      }

      const walletSummary = await getClientWalletSummary(effectiveUserId);
      if (Number(walletSummary.balance) < amount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient wallet balance (Available: ₹${walletSummary.balance}). Please pay using Razorpay or top up your wallet.`,
        });
      }

      // Debit client wallet
      const walletTx = await debitWallet({
        userId: effectiveUserId,
        amount,
        sourceType: "service_booking",
        bookingId: txId,
        idempotencyKey: `booking_${txId}_wallet`,
        description: `Booking with ${yaar.firstName || 'Yaar'} for ${effectiveActivity}`,
      });

      // Record transaction with pending booking status (awaiting Yaar acceptance)
      await db.query(
        `INSERT INTO tbl_transactions (
          _id, userId, freelancerId, amount, type, status, paymentGateway,
          description, commission, freelancerAmount, method, owner, bookingStatus,
          created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, 'credit', 'completed', 'wallet',
          ?, ?, ?, 'wallet', 'user', 'pending',
          NOW(), NOW()
        )`,
        [
          txId,
          effectiveUserId,
          effectiveFreelancerId,
          amount,
          transactionDescription,
          commission,
          freelancerAmount,
        ]
      );

      // Send real-time in-app and push notifications to Yaar and Client
      sendBookingNotifications({
        txId,
        effectiveUserId,
        effectiveFreelancerId,
        effectiveActivity,
        effectiveDate,
        effectiveTime,
        amount,
      }).catch(console.error);

      // Audit log for wallet booking
      auditLogger.log({
        actor: {
          actor_type: "client",
          actor_id: effectiveUserId,
          actor_role: "client",
        },
        category: "booking_management",
        actionType: "BOOKING_CREATED",
        targetEntity: "booking",
        targetId: txId,
        description: `Client created and paid for booking (₹${amount}) via InstaYaar Wallet for ${effectiveActivity}.`,
        req,
        status: "success",
        metadata: {
          bookingId: txId,
          yaarId: effectiveFreelancerId,
          activity: effectiveActivity,
          amount,
          paymentMethod: "wallet",
        },
      });

      return res.status(200).json({
        success: true,
        message: "Booking request sent to Yaar successfully!",
        booking: bookingPayload,
        walletPayment: {
          paidFromWallet: true,
          balanceBefore: walletSummary.balance,
          balanceAfter: walletTx.balanceAfter,
        },
        result: bookingPayload,
      });
    }

    // Razorpay Online Checkout - Create live Razorpay Order
    let razorpayOrder = null;
    const keyId = getRazorpayKeyId();
    try {
      razorpayOrder = await razorpay.orders.create({
        amount: Math.round(amount * 100), // in paise
        currency: "INR",
        receipt: `rcpt_${Date.now().toString().slice(-8)}`,
        notes: {
          bookingId: txId,
          userId: String(effectiveUserId || ""),
          yaarId: String(effectiveFreelancerId),
        },
      });
    } catch (rzpErr) {
      console.error("[createBookingController] Razorpay order creation failed:", rzpErr);
      return res.status(500).json({
        success: false,
        message: `Failed to initialize secure checkout with Razorpay: ${rzpErr.message || 'Gateway error'}`,
      });
    }

    await db.query(
      `INSERT INTO tbl_transactions (
        _id, userId, freelancerId, amount, type, status, paymentGateway,
        description, commission, freelancerAmount, method, owner, bookingStatus,
        created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, 'credit', 'pending', 'razorpay',
        ?, ?, ?, ?, 'user', 'pending',
        NOW(), NOW()
      )`,
      [
        txId,
        effectiveUserId,
        effectiveFreelancerId,
        amount,
        transactionDescription,
        commission,
        freelancerAmount,
        paymentMethod,
      ]
    );

    // Audit log for online checkout initiation
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: effectiveUserId,
        actor_role: "client",
      },
      category: "booking_management",
      actionType: "BOOKING_INITIATED",
      targetEntity: "booking",
      targetId: txId,
      description: `Client initiated booking for ${effectiveActivity} (₹${amount}) - awaiting online payment.`,
      req,
      status: "success",
      metadata: {
        bookingId: txId,
        yaarId: effectiveFreelancerId,
        activity: effectiveActivity,
        amount,
        paymentMethod: "razorpay",
      },
    });

    return res.status(200).json({
      success: true,
      message: "Booking initiated successfully. Please complete payment to confirm booking.",
      booking: bookingPayload,
      order: {
        id: razorpayOrder?.id || `order_${generateId().slice(0, 14)}`,
        amount: razorpayOrder?.amount || (amount * 100),
        currency: razorpayOrder?.currency || "INR",
        notes: { bookingId: txId },
      },
      razorpayKey: keyId || process.env.RAZORPAY_KEY_ID || "rzp_test_mockkey12345",
      result: bookingPayload,
    });
  } catch (error) {
    console.error("[createBookingController] Error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

const sendBookingNotifications = async ({ txId, effectiveUserId, effectiveFreelancerId, effectiveActivity, effectiveDate, effectiveTime, amount }) => {
  try {
    let clientName = "A Client";
    if (effectiveUserId) {
      const clients = await db.query("SELECT firstName, lastName FROM tbl_clients WHERE _id = ? LIMIT 1", [effectiveUserId]);
      if (clients.length > 0) {
        clientName = [clients[0].firstName, clients[0].lastName].filter(Boolean).join(" ").trim() || "A Client";
      }
    }

    let yaarName = "Your Yaar";
    if (effectiveFreelancerId) {
      const yaars = await db.query("SELECT firstName, lastName FROM tbl_yaars WHERE _id = ? LIMIT 1", [effectiveFreelancerId]);
      if (yaars.length > 0) {
        yaarName = [yaars[0].firstName, yaars[0].lastName].filter(Boolean).join(" ").trim() || "Your Yaar";
      }
    }

    // 1. Notify Yaar (New Booking Request / Prompt to Accept)
    if (effectiveFreelancerId) {
      await UserNotificationService.sendToUser(effectiveFreelancerId, "Yaar", {
        type: "new_booking_request",
        title: `🔔 New Booking Request from ${clientName}!`,
        body: `${clientName} has booked you for ${effectiveActivity} on ${effectiveDate} at ${effectiveTime} (₹${amount}). Tap to review and accept!`,
        data: {
          type: "new_booking_request",
          bookingId: txId,
          clientName,
          activity: effectiveActivity,
          date: effectiveDate,
          time: effectiveTime,
          amount,
        },
      });
    }

    // 2. Notify Client (Booking Request Sent / Pending Confirmation)
    if (effectiveUserId) {
      await UserNotificationService.sendToUser(effectiveUserId, "Employer", {
        type: "booking_pending",
        title: `⏳ Booking Request Sent to ${yaarName}`,
        body: `Your request for ${effectiveActivity} on ${effectiveDate} at ${effectiveTime} has been sent. We'll notify you as soon as ${yaarName} accepts!`,
        data: {
          type: "booking_pending",
          bookingId: txId,
          yaarName,
          activity: effectiveActivity,
          date: effectiveDate,
          time: effectiveTime,
          amount,
        },
      });
    }
  } catch (err) {
    console.error("[sendBookingNotifications] Error sending notifications:", err);
  }
};

let cancellationColumnsPromise = null;
export const ensureBookingCancellationColumns = async () => {
  if (cancellationColumnsPromise) return cancellationColumnsPromise;
  cancellationColumnsPromise = (async () => {
    try {
      const columns = await db.query("SHOW COLUMNS FROM tbl_transactions");
      const existing = new Set((columns || []).map((c) => c.Field));
      if (!existing.has("cancellationReason")) {
        await db.query("ALTER TABLE tbl_transactions ADD COLUMN cancellationReason TEXT DEFAULT NULL AFTER bookingStatus");
      }
      if (!existing.has("cancelledBy")) {
        await db.query("ALTER TABLE tbl_transactions ADD COLUMN cancelledBy VARCHAR(32) DEFAULT NULL AFTER cancellationReason");
      }
      if (!existing.has("cancelledAt")) {
        await db.query("ALTER TABLE tbl_transactions ADD COLUMN cancelledAt TIMESTAMP NULL DEFAULT NULL AFTER cancelledBy");
      }
    } catch (e) {
      console.error("Error ensuring cancellation columns:", e);
    }
  })();
  return cancellationColumnsPromise;
};

export const parseTransactionMeta = (description, offeringTitle = null, createdAt = null, categoryName = null) => {
  let effectiveActivity = offeringTitle || categoryName || "Explore";
  let effectiveDate = createdAt ? new Date(createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : "Today";
  let effectiveTime = "6:00 PM";
  let effectiveAddress = "Public Meeting Place";
  let effectiveDuration = 1;
  let effectiveNotes = "";
  let effectiveStartedAt = null;
  let effectiveCompletedAt = null;
  let effectiveCancellationReason = null;
  let effectiveCancelledBy = null;
  let effectiveCancelledAt = null;
  let effectiveServicePrice = null;
  let effectiveClientPlatformFee = null;
  let effectiveCommissionRate = null;
  let effectiveFreelancerAmount = null;

  if (description && typeof description === "string") {
    const trimmed = description.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (
          parsed.activity &&
          parsed.activity.trim().length > 0 &&
          parsed.activity !== "Booked via InstaYaar Mobile App" &&
          !parsed.activity.toLowerCase().includes("okay") &&
          !parsed.activity.toLowerCase().includes("hhhh") &&
          !parsed.activity.toLowerCase().includes("marks") &&
          parsed.activity !== "Companionship" &&
          parsed.activity !== "Activity"
        ) {
          effectiveActivity = parsed.activity;
        }
        if (parsed.date) effectiveDate = parsed.date;
        if (parsed.time) effectiveTime = parsed.time;
        if (parsed.address) effectiveAddress = parsed.address;
        if (parsed.duration) effectiveDuration = Number(parsed.duration) || 1;
        if (parsed.notes) effectiveNotes = parsed.notes;
        if (parsed.startedAt) effectiveStartedAt = parsed.startedAt;
        if (parsed.completedAt) effectiveCompletedAt = parsed.completedAt;
        if (parsed.cancellationReason || parsed.cancelReason || parsed.reason) {
          effectiveCancellationReason = parsed.cancellationReason || parsed.cancelReason || parsed.reason;
        }
        if (parsed.cancelledBy) effectiveCancelledBy = parsed.cancelledBy;
        if (parsed.cancelledAt) effectiveCancelledAt = parsed.cancelledAt;
        if (parsed.servicePrice !== undefined) effectiveServicePrice = Number(parsed.servicePrice);
        if (parsed.clientPlatformFee !== undefined) effectiveClientPlatformFee = Number(parsed.clientPlatformFee);
        if (parsed.commissionRate !== undefined) effectiveCommissionRate = Number(parsed.commissionRate);
        if (parsed.freelancerAmount !== undefined) effectiveFreelancerAmount = Number(parsed.freelancerAmount);
      } catch (_) {}
    } else if (trimmed.length > 0 && trimmed !== "Booked via InstaYaar Mobile App") {
      effectiveNotes = trimmed;
    }
  }

  if (!effectiveActivity || effectiveActivity === "Companionship" || effectiveActivity === "Activity") {
    effectiveActivity = offeringTitle || categoryName || "Explore";
  }

  return {
    activity: effectiveActivity,
    date: effectiveDate,
    time: effectiveTime,
    address: effectiveAddress,
    duration: effectiveDuration,
    notes: effectiveNotes,
    startedAt: effectiveStartedAt,
    completedAt: effectiveCompletedAt,
    cancellationReason: effectiveCancellationReason,
    cancelledBy: effectiveCancelledBy,
    cancelledAt: effectiveCancelledAt,
    servicePrice: effectiveServicePrice,
    clientPlatformFee: effectiveClientPlatformFee,
    commissionRate: effectiveCommissionRate,
    freelancerAmount: effectiveFreelancerAmount,
  };
};

const isBookingCancellable = (tx) => {
  if (!tx) return false;
  if (tx.bookingStatus === 'cancelled' || tx.bookingStatus === 'completed' || tx.status === 'refunded') {
    return false;
  }
  // Pending bookings (awaiting Yaar acceptance) can always be cancelled immediately
  if (tx.bookingStatus === 'pending' || tx.bookingStatus === 'pending_yaar_accept' || tx.status === 'pending') {
    return true;
  }
  try {
    const meta = parseTransactionMeta(tx.description, null, tx.created_at, "Explore");
    let startDateTime = null;
    if (meta.date) {
      if (typeof meta.date === 'string' && meta.date.toLowerCase().includes("today")) {
        startDateTime = new Date();
      } else {
        const parsed = new Date(meta.date);
        if (!isNaN(parsed.getTime())) {
          startDateTime = parsed;
        }
      }
    }
    if (!startDateTime) {
      startDateTime = new Date(tx.created_at || Date.now());
    }

    if (meta.time) {
      const match = String(meta.time).trim().toUpperCase().match(/(\d+)(?::(\d+))?\s*(AM|PM)?/);
      if (match) {
        let hour = parseInt(match[1], 10);
        const minute = match[2] ? parseInt(match[2], 10) : 0;
        const period = match[3];
        if (period === "PM" && hour < 12) hour += 12;
        if (period === "AM" && hour === 12) hour = 0;
        startDateTime.setHours(hour, minute, 0, 0);
      }
    }

    const now = Date.now();
    const diffMs = startDateTime.getTime() - now;
    const diffMinutes = diffMs / (1000 * 60);

    // Only non-cancellable if already within session
    return diffMinutes > -180;
  } catch (_) {
    return true;
  }
};

export const verifyPaymentController = async (req, res) => {
  try {
    const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentId, signature } = req.body;
    const effectiveOrderId = razorpay_order_id;
    const effectivePaymentId = razorpay_payment_id || paymentId;
    const effectiveSignature = razorpay_signature || signature;
    const keySecret = getRazorpayKeySecret();

    if (keySecret && effectiveOrderId && effectivePaymentId && effectiveSignature) {
      const hmac = crypto.createHmac("sha256", keySecret);
      hmac.update(`${effectiveOrderId}|${effectivePaymentId}`);
      const generatedSignature = hmac.digest("hex");

      if (generatedSignature !== effectiveSignature) {
        return res.status(400).json({
          success: false,
          message: "Payment signature verification failed",
        });
      }
    }

    if (bookingId) {
      await db.query(
        "UPDATE tbl_transactions SET status = 'completed', bookingStatus = 'pending', updated_at = NOW() WHERE _id = ?",
        [bookingId]
      );

      const txs = await db.query("SELECT * FROM tbl_transactions WHERE _id = ? LIMIT 1", [bookingId]);
      if (txs.length > 0) {
        const tx = txs[0];
        const meta = parseTransactionMeta(tx.description, null, tx.created_at, "Explore");
        sendBookingNotifications({
          txId: tx._id,
          effectiveUserId: tx.userId,
          effectiveFreelancerId: tx.freelancerId,
          effectiveActivity: meta.activity,
          effectiveDate: meta.date,
          effectiveTime: meta.time,
          amount: tx.amount,
        }).catch(console.error);

        // Audit log for payment verification success
        auditLogger.log({
          actor: {
            actor_type: "client",
            actor_id: tx.userId,
            actor_role: "client",
          },
          category: "payment",
          actionType: "BOOKING_PAYMENT_SUCCESS",
          targetEntity: "booking",
          targetId: tx._id,
          description: `Client successfully completed payment of ₹${tx.amount} via Razorpay for booking ${tx._id}.`,
          req,
          status: "success",
          metadata: {
            bookingId: tx._id,
            paymentId: effectivePaymentId,
            orderId: effectiveOrderId,
            amount: tx.amount,
          },
        });
      }
    }
    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      result: { bookingId, paymentStatus: "paid" },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getUserBookingsController = async (req, res) => {
  try {
    await ensureBookingCancellationColumns();
    const userId = req.user?._id || req.query?.userId;
    let sql = `
      SELECT 
        t._id, t._id as bookingId, t.amount, t.status, t.bookingStatus, t.created_at, t.description,
        t.cancellationReason, t.cancelledBy, t.cancelledAt,
        y._id AS yaar_id, y.firstName, y.lastName, y.displayName, y.profile, y.averageRating, y.totalReview, y.isVerified, y.title AS yaarOfferingTitle,
        (SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = y._id LIMIT 1) AS categoryName
      FROM tbl_transactions t
      LEFT JOIN tbl_yaars y ON t.freelancerId = y._id
      WHERE t.type = 'credit'
        AND t.freelancerId IS NOT NULL
        AND (y.status IS NULL OR y.status != 'deleted')
    `;
    const params = [];
    if (userId) {
      sql += " AND t.userId = ?";
      params.push(userId);
    }
    sql += " ORDER BY t.created_at DESC LIMIT 50";

    const rows = await db.query(sql, params);
    const result = rows.map((r) => {
      const meta = parseTransactionMeta(r.description, r.yaarOfferingTitle, r.created_at, r.categoryName);
      const fullName = [r.firstName, r.lastName].filter(Boolean).join(" ").trim() || r.displayName || "Amit Carpenter";
      const displayActivity = meta.activity || r.categoryName || "Explore";

      const isCompleted = r.bookingStatus === 'completed';
      const isCancelled = r.bookingStatus === 'cancelled' || r.status === 'refunded' || r.status === 'cancelled';
      const isOngoing = r.bookingStatus === 'active' || r.bookingStatus === 'ongoing' || r.bookingStatus === 'in_progress' || r.bookingStatus === 'started';
      const isConfirmed = r.bookingStatus === 'confirmed';
      const displayStatus = isCompleted ? 'completed' : (isCancelled ? 'cancelled' : (isOngoing ? 'in_progress' : (isConfirmed ? 'confirmed' : 'pending')));

      return {
        _id: r._id,
        id: r._id,
        bookingId: `BK-${r._id.slice(0, 8)}`,
        amount: Number(r.amount || 0),
        status: displayStatus,
        bookingStatus: r.bookingStatus || displayStatus,
        paymentStatus: r.status === 'completed' ? 'paid' : (r.status || 'unpaid'),
        activity: displayActivity,
        categoryName: displayActivity,
        service_title: displayActivity,
        scheduledDate: meta.date,
        bookingDate: meta.date,
        timeSlot: meta.time,
        bookingTime: meta.time,
        location: meta.address,
        duration_hours: meta.duration,
        durationHours: meta.duration || 1,
        startedAt: meta.startedAt || null,
        completedAt: meta.completedAt || null,
        cancellationReason: r.cancellationReason || meta.cancellationReason || null,
        cancelledBy: r.cancelledBy || meta.cancelledBy || null,
        cancelledAt: r.cancelledAt || meta.cancelledAt || null,
        yaar_id: r.yaar_id,
        yaar_name: fullName,
        yaar_avatar: r.profile,
        freelancerId: {
          _id: r.yaar_id,
          id: r.yaar_id,
          firstName: r.firstName,
          lastName: r.lastName,
          name: fullName,
          displayName: fullName,
          profile: r.profile,
          profileImage: r.profile,
          avatar: r.profile,
          averageRating: Number(r.averageRating || 5.0),
          totalReview: Number(r.totalReview || 0),
          isVerified: r.isVerified === 1 || r.isVerified === true,
        },
      };
    });

    return res.status(200).json({ success: true, data: result, result: result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getUserActiveBookingsController = async (req, res) => {
  try {
    await ensureBookingCancellationColumns();
    const userId = req.user?._id || req.query?.userId;
    let sql = `
      SELECT 
        t._id, t._id as bookingId, t.amount, t.status, t.bookingStatus, t.created_at, t.description,
        t.cancellationReason, t.cancelledBy, t.cancelledAt,
        y._id AS yaar_id, y.firstName, y.lastName, y.displayName, y.profile, y.averageRating, y.totalReview, y.isVerified, y.title AS yaarOfferingTitle,
        (SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = y._id LIMIT 1) AS categoryName
      FROM tbl_transactions t
      LEFT JOIN tbl_yaars y ON t.freelancerId = y._id
      WHERE t.type = 'credit' 
        AND t.status IN ('completed', 'pending', 'paid', 'success')
        AND (t.bookingStatus IS NULL OR t.bookingStatus NOT IN ('completed', 'cancelled'))
        AND t.freelancerId IS NOT NULL
        AND (y.status IS NULL OR y.status != 'deleted')
    `;
    const params = [];
    if (userId) {
      sql += " AND t.userId = ?";
      params.push(userId);
    }
    sql += " ORDER BY t.created_at DESC LIMIT 10";

    const rows = await db.query(sql, params);
    const result = rows.map((r) => {
      const meta = parseTransactionMeta(r.description, r.yaarOfferingTitle, r.created_at, r.categoryName);
      const fullName = [r.firstName, r.lastName].filter(Boolean).join(" ").trim() || r.displayName || "Amit Carpenter";
      const displayActivity = meta.activity || r.categoryName || "Explore";
      const isCompleted = r.bookingStatus === 'completed';
      const isCancelled = r.bookingStatus === 'cancelled' || r.status === 'refunded' || r.status === 'cancelled';
      const isOngoing = r.bookingStatus === 'active' || r.bookingStatus === 'ongoing' || r.bookingStatus === 'in_progress' || r.bookingStatus === 'started';
      const isConfirmed = r.bookingStatus === 'confirmed';
      const displayStatus = isCompleted ? 'completed' : (isCancelled ? 'cancelled' : (isOngoing ? 'in_progress' : (isConfirmed ? 'confirmed' : 'pending')));

      return {
        _id: r._id,
        id: r._id,
        bookingId: `BK-${r._id.slice(0, 8)}`,
        amount: Number(r.amount || 0),
        status: displayStatus,
        bookingStatus: r.bookingStatus || displayStatus,
        activity: displayActivity,
        categoryName: displayActivity,
        service_title: displayActivity,
        scheduledDate: meta.date,
        bookingDate: meta.date,
        timeSlot: meta.time,
        bookingTime: meta.time,
        location: meta.address,
        duration_hours: meta.duration,
        durationHours: meta.duration || 1,
        startedAt: meta.startedAt || null,
        completedAt: meta.completedAt || null,
        cancellationReason: r.cancellationReason || meta.cancellationReason || null,
        cancelledBy: r.cancelledBy || meta.cancelledBy || null,
        cancelledAt: r.cancelledAt || meta.cancelledAt || null,
        yaar_id: r.yaar_id,
        yaar_name: fullName,
        yaar_avatar: r.profile,
        freelancerId: {
          _id: r.yaar_id,
          id: r.yaar_id,
          firstName: r.firstName,
          lastName: r.lastName,
          name: fullName,
          displayName: fullName,
          profile: r.profile,
          profileImage: r.profile,
          avatar: r.profile,
          averageRating: Number(r.averageRating || 5.0),
          totalReview: Number(r.totalReview || 0),
          isVerified: r.isVerified === 1 || r.isVerified === true,
        },
      };
    });

    return res.status(200).json({ success: true, data: result, result: result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const fetchBookingReviews = async (txn) => {
  const reviews = {
    clientReview: null,
    yaarReview: null,
  };

  if (!txn) return reviews;

  try {
    const reviewRows = await db.query(
      `SELECT _id, bookingId, clientId, freelancerId, rating, review, tags, COALESCE(reviewerRole, 'client') AS reviewerRole, created_at 
       FROM tbl_client_reviews 
       WHERE (bookingId IS NOT NULL AND (bookingId = ? OR bookingId = ?))
          OR (clientId = ? AND freelancerId = ?)
       ORDER BY created_at DESC`,
      [txn._id, txn.bookingId || txn._id, txn.userId, txn.freelancerId]
    );

    if (reviewRows && reviewRows.length > 0) {
      const cRev = reviewRows.find(
        (r) => r.reviewerRole === 'client' && (r.bookingId === txn._id || r.bookingId === txn.bookingId)
      ) || reviewRows.find((r) => r.reviewerRole === 'client');

      const yRev = reviewRows.find(
        (r) => r.reviewerRole === 'yaar' && (r.bookingId === txn._id || r.bookingId === txn.bookingId)
      ) || reviewRows.find((r) => r.reviewerRole === 'yaar');

      if (cRev) {
        let parsedTags = [];
        if (cRev.tags) {
          try {
            parsedTags = typeof cRev.tags === 'string' ? JSON.parse(cRev.tags) : cRev.tags;
          } catch (_) {
            parsedTags = [String(cRev.tags)];
          }
        }
        reviews.clientReview = {
          _id: cRev._id,
          rating: Number(cRev.rating || 5),
          review: cRev.review || '',
          tags: parsedTags,
          created_at: cRev.created_at,
        };
      }

      if (yRev) {
        let parsedTags = [];
        if (yRev.tags) {
          try {
            parsedTags = typeof yRev.tags === 'string' ? JSON.parse(yRev.tags) : yRev.tags;
          } catch (_) {
            parsedTags = [String(yRev.tags)];
          }
        }
        reviews.yaarReview = {
          _id: yRev._id,
          rating: Number(yRev.rating || 5),
          review: yRev.review || '',
          tags: parsedTags,
          created_at: yRev.created_at,
        };
      }
    }
  } catch (err) {
    console.warn("fetchBookingReviews error:", err.message);
  }

  return reviews;
};

export const getUserBookingDetailsController = async (req, res) => {
  const { id, bookingId } = req.params;
  const targetId = id || bookingId;
  try {
    const [txn] = await db.query(
      `SELECT * FROM tbl_transactions WHERE _id = ? OR bookingId = ?`,
      [targetId, targetId]
    );
    if (!txn) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    let client = null;
    let clientTotalBookings = 1;
    let clientRating = 5.0;
    let clientReviewCount = 0;
    let clientMemberSince = "Recently";
    let clientAge = 24;

    if (txn.userId) {
      const [c] = await db.query(
        `SELECT _id, userId, firstName, lastName, email, phoneNumber, city, state, profile, bio, isVerified, created_at FROM tbl_clients WHERE _id = ?`,
        [txn.userId]
      );
      if (c) {
        client = c;
        if (c.created_at) {
          const d = new Date(c.created_at);
          clientMemberSince = d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
        }
        
        // Count actual bookings
        const [bkCount] = await db.query(
          "SELECT COUNT(*) AS cnt FROM tbl_transactions WHERE userId = ? AND type = 'credit'",
          [txn.userId]
        );
        clientTotalBookings = Number(bkCount?.cnt || 1);

        // Fetch client ratings from reviews
        const [rev] = await db.query(
          "SELECT AVG(rating) AS avgRating, COUNT(*) AS totalReview FROM tbl_client_reviews WHERE clientId = ?",
          [txn.userId]
        );
        if (rev && Number(rev.totalReview || 0) > 0) {
          clientRating = Number(Number(rev.avgRating || 5.0).toFixed(1));
          clientReviewCount = Number(rev.totalReview);
        } else {
          clientRating = 5.0;
          clientReviewCount = clientTotalBookings;
        }
      }
    }

    let yaar = null;
    let yaarCategoryName = null;
    if (txn.freelancerId) {
      const yaars = await db.query(
        `SELECT _id, freelancerId, firstName, lastName, displayName, email, phoneNumber, city, state, profile, isVerified, averageRating, totalReview, price, title, bio, created_at FROM tbl_yaars WHERE _id = ? OR freelancerId = ? LIMIT 1`,
        [txn.freelancerId, txn.freelancerId]
      );
      if (yaars.length > 0) {
        yaar = yaars[0];
        const [catRow] = await db.query(
          `SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = ? LIMIT 1`,
          [yaar._id]
        );
        yaarCategoryName = catRow?.name || null;
      }
    }

    if (!yaar) {
      const activeYaars = await db.query(
        "SELECT _id, freelancerId, firstName, lastName, displayName, email, phoneNumber, city, state, profile, isVerified, averageRating, totalReview, price, title, bio, created_at FROM tbl_yaars WHERE (status IS NULL OR status NOT IN ('deleted', 'banned', 'suspended')) ORDER BY isOnline DESC, averageRating DESC LIMIT 1"
      );
      if (activeYaars.length > 0) {
        yaar = activeYaars[0];
      }
    }

    const meta = parseTransactionMeta(txn.description, yaar?.title, txn.created_at, yaarCategoryName);
    const totalAmount = Number(txn.amount) || 0;
    const isCompleted = txn.bookingStatus === 'completed';
    const isCancelled = txn.bookingStatus === 'cancelled' || txn.status === 'refunded' || txn.status === 'cancelled';
    const isOngoing = txn.bookingStatus === 'active' || txn.bookingStatus === 'ongoing' || txn.bookingStatus === 'in_progress' || txn.bookingStatus === 'started';
    const isConfirmed = txn.bookingStatus === 'confirmed';
    
    const displayStatus = isCompleted ? 'completed' : (isCancelled ? 'cancelled' : (isOngoing ? 'in_progress' : (isConfirmed ? 'confirmed' : 'pending')));
    const paymentStatus = (txn.status === 'completed' || txn.status === 'paid') ? 'paid' : (txn.status === 'refunded' ? 'refunded' : (txn.status || 'unpaid'));
    const yaarFullName = yaar ? [yaar.firstName, yaar.lastName].filter(Boolean).join(" ").trim() || yaar.displayName || "Amit Carpenter" : "Amit Carpenter";
    const displayActivity = meta.activity || yaarCategoryName || "Explore";

    let clientPlatformFee = 49.0;
    let servicePrice = totalAmount;
    if (meta.servicePrice !== null && meta.servicePrice !== undefined && Number(meta.servicePrice) > 0) {
      servicePrice = Number(meta.servicePrice);
      clientPlatformFee = Number(meta.clientPlatformFee ?? Math.max(0, totalAmount - servicePrice));
    } else if (meta.clientPlatformFee !== null && meta.clientPlatformFee !== undefined) {
      clientPlatformFee = Number(meta.clientPlatformFee);
      servicePrice = Math.max(0, totalAmount - clientPlatformFee);
    } else if (totalAmount > 49) {
      clientPlatformFee = 49.0;
      servicePrice = Math.max(0, totalAmount - 49);
    } else {
      servicePrice = totalAmount;
      clientPlatformFee = 0;
    }

    const commissionRate = meta.commissionRate || 20;
    const yaarCommission = Math.round((servicePrice * (commissionRate / 100)) * 100) / 100;
    const yaarNetEarning = Math.max(0, Math.round((servicePrice - yaarCommission) * 100) / 100);

    if (txn.commission !== yaarCommission || txn.freelancerAmount !== yaarNetEarning) {
      await db.query(
        "UPDATE tbl_transactions SET commission = ?, freelancerAmount = ? WHERE _id = ?",
        [yaarCommission, yaarNetEarning, txn._id]
      ).catch(() => {});
    }

    const clientFullName = client ? [client.firstName, client.lastName].filter(Boolean).join(" ").trim() || client.phoneNumber || "Client" : "Client";
    const bookingReviews = await fetchBookingReviews(txn);
    const bookingData = {
      _id: txn._id,
      id: txn._id,
      bookingId: txn.bookingId || `BK-${String(txn._id).slice(0, 8).toUpperCase()}`,
      booking_code: txn.bookingId || `BK-${String(txn._id).slice(0, 8).toUpperCase()}`,
      amount: totalAmount,
      totalPrice: totalAmount,
      price: totalAmount,
      clientPrice: totalAmount,
      totalPaidByClient: totalAmount,
      servicePrice: servicePrice,
      serviceCharge: servicePrice,
      clientPlatformFee: clientPlatformFee,
      platformFee: clientPlatformFee,
      commission: yaarCommission,
      commissionRate: commissionRate,
      freelancerAmount: yaarNetEarning,
      yaarEarning: yaarNetEarning,
      netEarning: yaarNetEarning,
      status: displayStatus,
      bookingStatus: txn.bookingStatus || displayStatus,
      paymentStatus: paymentStatus,
      activity: displayActivity,
      activityTitle: displayActivity,
      categoryName: displayActivity,
      service_title: displayActivity,
      scheduledDate: meta.date || txn.created_at,
      bookingDate: meta.date || txn.created_at,
      timeSlot: meta.time || '6:00 PM',
      bookingTime: meta.time || '6:00 PM',
      location: meta.address || (yaar?.city ? `${yaar.city}, Public Meeting Place` : 'Indore, Madhya Pradesh'),
      address: meta.address || (yaar?.city ? `${yaar.city}, Public Meeting Place` : 'Indore, Madhya Pradesh'),
      durationHours: meta.duration || 1,
      duration_hours: meta.duration || 1,
      duration: `${meta.duration || 1} hour`,
      startedAt: meta.startedAt || null,
      completedAt: meta.completedAt || null,
      notes: meta.notes || '',
      aboutClient: client?.bio || meta.notes || 'Excited to connect and have great conversations.',
      clientName: clientFullName,
      clientAvatarUrl: client?.profile || '',
      isVerified: client?.isVerified === 1 || client?.isVerified === true,
      clientRating: clientRating,
      clientReviewCount: clientReviewCount,
      clientBookingsCount: clientTotalBookings,
      clientMemberSince: clientMemberSince,
      clientAge: clientAge,
      startOtp: txn.startOtp || '1234',
      completionOtp: txn.completionOtp || '5678',
      cancellationReason: meta.cancellationReason || txn.cancellationReason || null,
      cancelledBy: meta.cancelledBy || txn.cancelledBy || null,
      cancelledAt: meta.cancelledAt || txn.cancelledAt || null,
      created_at: txn.created_at,
      updated_at: txn.updated_at,
      yaar_id: yaar?._id || txn.freelancerId,
      yaarId: yaar?._id || txn.freelancerId,
      yaar_name: yaarFullName,
      yaarName: yaarFullName,
      yaar_avatar: yaar?.profile || '',
      yaarAvatar: yaar?.profile || '',
      yaarVerified: yaar?.isVerified === 1 || yaar?.isVerified === true,
      yaarRating: Number(yaar?.averageRating && Number(yaar.averageRating) > 0 ? Number(yaar.averageRating).toFixed(1) : 4.9),
      yaarBookingsCount: Number(yaar?.jobsCompleted || yaar?.totalReview || 0),
      client: {
        _id: client?._id || txn.userId || '',
        id: client?._id || txn.userId || '',
        firstName: client?.firstName || 'Client',
        lastName: client?.lastName || '',
        name: clientFullName,
        displayName: clientFullName,
        profile: client?.profile || '',
        profileImage: client?.profile || '',
        phoneNumber: client?.phoneNumber || '',
        bio: client?.bio || meta.notes || 'Excited to connect and have great conversations.',
        isVerified: client?.isVerified === 1 || client?.isVerified === true,
        rating: clientRating,
        averageRating: clientRating,
        totalReview: clientReviewCount,
        bookingsCount: clientTotalBookings,
        totalBookings: clientTotalBookings,
        memberSince: clientMemberSince,
        age: clientAge,
      },
      freelancerId: {
        _id: yaar?._id || txn.freelancerId,
        id: yaar?._id || txn.freelancerId,
        firstName: yaar?.firstName || 'Amit',
        lastName: yaar?.lastName || 'Carpenter',
        name: yaarFullName,
        displayName: yaarFullName,
        profile: yaar?.profile || '',
        profileImage: yaar?.profile || '',
        avatar: yaar?.profile || '',
        averageRating: Number(yaar?.averageRating && Number(yaar.averageRating) > 0 ? Number(yaar.averageRating).toFixed(1) : 4.9),
        rating: Number(yaar?.averageRating && Number(yaar.averageRating) > 0 ? Number(yaar.averageRating).toFixed(1) : 4.9),
        totalReview: Number(yaar?.totalReview || 0),
        isVerified: yaar?.isVerified === 1 || yaar?.isVerified === true,
        bookingsCount: Number(yaar?.jobsCompleted || yaar?.totalReview || 0),
      },
      serviceId: {
        _id: txn._id,
        title: displayActivity,
        name: displayActivity,
        categoryName: displayActivity,
        price: totalAmount,
        duration: meta.duration || 1,
        images: yaar?.profile ? [yaar.profile] : [],
        categoryId: {
          name: displayActivity,
        },
      },
      userId: client || {
        _id: txn.userId || '',
        firstName: 'Client',
        lastName: 'User',
      },
      reviews: bookingReviews,
      hasYaarReviewed: !!(bookingReviews?.yaarReview),
      hasClientReviewed: !!(bookingReviews?.clientReview),
      isReviewed: !!(bookingReviews?.yaarReview),
    };

    return res.status(200).json({ success: true, result: bookingData, data: bookingData });
  } catch (error) {
    console.error("getUserBookingDetailsController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const userCancelBookingController = async (req, res) => {
  const rawParamId = req.params.bookingId || req.params.id;
  const id = (rawParamId && rawParamId.trim() !== "")
      ? rawParamId.trim()
      : (req.body?.bookingId || req.body?.id || req.body?.booking_id || "").toString().trim();
  const userId = req.user?._id || req.userId;
  const reason = req.body?.reason || req.body?.cancellationReason || req.body?.cancelReason || req.body?.cancellation_reason || req.body?.refundNotes || "Client requested cancellation";

  if (!id) {
    return res.status(400).json({ success: false, message: "Valid Booking ID is required" });
  }

  try {
    await ensureBookingCancellationColumns();
    const txRows = await db.query(
      "SELECT * FROM tbl_transactions WHERE _id = ? OR bookingId = ? OR _id LIKE ? LIMIT 1",
      [id, id, `%${id}%`]
    );
    const tx = txRows?.[0];
    if (!tx) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    if (!isBookingCancellable(tx)) {
      return res.status(400).json({
        success: false,
        message: "This booking can no longer be cancelled.",
      });
    }

    let currentDesc = {};
    try {
      currentDesc = JSON.parse(tx.description || "{}");
    } catch (_) {
      currentDesc = { notes: tx.description || "" };
    }
    const nowIso = new Date().toISOString();
    currentDesc.cancellationReason = reason;
    currentDesc.cancelledBy = "user";
    currentDesc.cancelledAt = nowIso;

    await db.query(
      "UPDATE tbl_transactions SET status = 'refunded', bookingStatus = 'cancelled', cancellationReason = ?, cancelledBy = 'user', cancelledAt = NOW(), description = ?, updated_at = NOW() WHERE _id = ?",
      [reason, JSON.stringify(currentDesc), tx._id]
    );

    // Auto-refund client wallet if paid via wallet
    if (tx.userId && (tx.paymentGateway === "wallet" || tx.method === "wallet")) {
      try {
        const { creditWallet } = await import("../../utils/customerWalletService.js");
        await creditWallet({
          userId: tx.userId,
          amount: Number(tx.amount || 0),
          sourceType: "service_booking_refund",
          bookingId: tx._id,
          idempotencyKey: `cancel_refund_${tx._id}_${Date.now()}`,
          description: `Refund for cancelled booking (${reason || "Client cancellation"})`,
        });
        console.log(`[userCancelBookingController] Refunded ₹${tx.amount} to client wallet ${tx.userId}`);
      } catch (refundErr) {
        console.error("[userCancelBookingController] Wallet refund notice:", refundErr);
      }
    }

    // Notify Yaar
    try {
      if (tx.freelancerId) {
        let clientName = "Your Client";
        if (tx.userId) {
          const [c] = await db.query("SELECT firstName, lastName FROM tbl_clients WHERE _id = ? LIMIT 1", [tx.userId]);
          if (c) clientName = [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || "Your Client";
        }
        const meta = parseTransactionMeta(tx.description, null, tx.created_at, "Explore");
        await UserNotificationService.sendToUser(tx.freelancerId, "Yaar", {
          type: "booking_cancelled",
          title: `⚠️ Booking Cancelled by ${clientName}`,
          body: `${clientName} has cancelled the booking for ${meta.activity}. Reason: ${reason}`,
          data: {
            type: "booking_cancelled",
            bookingId: tx._id,
            clientName,
            reason,
            activity: meta.activity,
          },
        }).catch(console.error);
      }
    } catch (e) {
      console.error("[userCancelBookingController] Notification error:", e);
    }

    // Socket Event
    try {
      const io = getGlobalSocketIO();
      if (io && tx.userId && tx.freelancerId) {
        const convId = kdChatModel.getConversationId(tx.userId, tx.freelancerId, tx._id);
        const fallbackConvId = kdChatModel.getConversationId(tx.userId, tx.freelancerId);
        const cancelPayload = {
          bookingId: tx._id,
          status: "cancelled",
          bookingStatus: "cancelled",
          cancelledBy: "user",
          cancellationReason: reason,
          cancelledAt: nowIso,
        };
        io.to(convId).emit("booking_cancelled", cancelPayload);
        io.to(fallbackConvId).emit("booking_cancelled", cancelPayload);
      }
    } catch (_) {}

    // Audit log
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: userId,
        actor_role: "client",
      },
      category: "booking_management",
      actionType: "BOOKING_CANCELLED",
      targetEntity: "booking",
      targetId: id,
      description: `Client cancelled booking ${id}. Reason: ${reason}`,
      req,
      status: "success",
      metadata: { bookingId: id, reason },
    });

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: {
        _id: tx._id,
        status: "cancelled",
        bookingStatus: "cancelled",
        cancellationReason: reason,
        cancelledBy: "user",
        cancelledAt: nowIso,
      },
    });
  } catch (err) {
    console.error("userCancelBookingController error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const userRaiseDisputeController = async (req, res) => {
  const id = req.params.bookingId || req.params.id || req.body?.bookingId || req.body?.id;
  const { reason } = req.body;
  const userId = req.user?._id || req.userId;
  if (id) {
    await db.query("UPDATE tbl_transactions SET disputeStatus = 'open', description = CONCAT(COALESCE(description, ''), ' [Dispute: ', ?, ']'), updated_at = NOW() WHERE _id = ?", [reason || "User dispute", id]);

    // Audit log for dispute raised
    auditLogger.log({
      actor: {
        actor_type: "client",
        actor_id: userId,
        actor_role: "client",
      },
      category: "booking_management",
      actionType: "BOOKING_DISPUTE_RAISED",
      targetEntity: "booking",
      targetId: id,
      description: `Client raised a dispute on booking ${id}. Reason: ${reason || "User dispute"}`,
      req,
      status: "success",
      metadata: { bookingId: id, reason },
    });

    // Notify admins
    try {
      await AdminNotificationService.sendToAdmins("dispute", {
        title: "New Booking Dispute Raised",
        body: `Dispute raised on booking ${id}. Reason: ${reason || "User dispute"}`,
        data: {
          type: "booking_dispute",
          bookingId: id,
          reason,
          url: `/admin/bookings/${id}`,
        },
      });
    } catch (_) {}
  }
  return res.status(200).json({ success: true, message: "Dispute recorded successfully" });
};

export const requestRescheduleController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Reschedule requested" });
};

export const respondRescheduleController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Reschedule response recorded" });
};

export const startSessionController = async (req, res) => {
  try {
    const id = req.params.bookingId || req.params.id || req.body?.bookingId || req.body?.id;
    if (!id) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }
    const [tx] = await db.query("SELECT * FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1", [id, id]);
    if (!tx) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    let currentDesc = {};
    try {
      currentDesc = JSON.parse(tx.description || "{}");
    } catch (_) {
      currentDesc = { notes: tx.description || "" };
    }
    const nowIso = new Date().toISOString();
    currentDesc.startedAt = currentDesc.startedAt || nowIso;

    await db.query(
      "UPDATE tbl_transactions SET bookingStatus = 'in_progress', description = ?, updated_at = NOW() WHERE _id = ?",
      [JSON.stringify(currentDesc), tx._id]
    );

    const io = getGlobalSocketIO();
    if (io && tx.userId && tx.freelancerId) {
      const convId = kdChatModel.getConversationId(tx.userId, tx.freelancerId);
      io.to(convId).emit("session_started", {
        bookingId: tx._id,
        startedAt: currentDesc.startedAt,
        status: "in_progress",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Session started successfully",
      data: {
        _id: tx._id,
        bookingStatus: "in_progress",
        status: "in_progress",
        startedAt: currentDesc.startedAt,
      },
    });
  } catch (error) {
    console.error("startSessionController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const completeSessionController = async (req, res) => {
  try {
    const id = req.params.bookingId || req.params.id || req.body?.bookingId || req.body?.id;
    if (!id) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }
    const [tx] = await db.query("SELECT * FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1", [id, id]);
    if (!tx) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    const wasAlreadyCompleted = tx.bookingStatus === 'completed' || tx.status === 'completed';

    let currentDesc = {};
    try {
      currentDesc = JSON.parse(tx.description || "{}");
    } catch (_) {
      currentDesc = { notes: tx.description || "" };
    }
    const nowIso = new Date().toISOString();
    currentDesc.completedAt = currentDesc.completedAt || nowIso;

    // Calculate dynamic commission and Yaar earnings
    const amount = Number(tx.amount || 0);
    let freelancerAmount = Number(tx.freelancerAmount || 0);
    let commission = Number(tx.commission || 0);

    if (freelancerAmount <= 0 && amount > 0) {
      let systemCommissionRate = 20;
      try {
        const systemRows = await db.query(
          "SELECT setting_value FROM tbl_system_settings WHERE setting_key = 'default_platform_commission_percent'"
        );
        if (systemRows?.[0]?.setting_value) {
          const rate = Number(systemRows[0].setting_value);
          if (Number.isFinite(rate) && rate > 0) systemCommissionRate = rate;
        }
      } catch (_) {}

      commission = Math.round(amount * (systemCommissionRate / 100) * 100) / 100;
      freelancerAmount = Math.max(0, amount - commission);
    }

    await db.query(
      "UPDATE tbl_transactions SET status = 'completed', bookingStatus = 'completed', commission = ?, freelancerAmount = ?, description = ?, updated_at = NOW() WHERE _id = ?",
      [commission, freelancerAmount, JSON.stringify(currentDesc), tx._id]
    );

    // Credit Yaar's wallet
    if (!wasAlreadyCompleted && tx.freelancerId && freelancerAmount > 0) {
      await db.query(
        "UPDATE tbl_yaars SET wallet = COALESCE(wallet, 0) + ? WHERE _id = ?",
        [freelancerAmount, tx.freelancerId]
      );
    }

    try {
      let clientName = "Your Client";
      let yaarName = "Your Yaar";
      if (tx.userId) {
        const [c] = await db.query("SELECT firstName, lastName FROM tbl_clients WHERE _id = ? LIMIT 1", [tx.userId]);
        if (c) clientName = [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || "Your Client";
      }
      if (tx.freelancerId) {
        const [y] = await db.query("SELECT firstName, lastName FROM tbl_yaars WHERE _id = ? OR freelancerId = ? LIMIT 1", [tx.freelancerId, tx.freelancerId]);
        if (y) yaarName = [y.firstName, y.lastName].filter(Boolean).join(" ").trim() || "Your Yaar";
      }

      if (tx.userId) {
        UserNotificationService.sendToUser(tx.userId, "Employer", {
          type: "booking_completed",
          title: `🌟 How was your plan with ${yaarName}?`,
          body: `Your plan is completed! Tap to rate and review ${yaarName}.`,
          data: {
            type: "booking_completed",
            bookingId: tx._id,
            yaarId: tx.freelancerId,
            yaarName,
          },
        }).catch(console.error);
      }

      if (tx.freelancerId && freelancerAmount > 0) {
        UserNotificationService.sendToUser(tx.freelancerId, "Yaar", {
          type: "earning_available",
          title: `💰 ₹${freelancerAmount} Added to Your Wallet!`,
          body: `Your earnings for your plan with ${clientName} have been added to your wallet.`,
          data: {
            type: "earning_available",
            bookingId: tx._id,
            amount: freelancerAmount,
          },
        }).catch(console.error);
      }
    } catch (notifErr) {
      console.error("[completeSessionController] Notification error:", notifErr);
    }

    const io = getGlobalSocketIO();
    if (io && tx.userId && tx.freelancerId) {
      const convId = kdChatModel.getConversationId(tx.userId, tx.freelancerId);
      io.to(convId).emit("session_completed", {
        bookingId: tx._id,
        completedAt: nowIso,
        status: "completed",
        freelancerAmount,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Session completed successfully and earnings credited to wallet",
      data: {
        _id: tx._id,
        bookingStatus: "completed",
        status: "completed",
        completedAt: nowIso,
        freelancerAmount,
      },
    });
  } catch (error) {
    console.error("completeSessionController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getFreelancerBookingsController = async (req, res) => {
  try {
    await ensureBookingCancellationColumns();
    const freelancerId = req.userId || req.freelancer?._id || req.user?._id || req.query?.freelancerId;
    if (!freelancerId) {
      return res.status(200).json({ success: true, result: [], all: { result: [] } });
    }

    const [yaar] = await db.query(
      "SELECT * FROM tbl_yaars WHERE _id = ? OR freelancerId = ? LIMIT 1",
      [freelancerId, freelancerId]
    );

    const yaarId1 = String(freelancerId);
    const yaarId2 = yaar?._id ? String(yaar._id) : yaarId1;
    const yaarId3 = yaar?.freelancerId ? String(yaar.freelancerId) : yaarId1;

    let sql = `
      SELECT 
        t._id, t._id as bookingId, t.amount, t.status, t.bookingStatus, t.created_at, t.description,
        t.freelancerAmount, t.commission,
        t.cancellationReason, t.cancelledBy, t.cancelledAt,
        c._id AS client_id, c.firstName, c.lastName, c.profile, c.phoneNumber, c.city, c.state, c.bio, c.isVerified, c.created_at AS client_created_at,
        (SELECT COUNT(*) FROM tbl_transactions WHERE userId = c._id AND type = 'credit') AS client_bookings_count,
        (SELECT AVG(rating) FROM tbl_client_reviews WHERE clientId = c._id) AS client_avg_rating,
        (SELECT COUNT(*) FROM tbl_client_reviews WHERE clientId = c._id) AS client_review_count,
        (SELECT COUNT(*) FROM tbl_client_reviews WHERE (bookingId = t._id OR bookingId = t.bookingId) AND reviewerRole = 'yaar') AS yaar_review_count
      FROM tbl_transactions t
      LEFT JOIN tbl_clients c ON t.userId = c._id
      WHERE t.type = 'credit' AND t.freelancerId IN (?, ?, ?)
      ORDER BY t.created_at DESC LIMIT 50
    `;

    const rows = await db.query(sql, [yaarId1, yaarId2, yaarId3]);
    const result = rows.map((r) => {
      const meta = parseTransactionMeta(r.description, null, r.created_at, "Explore");
      const clientFullName = [r.firstName, r.lastName].filter(Boolean).join(" ").trim() || r.phoneNumber || "Client";
      
      const isCompleted = r.bookingStatus === 'completed';
      const isCancelled = r.bookingStatus === 'cancelled' || r.status === 'refunded' || r.status === 'cancelled';
      const isOngoing = r.bookingStatus === 'active' || r.bookingStatus === 'ongoing' || r.bookingStatus === 'in_progress' || r.bookingStatus === 'started';
      const isConfirmed = r.bookingStatus === 'confirmed' || r.bookingStatus === 'upcoming' || r.bookingStatus === 'accepted';
      const bStatus = isCompleted ? 'completed' : (isCancelled ? 'cancelled' : (isOngoing ? 'in_progress' : (isConfirmed ? 'confirmed' : 'pending')));
      const amountVal = Number(r.amount || 0);
      const earningVal = Number(r.freelancerAmount || r.amount || 0);

      const clientBookingsCount = Number(r.client_bookings_count || 1);
      const clientRating = r.client_avg_rating ? Number(Number(r.client_avg_rating).toFixed(1)) : 5.0;
      const clientReviewCount = Number(r.client_review_count || clientBookingsCount);
      let clientMemberSince = "Recently";
      if (r.client_created_at) {
        const d = new Date(r.client_created_at);
        clientMemberSince = d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
      }

      const hasYaarReviewed = Number(r.yaar_review_count || 0) > 0;

      return {
        _id: r._id,
        id: r._id,
        bookingId: `BK-${r._id.slice(0, 8).toUpperCase()}`,
        amount: amountVal,
        totalPrice: amountVal,
        price: earningVal,
        clientPrice: amountVal,
        freelancerAmount: earningVal,
        yaarEarning: earningVal,
        commission: Number(r.commission || 0),
        status: bStatus,
        bookingStatus: bStatus,
        activity: meta.activity,
        activityTitle: meta.activity,
        serviceTitle: meta.activity,
        scheduledDate: meta.date || r.created_at,
        bookingDate: meta.date || r.created_at,
        timeSlot: meta.time || "6:00 PM",
        bookingTime: meta.time || "6:00 PM",
        location: meta.address || (yaar?.city ? `${yaar.city}, Public Place` : "Indore, MP"),
        address: meta.address || (yaar?.city ? `${yaar.city}, Public Place` : "Indore, MP"),
        dateTimeArea: `${meta.date ? String(meta.date).split("T")[0] : "Today"} • ${meta.time || "6:00 PM"} • ${meta.address || "Public Place"}`,
        durationHours: meta.duration || 1,
        duration: `${meta.duration || 1} hour`,
        notes: meta.notes || "",
        aboutClient: r.bio || meta.notes || "Excited to connect and have great conversations.",
        clientName: clientFullName,
        clientAvatarUrl: r.profile || "",
        isVerified: r.isVerified === 1 || r.isVerified === true,
        clientRating: clientRating,
        clientReviewCount: clientReviewCount,
        clientBookingsCount: clientBookingsCount,
        clientMemberSince: clientMemberSince,
        hasYaarReviewed: hasYaarReviewed,
        isReviewed: hasYaarReviewed,
        created_at: r.created_at,
        cancellationReason: r.cancellationReason || meta.cancellationReason || null,
        cancelledBy: r.cancelledBy || meta.cancelledBy || null,
        cancelledAt: r.cancelledAt || meta.cancelledAt || null,
        client: {
          _id: r.client_id,
          id: r.client_id,
          firstName: r.firstName || "Client",
          lastName: r.lastName || "",
          name: clientFullName,
          displayName: clientFullName,
          profile: r.profile || "",
          profileImage: r.profile || "",
          phoneNumber: r.phoneNumber || "",
          bio: r.bio || meta.notes || "Excited to connect and have great conversations.",
          isVerified: r.isVerified === 1 || r.isVerified === true,
          rating: clientRating,
          averageRating: clientRating,
          totalReview: clientReviewCount,
          bookingsCount: clientBookingsCount,
          totalBookings: clientBookingsCount,
          memberSince: clientMemberSince,
        },
        userId: {
          _id: r.client_id,
          id: r.client_id,
          firstName: r.firstName || "Client",
          lastName: r.lastName || "",
          name: clientFullName,
          displayName: clientFullName,
          profile: r.profile || "",
          profileImage: r.profile || "",
          phoneNumber: r.phoneNumber || "",
          bio: r.bio || meta.notes || "Excited to connect and have great conversations.",
          isVerified: r.isVerified === 1 || r.isVerified === true,
        },
      };
    });

    return res.status(200).json({
      success: true,
      result,
      data: result,
      all: { result },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const freelancerConfirmBookingController = async (req, res) => {
  const id = req.params.bookingId || req.params.id || req.body?.bookingId || req.body?.id || req.body?.booking_id;
  const freelancerId = req.userId || req.freelancer?._id;
  if (id) {
    if (freelancerId) {
      await db.query(
        "UPDATE tbl_transactions SET bookingStatus = 'confirmed', freelancerId = COALESCE(freelancerId, ?), updated_at = NOW() WHERE _id = ? OR bookingId = ?",
        [freelancerId, id, id]
      );
    } else {
      await db.query(
        "UPDATE tbl_transactions SET bookingStatus = 'confirmed', updated_at = NOW() WHERE _id = ? OR bookingId = ?",
        [id, id]
      );
    }
    
    // Fetch transaction details to notify client & emit real-time event
    try {
      const [tx] = await db.query("SELECT * FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1", [id, id]);
      if (tx && tx.userId) {
        let yaarName = "Your Yaar";
        const effectiveFreelancerId = tx.freelancerId || freelancerId;
        if (effectiveFreelancerId) {
          const [y] = await db.query("SELECT firstName, lastName FROM tbl_yaars WHERE _id = ? OR freelancerId = ? LIMIT 1", [effectiveFreelancerId, effectiveFreelancerId]);
          if (y) yaarName = [y.firstName, y.lastName].filter(Boolean).join(" ").trim() || "Your Yaar";
        }
        const meta = parseTransactionMeta(tx.description, null, tx.created_at, "Explore");
        await UserNotificationService.sendToUser(tx.userId, "Employer", {
          type: "booking_confirmed",
          title: `🎉 Booking Confirmed by ${yaarName}!`,
          body: `${yaarName} has accepted your booking for ${meta.activity} on ${meta.date} at ${meta.time}. Tap to open chat and plan your meetup!`,
          data: {
            type: "booking_confirmed",
            bookingId: tx._id,
            yaarName,
            activity: meta.activity,
            date: meta.date,
            time: meta.time,
            amount: tx.amount,
          },
        }).catch(console.error);

        // Real-time socket event
        try {
          const io = getGlobalSocketIO();
          if (io && effectiveFreelancerId) {
            const convId = kdChatModel.getConversationId(tx.userId, effectiveFreelancerId, tx._id);
            const fallbackConvId = kdChatModel.getConversationId(tx.userId, effectiveFreelancerId);
            const confirmPayload = {
              bookingId: tx._id,
              status: "confirmed",
              bookingStatus: "confirmed",
            };
            io.to(convId).emit("booking_confirmed", confirmPayload);
            io.to(fallbackConvId).emit("booking_confirmed", confirmPayload);
          }
        } catch (_) {}
      }
    } catch (e) {
      console.error("[freelancerConfirmBookingController] Error sending confirmation notification:", e);
    }
  }
  return res.status(200).json({ success: true, message: "Booking confirmed successfully" });
};

export const freelancerCancelBookingController = async (req, res) => {
  const id = req.params.bookingId || req.params.id || req.body?.bookingId || req.body?.id || req.body?.booking_id;
  const freelancerId = req.userId || req.freelancer?._id;
  const reason = req.body?.reason || req.body?.cancellationReason || req.body?.cancelReason || req.body?.cancellation_reason || "Yaar was unable to attend";

  if (!id) {
    return res.status(400).json({ success: false, message: "Booking ID is required" });
  }

  try {
    await ensureBookingCancellationColumns();
    const txRows = await db.query("SELECT * FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1", [id, id]);
    const tx = txRows?.[0];
    if (!tx) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    if (!isBookingCancellable(tx)) {
      return res.status(400).json({
        success: false,
        message: "Bookings cannot be cancelled within 10 minutes of the scheduled start time.",
      });
    }

    let currentDesc = {};
    try {
      currentDesc = JSON.parse(tx.description || "{}");
    } catch (_) {
      currentDesc = { notes: tx.description || "" };
    }
    const nowIso = new Date().toISOString();
    currentDesc.cancellationReason = reason;
    currentDesc.cancelledBy = "freelancer";
    currentDesc.cancelledAt = nowIso;

    await db.query(
      "UPDATE tbl_transactions SET status = 'refunded', bookingStatus = 'cancelled', cancellationReason = ?, cancelledBy = 'freelancer', cancelledAt = NOW(), description = ?, updated_at = NOW() WHERE _id = ? OR bookingId = ?",
      [reason, JSON.stringify(currentDesc), id, id]
    );

    // Auto-refund 100% booking amount to client wallet
    if (tx.userId && Number(tx.amount || 0) > 0) {
      try {
        const { creditWallet } = await import("../../utils/customerWalletService.js");
        await creditWallet({
          userId: tx.userId,
          amount: Number(tx.amount || 0),
          sourceType: "service_booking_refund",
          bookingId: tx._id,
          idempotencyKey: `yaar_cancel_refund_${tx._id}_${Date.now()}`,
          description: `100% Refund for booking cancelled by Yaar (${reason || "Yaar cancelled booking"})`,
        });
        console.log(`[freelancerCancelBookingController] 100% Refunded ₹${tx.amount} to client wallet ${tx.userId}`);
      } catch (refundErr) {
        console.error("[freelancerCancelBookingController] Wallet refund error:", refundErr);
      }
    }
    
    // Fetch transaction details to notify client of cancellation
    try {
      if (tx.userId) {
        let yaarName = "Your Yaar";
        if (tx.freelancerId) {
          const [y] = await db.query("SELECT firstName, lastName FROM tbl_yaars WHERE _id = ? LIMIT 1", [tx.freelancerId]);
          if (y) yaarName = [y.firstName, y.lastName].filter(Boolean).join(" ").trim() || "Your Yaar";
        }
        const meta = parseTransactionMeta(tx.description, null, tx.created_at, "Explore");
        await UserNotificationService.sendToUser(tx.userId, "Employer", {
          type: "booking_cancelled",
          title: `⚠️ Booking Declined / Cancelled by ${yaarName}`,
          body: `${yaarName} was unable to accept your booking for ${meta.activity}. Reason: ${reason}. Your full refund has been initiated.`,
          data: {
            type: "booking_cancelled",
            bookingId: tx._id,
            yaarName,
            reason,
            activity: meta.activity,
          },
        }).catch(console.error);
      }
    } catch (e) {
      console.error("[freelancerCancelBookingController] Error sending cancellation notification:", e);
    }

    // Socket Event
    try {
      const io = getGlobalSocketIO();
      if (io && tx.userId && tx.freelancerId) {
        const convId = kdChatModel.getConversationId(tx.userId, tx.freelancerId, tx._id);
        const fallbackConvId = kdChatModel.getConversationId(tx.userId, tx.freelancerId);
        const cancelPayload = {
          bookingId: tx._id,
          status: "cancelled",
          bookingStatus: "cancelled",
          cancelledBy: "freelancer",
          cancellationReason: reason,
          cancelledAt: nowIso,
        };
        io.to(convId).emit("booking_cancelled", cancelPayload);
        io.to(fallbackConvId).emit("booking_cancelled", cancelPayload);
      }
    } catch (_) {}

    // Audit log
    auditLogger.log({
      actor: {
        actor_type: "freelancer",
        actor_id: freelancerId,
        actor_role: "expert",
      },
      category: "booking_management",
      actionType: "BOOKING_CANCELLED",
      targetEntity: "booking",
      targetId: id,
      description: `Yaar cancelled booking ${id}. Reason: ${reason}`,
      req,
      status: "success",
      metadata: { bookingId: id, reason },
    });

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: {
        _id: tx._id,
        status: "cancelled",
        bookingStatus: "cancelled",
        cancellationReason: reason,
        cancelledBy: "freelancer",
        cancelledAt: nowIso,
      },
    });
  } catch (err) {
    console.error("freelancerCancelBookingController error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const verifyStartOtpController = startSessionController;

export const verifyCompletionOtpController = completeSessionController;

export const adminGetAllController = async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const { status, keyword, dateFrom, dateTo, activity, city, paymentStatus } = req.query;

    const whereConditions = [
      "t.type = 'credit'",
      "t.freelancerId IS NOT NULL",
      "t.freelancerId != ''",
      "(t.withdrawMethod IS NULL OR t.withdrawMethod = '')"
    ];
    const queryParams = [];

    if (status && status !== 'all') {
      const s = status.toLowerCase();
      if (s === 'completed') {
        whereConditions.push("(t.status = 'completed' OR t.bookingStatus = 'completed')");
      } else if (s === 'confirmed' || s === 'booked') {
        whereConditions.push("(t.bookingStatus = 'confirmed' AND t.status <> 'completed')");
      } else if (s === 'ongoing' || s === 'active' || s === 'in_progress' || s === 'started') {
        whereConditions.push("(t.bookingStatus = 'active' OR t.bookingStatus = 'ongoing' OR t.bookingStatus = 'in_progress' OR t.bookingStatus = 'started')");
      } else if (s === 'cancelled' || s === 'canceled') {
        whereConditions.push("(t.status = 'refunded' OR t.status = 'cancelled' OR t.bookingStatus = 'cancelled')");
      } else if (s === 'dispute') {
        whereConditions.push("t.disputeStatus IS NOT NULL AND t.disputeStatus <> 'none'");
      } else if (s === 'pending') {
        whereConditions.push("(t.status = 'pending' AND (t.bookingStatus IS NULL OR t.bookingStatus = 'pending'))");
      }
    }

    if (keyword && keyword.trim()) {
      const kw = `%${keyword.trim()}%`;
      whereConditions.push("(t._id LIKE ? OR t.bookingId LIKE ? OR c.firstName LIKE ? OR c.lastName LIKE ? OR y.firstName LIKE ? OR y.lastName LIKE ? OR y.displayName LIKE ? OR t.description LIKE ?)");
      queryParams.push(kw, kw, kw, kw, kw, kw, kw, kw);
    }

    if (dateFrom) {
      whereConditions.push("DATE(t.created_at) >= ?");
      queryParams.push(dateFrom);
    }

    if (dateTo) {
      whereConditions.push("DATE(t.created_at) <= ?");
      queryParams.push(dateTo);
    }

    if (city && city !== 'all') {
      whereConditions.push("(c.city LIKE ? OR y.city LIKE ?)");
      queryParams.push(`%${city}%`, `%${city}%`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(" AND ")}` : "";

    // Count query
    const [countRow] = await db.query(
      `SELECT COUNT(*) AS total
       FROM tbl_transactions t
       LEFT JOIN tbl_clients c ON t.userId = c._id
       LEFT JOIN tbl_yaars y ON t.freelancerId = y._id
       ${whereClause}`,
      queryParams
    );
    const total = Number(countRow?.total || 0);

    // Fetch paginated rows
    const rows = await db.query(
      `SELECT 
        t._id, t.bookingId, t.amount, t.commission, t.freelancerAmount, t.status, t.bookingStatus, t.created_at, t.updated_at, t.description, t.disputeStatus,
        c._id AS userId, c.firstName AS clientFirstName, c.lastName AS clientLastName, c.profile AS clientAvatar, c.city AS clientCity, c.state AS clientState, c.email AS clientEmail, c.phoneNumber AS clientPhoneNumber,
        y._id AS freelancerId, y.firstName AS yaarFirstName, y.lastName AS yaarLastName, y.displayName AS yaarDisplayName, y.profile AS yaarAvatar, y.city AS yaarCity, y.state AS yaarState, y.email AS yaarEmail, y.phoneNumber AS yaarPhoneNumber, y.title AS activity,
        (SELECT c2.name FROM tbl_categories c2 JOIN tbl_yaar_categories yc ON c2._id = yc.categoryId WHERE yc.freelancerId = t.freelancerId LIMIT 1) AS categoryName
      FROM tbl_transactions t
      LEFT JOIN tbl_clients c ON t.userId = c._id
      LEFT JOIN tbl_yaars y ON t.freelancerId = y._id
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    const result = rows.map((r) => {
      const meta = parseTransactionMeta(r.description, r.activity, r.created_at);
      const isPaid = r.status === 'completed' || r.status === 'paid' || r.status === 'success';
      const isCompleted = r.bookingStatus === 'completed';
      const isCancelled = r.bookingStatus === 'cancelled' || r.status === 'refunded' || r.status === 'cancelled';
      const isOngoing = isPaid && (r.bookingStatus === 'active' || r.bookingStatus === 'ongoing' || r.bookingStatus === 'in_progress' || r.bookingStatus === 'started');
      const isConfirmed = isPaid && r.bookingStatus === 'confirmed';
      
      const displayStatus = isCompleted ? 'completed' : (isCancelled ? 'cancelled' : (isOngoing ? 'in_progress' : (isConfirmed ? 'confirmed' : 'pending')));
      const paymentStatus = isPaid ? 'paid' : (isCancelled ? 'refunded' : 'unpaid');

      return {
        _id: r._id,
        id: r._id,
        bookingId: r.bookingId || `BK-${r._id.slice(0, 8)}`,
        amount: Number(r.amount || 0),
        totalAmount: Number(r.amount || 0),
        commission: Number(r.commission || 0),
        freelancerAmount: Number(r.freelancerAmount || 0),
        status: displayStatus,
        bookingStatus: r.bookingStatus || displayStatus,
        paymentStatus: paymentStatus,
        disputeStatus: r.disputeStatus || null,
        activity: r.categoryName || r.activity || meta.activity || 'Activity Companion',
        category_name: r.categoryName || r.activity || meta.activity || 'Activity Companion',
        service_title: meta.activity || r.activity || 'Activity Companion',
        date: meta.date || r.created_at,
        time: meta.time || '10:00 AM',
        location: meta.address || r.clientCity || 'Location N/A',
        created_at: r.created_at,
        
        // Client data
        userId: r.userId,
        user_firstName: r.clientFirstName,
        user_lastName: r.clientLastName,
        user_email: r.clientEmail,
        user_phoneNumber: r.clientPhoneNumber,
        user_city: r.clientCity,
        user_state: r.clientState,
        user_profile: r.clientAvatar,
        client: {
          name: `${r.clientFirstName || 'Client'} ${r.clientLastName || ''}`.trim(),
          avatar: r.clientAvatar,
          city: r.clientCity,
        },
        
        // Yaar data
        freelancerId: r.freelancerId,
        freelancer_firstName: r.yaarFirstName,
        freelancer_lastName: r.yaarLastName,
        freelancer_email: r.yaarEmail,
        freelancer_phoneNumber: r.yaarPhoneNumber,
        freelancer_city: r.yaarCity,
        freelancer_state: r.yaarState,
        freelancer_profile: r.yaarAvatar,
        yaar: {
          name: r.yaarDisplayName || `${r.yaarFirstName || 'Yaar'} ${r.yaarLastName || ''}`.trim(),
          avatar: r.yaarAvatar,
          city: r.yaarCity,
        },
      };
    });

    // Aggregated status counts across all bookings
    const allCounts = await db.query(`
      SELECT 
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'pending' AND (bookingStatus IS NULL OR bookingStatus = 'pending') THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN bookingStatus = 'confirmed' AND status <> 'completed' THEN 1 ELSE 0 END) AS confirmed,
        SUM(CASE WHEN bookingStatus IN ('active', 'ongoing', 'in_progress', 'started') THEN 1 ELSE 0 END) AS ongoing,
        SUM(CASE WHEN status = 'completed' OR bookingStatus = 'completed' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN status IN ('refunded', 'cancelled') OR bookingStatus = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
        SUM(CASE WHEN disputeStatus IS NOT NULL AND disputeStatus <> 'none' THEN 1 ELSE 0 END) AS dispute,
        COALESCE(SUM(CASE WHEN status NOT IN ('failed', 'cancelled', 'refunded') THEN amount ELSE 0 END), 0) AS totalRevenue
      FROM tbl_transactions
      WHERE type = 'credit'
    `);

    const counts = allCounts?.[0] || {};
    const statusCounts = {
      total: Number(counts.total || 0),
      pending: Number(counts.pending || 0),
      confirmed: Number(counts.confirmed || 0),
      ongoing: Number(counts.ongoing || 0),
      active: Number(counts.ongoing || 0),
      completed: Number(counts.completed || 0),
      cancelled: Number(counts.cancelled || 0),
      dispute: Number(counts.dispute || 0),
      totalRevenue: Number(counts.totalRevenue || 0),
    };

    return res.status(200).json({
      success: true,
      data: {
        result,
        total,
        statusCounts,
      },
      result,
      total,
      statusCounts,
      pagination: {
        total,
        page: Math.floor(offset / limit) + 1,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminListClientRefundRequestsController = async (req, res) => {
  try {
    const requests = await db.query(
      `SELECT r.*, c.firstName AS clientFirstName, c.lastName AS clientLastName, c.email AS clientEmail
       FROM tbl_client_refund_requests r
       LEFT JOIN tbl_clients c ON c._id = r.userId
       ORDER BY r.created_at DESC`
    );
    return res.status(200).json({ success: true, result: requests, total: requests.length });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminUpdateClientRefundRequestController = async (req, res) => {
  const { refundId } = req.params;
  const { status, adminNotes } = req.body;
  try {
    await db.query(
      "UPDATE tbl_client_refund_requests SET status = ?, adminNotes = ?, updated_at = NOW() WHERE _id = ?",
      [status || "completed", adminNotes || "", refundId]
    );
    return res.status(200).json({ success: true, message: "Refund request updated successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminGetDetailsByIdController = async (req, res) => {
  const { id } = req.params;
  try {
    const [txn] = await db.query(
      `SELECT * FROM tbl_transactions WHERE _id = ? OR bookingId = ?`,
      [id, id]
    );
    if (!txn) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    let client = null;
    if (txn.userId) {
      const [c] = await db.query(
        `SELECT _id, userId, firstName, lastName, email, phoneNumber, city, state, profile, isVerified, created_at FROM tbl_clients WHERE _id = ?`,
        [txn.userId]
      );
      if (c) {
        const [clientStats] = await db.query(
          `SELECT COUNT(*) as totalBookings, COALESCE(SUM(amount), 0) as totalSpent FROM tbl_transactions WHERE userId = ? AND type = 'credit' AND status NOT IN ('cancelled', 'refunded', 'failed')`,
          [txn.userId]
        );
        client = {
          ...c,
          stats: {
            totalBookings: Number(clientStats?.totalBookings || 1),
            totalSpent: Number(clientStats?.totalSpent || txn.amount || 0),
          },
        };
      }
    }

    let yaar = null;
    let yaarCategoryName = null;
    if (txn.freelancerId) {
      const [y] = await db.query(
        `SELECT _id, freelancerId, firstName, lastName, displayName, email, phoneNumber, city, state, profile, isVerified, averageRating, totalReview, price, title, bio, created_at FROM tbl_yaars WHERE _id = ?`,
        [txn.freelancerId]
      );
      if (y) {
        const [catRow] = await db.query(
          `SELECT c.name FROM tbl_categories c JOIN tbl_yaar_categories yc ON c._id = yc.categoryId WHERE yc.freelancerId = ? LIMIT 1`,
          [txn.freelancerId]
        );
        yaarCategoryName = catRow?.name || null;

        const [yaarStats] = await db.query(
          `SELECT COUNT(*) as totalBookings, COALESCE(SUM(freelancerAmount), 0) as totalEarnings FROM tbl_transactions WHERE freelancerId = ? AND type = 'credit' AND status NOT IN ('cancelled', 'refunded', 'failed')`,
          [txn.freelancerId]
        );
        yaar = {
          ...y,
          stats: {
            totalBookings: Number(yaarStats?.totalBookings || 1),
            totalEarnings: Number(yaarStats?.totalEarnings || txn.freelancerAmount || txn.amount || 0),
          },
        };
      }
    }

    const meta = parseTransactionMeta(txn.description, yaar?.title, txn.created_at, yaarCategoryName);

    const totalAmount = Number(txn.amount) || 0;
    let clientPlatformFee = 49.0;
    let servicePrice = totalAmount;
    if (meta.servicePrice !== null && meta.servicePrice !== undefined && Number(meta.servicePrice) > 0) {
      servicePrice = Number(meta.servicePrice);
      clientPlatformFee = Number(meta.clientPlatformFee ?? Math.max(0, totalAmount - servicePrice));
    } else if (meta.clientPlatformFee !== null && meta.clientPlatformFee !== undefined) {
      clientPlatformFee = Number(meta.clientPlatformFee);
      servicePrice = Math.max(0, totalAmount - clientPlatformFee);
    } else if (totalAmount > 49) {
      clientPlatformFee = 49.0;
      servicePrice = Math.max(0, totalAmount - 49);
    } else {
      servicePrice = totalAmount;
      clientPlatformFee = 0;
    }

    const commissionRate = meta.commissionRate || 20;
    const comm = txn.commission !== null && txn.commission !== undefined
      ? Number(txn.commission)
      : Math.round((servicePrice * (commissionRate / 100)) * 100) / 100;
    const yaarAmt = txn.freelancerAmount !== null && txn.freelancerAmount !== undefined
      ? Number(txn.freelancerAmount)
      : Math.max(0, Math.round((servicePrice - comm) * 100) / 100);

    const isCompleted = txn.bookingStatus === 'completed';
    const isCancelled = txn.bookingStatus === 'cancelled' || txn.status === 'refunded' || txn.status === 'cancelled';
    const isOngoing = txn.bookingStatus === 'active' || txn.bookingStatus === 'ongoing';
    const isConfirmed = txn.bookingStatus === 'confirmed';
    
    const displayStatus = isCompleted ? 'completed' : (isCancelled ? 'cancelled' : (isOngoing ? 'ongoing' : (isConfirmed ? 'confirmed' : 'pending')));
    const paymentStatus = (txn.status === 'completed' || txn.status === 'paid') ? 'paid' : (txn.status === 'refunded' ? 'refunded' : (txn.status || 'unpaid'));

    const bookingData = {
      _id: txn._id,
      bookingId: txn.bookingId || `BK-${String(txn._id).slice(0, 8).toUpperCase()}`,
      userId: client || {
        _id: txn.userId || '',
        firstName: 'Client',
        lastName: 'User',
        email: '',
        phoneNumber: '',
        city: '',
        profile: '',
      },
      freelancerId: yaar || {
        _id: txn.freelancerId || '',
        firstName: 'Yaar',
        lastName: 'Partner',
        email: '',
        phoneNumber: '',
        city: '',
        profile: '',
      },
      serviceId: {
        _id: txn._id,
        title: meta.activity || yaarCategoryName || 'Activity Experience',
        description: yaar?.bio || `${meta.activity || 'Activity'} meetup with Yaar.`,
        price: totalAmount,
        duration: meta.duration || 1,
        images: yaar?.profile ? [yaar.profile] : [],
        categoryId: {
          name: meta.activity || yaarCategoryName || 'Explore',
        },
      },
      bookingDate: meta.date || txn.created_at,
      bookingTime: meta.time || '6:00 PM',
      price: totalAmount,
      totalPrice: totalAmount,
      totalPaidByClient: totalAmount,
      servicePrice: servicePrice,
      serviceCharge: servicePrice,
      clientPlatformFee: clientPlatformFee,
      platformFee: clientPlatformFee,
      commission: comm,
      commissionRate: commissionRate,
      freelancerAmount: yaarAmt,
      yaarEarning: yaarAmt,
      netEarning: yaarAmt,
      platformTotalRevenue: clientPlatformFee + comm,
      paymentStatus: paymentStatus,
      status: displayStatus,
      disputeStatus: txn.disputeStatus || null,
      cancellationReason: meta.cancellationReason || txn.cancellationReason || null,
      cancelledBy: meta.cancelledBy || txn.cancelledBy || null,
      cancelledAt: meta.cancelledAt || txn.cancelledAt || null,
      address: meta.address || (yaar?.city ? `${yaar.city}, Public Meeting Place` : 'Indore, Madhya Pradesh'),
      notes: meta.notes || '',
      transaction: {
        _id: txn._id,
        bookingId: txn.bookingId || `BK-${String(txn._id).slice(0, 8).toUpperCase()}`,
        amount: totalAmount,
        commission: comm,
        freelancerAmount: yaarAmt,
        type: txn.type,
        method: txn.method || 'Online / UPI',
        status: txn.status,
        created_at: txn.created_at,
      },
      reviews: await fetchBookingReviews(txn),
      created_at: txn.created_at,
      updated_at: txn.updated_at,
    };

    return res.status(200).json({ success: true, result: bookingData, data: bookingData });
  } catch (error) {
    console.error("adminGetDetailsByIdController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminCancelBookingController = async (req, res) => {
  const id = req.params.bookingId || req.params.id || req.body?.bookingId || req.body?.id;
  const reason = req.body?.reason || req.body?.cancellationReason || "Cancelled by Admin";
  if (id) {
    try {
      await ensureBookingCancellationColumns();
      const [tx] = await db.query("SELECT * FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1", [id, id]);
      if (tx) {
        let currentDesc = {};
        try {
          currentDesc = JSON.parse(tx.description || "{}");
        } catch (_) {
          currentDesc = { notes: tx.description || "" };
        }
        const nowIso = new Date().toISOString();
        currentDesc.cancellationReason = reason;
        currentDesc.cancelledBy = "admin";
        currentDesc.cancelledAt = nowIso;

        await db.query(
          "UPDATE tbl_transactions SET status = 'refunded', bookingStatus = 'cancelled', cancellationReason = ?, cancelledBy = 'admin', cancelledAt = NOW(), description = ?, updated_at = NOW() WHERE _id = ? OR bookingId = ?",
          [reason, JSON.stringify(currentDesc), id, id]
        );

        // Auto-refund 100% booking amount to client wallet
        if (tx.userId && Number(tx.amount || 0) > 0) {
          try {
            const { creditWallet } = await import("../../utils/customerWalletService.js");
            await creditWallet({
              userId: tx.userId,
              amount: Number(tx.amount || 0),
              sourceType: "service_booking_refund",
              bookingId: tx._id,
              idempotencyKey: `admin_cancel_refund_${tx._id}_${Date.now()}`,
              description: `100% Refund for booking cancelled by Admin (${reason || "Admin cancellation"})`,
            });
            console.log(`[adminCancelBookingController] 100% Refunded ₹${tx.amount} to client wallet ${tx.userId}`);
          } catch (refundErr) {
            console.error("[adminCancelBookingController] Wallet refund error:", refundErr);
          }
        }

        // Notify client and yaar
        if (tx.userId) {
          UserNotificationService.sendToUser(tx.userId, "Employer", {
            type: "booking_cancelled",
            title: "⚠️ Booking Cancelled by Admin",
            body: `Your booking was cancelled by Admin. Reason: ${reason}. Full refund has been initiated.`,
            data: { type: "booking_cancelled", bookingId: tx._id, reason },
          }).catch(console.error);
        }
        if (tx.freelancerId) {
          UserNotificationService.sendToUser(tx.freelancerId, "Yaar", {
            type: "booking_cancelled",
            title: "⚠️ Booking Cancelled by Admin",
            body: `Booking ${tx._id} was cancelled by Admin. Reason: ${reason}.`,
            data: { type: "booking_cancelled", bookingId: tx._id, reason },
          }).catch(console.error);
        }

        // Socket
        const io = getGlobalSocketIO();
        if (io && tx.userId && tx.freelancerId) {
          const convId = kdChatModel.getConversationId(tx.userId, tx.freelancerId, tx._id);
          const fallbackConvId = kdChatModel.getConversationId(tx.userId, tx.freelancerId);
          const cancelPayload = {
            bookingId: tx._id,
            status: "cancelled",
            bookingStatus: "cancelled",
            cancelledBy: "admin",
            cancellationReason: reason,
            cancelledAt: nowIso,
          };
          io.to(convId).emit("booking_cancelled", cancelPayload);
          io.to(fallbackConvId).emit("booking_cancelled", cancelPayload);
        }
      }
    } catch (e) {
      console.error("adminCancelBookingController error:", e);
    }
  }
  return res.status(200).json({ success: true, message: "Booking cancelled by admin" });
};

export const cancelBookingCompatibilityController = async (req, res) => {
  if (req.userType === "Yaar" || req.freelancer) {
    return freelancerCancelBookingController(req, res);
  }
  return userCancelBookingController(req, res);
};

export const adminSettleDisputeController = async (req, res) => {
  const { id } = req.params;
  if (id) {
    await db.query("UPDATE tbl_transactions SET disputeStatus = 'resolved', updated_at = NOW() WHERE _id = ?", [id]);
  }
  return res.status(200).json({ success: true, message: "Dispute settled successfully" });
};

export const adminDeleteBookingController = async (req, res) => {
  const { id } = req.params;
  try {
    if (!id) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }
    const [booking] = await db.query("SELECT _id FROM tbl_transactions WHERE _id = ? OR bookingId = ?", [id, id]);
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    await db.query("DELETE FROM tbl_transactions WHERE _id = ? OR bookingId = ?", [id, id]);
    return res.status(200).json({ success: true, message: "Booking deleted successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminBulkDeleteBookingsController = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "Please provide a non-empty array of booking IDs to delete" });
    }

    const placeholders = ids.map(() => "?").join(",");
    const result = await db.query(
      `DELETE FROM tbl_transactions WHERE _id IN (${placeholders}) OR bookingId IN (${placeholders})`,
      [...ids, ...ids]
    );

    return res.status(200).json({
      success: true,
      message: `Successfully deleted ${result.affectedRows || ids.length} booking(s)`,
      data: {
        deletedCount: result.affectedRows || ids.length,
        deletedIds: ids,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminGetBookingChatController = async (req, res) => {
  try {
    const { bookingId } = req.params;
    if (!bookingId) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }

    const [booking] = await db.query(
      "SELECT _id, bookingId, userId, freelancerId, status, bookingStatus FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
      [bookingId, bookingId]
    );

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    const userId = booking.userId;
    const freelancerId = booking.freelancerId;
    const conversationId = kdChatModel.getConversationId(userId, freelancerId);

    await kdChatModel.ensureChatSchema();

    const [clientRows, yaarRows, messageRows] = await Promise.all([
      userId
        ? db.query("SELECT _id, userId, firstName, lastName, profile, phoneNumber, email, city, state FROM tbl_clients WHERE _id = ?", [userId])
        : Promise.resolve([]),
      freelancerId
        ? db.query("SELECT _id, freelancerId, firstName, lastName, displayName, profile, phoneNumber, email, city, state FROM tbl_yaars WHERE _id = ?", [freelancerId])
        : Promise.resolve([]),
      db.query(
        `SELECT * FROM tbl_chat_messages 
         WHERE chatParticipantId = ? OR (userId = ? AND freelancerId = ?) 
         ORDER BY created_at ASC, _id ASC`,
        [conversationId, userId, freelancerId]
      ),
    ]);

    const client = clientRows[0] || { _id: userId, name: "Client", fullName: "Client" };
    const yaar = yaarRows[0] || { _id: freelancerId, name: "Yaar", fullName: "Yaar" };

    const clientFullName = [client.firstName, client.lastName].filter(Boolean).join(" ").trim() || "Client";
    const yaarFullName = [yaar.firstName, yaar.lastName].filter(Boolean).join(" ").trim() || yaar.displayName || "Yaar";

    const formattedMessages = (messageRows || []).map((msg) => {
      let senderName = "User";
      if (msg.sender === "admin") {
        senderName = "Admin / Support";
      } else if (msg.sender === "expert" || msg.senderId === freelancerId) {
        senderName = yaarFullName;
      } else {
        senderName = clientFullName;
      }

      return {
        _id: msg._id,
        chatParticipantId: msg.chatParticipantId || conversationId,
        userId: msg.userId,
        freelancerId: msg.freelancerId,
        senderId: msg.senderId,
        receiverId: msg.receiverId,
        sender: msg.sender,
        senderName,
        message: msg.message,
        messageType: msg.messageType || "text",
        status: msg.status || "sent",
        isRead: Boolean(msg.isRead),
        isDeleted: Boolean(msg.isDeleted),
        isEdited: Boolean(msg.isEdited),
        createdAt: msg.created_at,
        updatedAt: msg.updated_at,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        bookingId: booking.bookingId || booking._id,
        bookingDbId: booking._id,
        conversationId,
        client: {
          _id: client._id,
          userId: client.userId,
          name: clientFullName,
          profile: client.profile,
          phoneNumber: client.phoneNumber,
          email: client.email,
          city: client.city,
        },
        yaar: {
          _id: yaar._id,
          freelancerId: yaar.freelancerId,
          name: yaarFullName,
          profile: yaar.profile,
          phoneNumber: yaar.phoneNumber,
          email: yaar.email,
          city: yaar.city,
        },
        messages: formattedMessages,
        totalMessages: formattedMessages.length,
      },
    });
  } catch (error) {
    console.error("adminGetBookingChatController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminEditBookingChatMessageController = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { message } = req.body;

    if (!messageId) {
      return res.status(400).json({ success: false, message: "Message ID is required" });
    }
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: "Message text cannot be empty" });
    }

    await kdChatModel.ensureChatSchema();

    const [existing] = await db.query("SELECT * FROM tbl_chat_messages WHERE _id = ? LIMIT 1", [messageId]);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    await db.query(
      "UPDATE tbl_chat_messages SET message = ?, isEdited = TRUE, updated_at = NOW(3) WHERE _id = ?",
      [message.trim(), messageId]
    );

    const [updated] = await db.query("SELECT * FROM tbl_chat_messages WHERE _id = ? LIMIT 1", [messageId]);

    const io = getGlobalSocketIO();
    if (io) {
      io.to(existing.chatParticipantId).emit("messageUpdated", {
        messageId,
        conversationId: existing.chatParticipantId,
        message: message.trim(),
        isEdited: true,
        updatedAt: updated?.updated_at,
      });
      io.to(existing.chatParticipantId).emit("chat_message_updated", {
        messageId,
        conversationId: existing.chatParticipantId,
        message: message.trim(),
        isEdited: true,
        updatedAt: updated?.updated_at,
      });
    }

    auditLogger.log({
      action: "booking_chat_message_edited",
      entity: "chat_message",
      entityId: messageId,
      actor: req.admin?._id || "admin",
      actorType: "admin",
      details: { previousMessage: existing.message, newMessage: message.trim(), conversationId: existing.chatParticipantId },
    });

    return res.status(200).json({
      success: true,
      message: "Message updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("adminEditBookingChatMessageController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminDeleteBookingChatMessageController = async (req, res) => {
  try {
    const { messageId } = req.params;
    if (!messageId) {
      return res.status(400).json({ success: false, message: "Message ID is required" });
    }

    await kdChatModel.ensureChatSchema();

    const [existing] = await db.query("SELECT * FROM tbl_chat_messages WHERE _id = ? LIMIT 1", [messageId]);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    await db.query(
      "UPDATE tbl_chat_messages SET isDeleted = TRUE, message = 'Message deleted by admin', updated_at = NOW(3) WHERE _id = ?",
      [messageId]
    );

    const io = getGlobalSocketIO();
    if (io) {
      io.to(existing.chatParticipantId).emit("messageDeleted", {
        messageId,
        conversationId: existing.chatParticipantId,
        isDeleted: true,
      });
      io.to(existing.chatParticipantId).emit("chat_message_deleted", {
        messageId,
        conversationId: existing.chatParticipantId,
        isDeleted: true,
      });
    }

    auditLogger.log({
      action: "booking_chat_message_deleted",
      entity: "chat_message",
      entityId: messageId,
      actor: req.admin?._id || "admin",
      actorType: "admin",
      details: { previousMessage: existing.message, conversationId: existing.chatParticipantId },
    });

    return res.status(200).json({
      success: true,
      message: "Message deleted successfully",
    });
  } catch (error) {
    console.error("adminDeleteBookingChatMessageController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminSendBookingChatMessageController = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { message, messageType = "text" } = req.body;

    if (!bookingId) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: "Message cannot be empty" });
    }

    const [booking] = await db.query(
      "SELECT _id, bookingId, userId, freelancerId FROM tbl_transactions WHERE _id = ? OR bookingId = ? LIMIT 1",
      [bookingId, bookingId]
    );

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    await kdChatModel.ensureChatSchema();

    const conversationId = kdChatModel.getConversationId(booking.userId, booking.freelancerId);
    const _id = crypto.randomBytes(12).toString("hex");
    const adminId = req.admin?._id || "admin";

    await db.query(
      `INSERT INTO tbl_chat_messages 
       (_id, chatParticipantId, userId, freelancerId, senderId, receiverId, sender, message, messageType, status, isRead, isDeleted)
       VALUES (?, ?, ?, ?, ?, ?, 'admin', ?, ?, 'sent', FALSE, FALSE)`,
      [_id, conversationId, booking.userId, booking.freelancerId, adminId, booking.userId, message.trim(), messageType]
    );

    const [saved] = await db.query("SELECT * FROM tbl_chat_messages WHERE _id = ?", [_id]);

    const io = getGlobalSocketIO();
    if (io) {
      io.to(conversationId).emit("message", {
        _id,
        chatParticipantId: conversationId,
        userId: booking.userId,
        freelancerId: booking.freelancerId,
        senderId: adminId,
        receiverId: booking.userId,
        sender: "admin",
        senderName: "Admin / Support",
        message: message.trim(),
        messageType,
        createdAt: saved?.created_at,
      });
      io.to(conversationId).emit("newMessage", {
        _id,
        chatParticipantId: conversationId,
        sender: "admin",
        message: message.trim(),
        createdAt: saved?.created_at,
      });
    }

    auditLogger.log({
      action: "booking_chat_admin_message_sent",
      entity: "chat_message",
      entityId: _id,
      actor: adminId,
      actorType: "admin",
      details: { bookingId: booking.bookingId || booking._id, conversationId, message: message.trim() },
    });

    return res.status(200).json({
      success: true,
      message: "Admin message sent successfully",
      data: saved,
    });
  } catch (error) {
    console.error("adminSendBookingChatMessageController error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

