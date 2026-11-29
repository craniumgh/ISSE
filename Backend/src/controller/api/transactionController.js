import db from "../../config/db.js";
import crypto from "crypto";
import { AdminNotificationService, UserNotificationService } from "../../utils/notificationService.js";
import { queueInvoiceGeneration } from "../../utils/invoiceService.js";
import {
  creditClientWallet,
  debitClientWallet,
  getClientWalletSummary,
  listClientWalletTransactions,
} from "../../utils/customerWalletService.js";

const generateId = () => crypto.randomBytes(12).toString("hex");

const getDefaultCommissionRate = async () => {
  try {
    const systemRows = await db.query(
      "SELECT setting_value FROM tbl_system_settings WHERE setting_key = 'default_platform_commission_percent'"
    );
    if (systemRows?.[0]?.setting_value !== undefined) {
      const rate = Number(systemRows[0].setting_value);
      if (Number.isFinite(rate) && rate >= 0) return rate;
    }

    const legacyRows = await db.query(
      "SELECT setting_value FROM tbl_settings WHERE setting_key = 'default_platform_commission_percent'"
    );
    const legacyRate = Number(legacyRows?.[0]?.setting_value);
    return Number.isFinite(legacyRate) && legacyRate >= 0 ? legacyRate : 10;
  } catch (error) {
    console.error("Failed to resolve default commission rate:", error.message);
    return 10;
  }
};

const getEffectiveWithdrawalAmounts = (transaction, defaultCommissionRate = 10) => {
  const amount = Number(transaction.amount || 0);
  const storedCommission = Number(transaction.commission || 0);
  const storedFreelancerAmount = Number(transaction.freelancerAmount || 0);

  // All wallet withdrawals (debits) have 0 commission because platform commission is already deducted when earnings are credited
  if (transaction.type === "debit") {
    return {
      commission: 0,
      freelancerAmount: storedFreelancerAmount > 0 ? storedFreelancerAmount : amount,
      commissionRate: 0
    };
  }

  if (storedCommission > 0 || (storedFreelancerAmount > 0 && storedFreelancerAmount < amount)) {
    return {
      commission: storedCommission,
      freelancerAmount: storedFreelancerAmount || Math.max(0, amount - storedCommission),
      commissionRate: amount > 0 ? Math.round((storedCommission / amount) * 10000) / 100 : 0
    };
  }

  const freelancerRate = Number(transaction.freelancer_adminComission || 0);
  const rate = Number.isFinite(freelancerRate) && freelancerRate > 0 ? freelancerRate : defaultCommissionRate;
  const commission = Math.round(amount * (rate / 100) * 100) / 100;

  return {
    commission,
    freelancerAmount: Math.max(0, Math.round((amount - commission) * 100) / 100),
    commissionRate: rate
  };
};

const formatMoney = (amount) =>
  `Rs ${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

let customerRefundAccountSchemaPromise = null;

const ensureClientRefundAccountColumns = async () => {
  if (customerRefundAccountSchemaPromise) return customerRefundAccountSchemaPromise;

  customerRefundAccountSchemaPromise = (async () => {
    const columns = await db.query("SHOW COLUMNS FROM tbl_clients");
    const existingColumns = new Set((columns || []).map((column) => column.Field));
    const addColumn = async (columnName, definition) => {
      if (existingColumns.has(columnName)) return;
      await db.query(`ALTER TABLE tbl_clients ADD COLUMN ${definition}`);
      existingColumns.add(columnName);
    };

    await addColumn("withdrawMethod", "withdrawMethod ENUM('upi', 'bank') DEFAULT 'upi' AFTER profile");
    await addColumn("upiId", "upiId VARCHAR(100) DEFAULT '' AFTER withdrawMethod");
    await addColumn("accountName", "accountName VARCHAR(100) DEFAULT '' AFTER upiId");
    await addColumn("bankName", "bankName VARCHAR(100) DEFAULT '' AFTER accountName");
    await addColumn("accountNumber", "accountNumber VARCHAR(100) DEFAULT '' AFTER bankName");
    await addColumn("ifscCode", "ifscCode VARCHAR(50) DEFAULT '' AFTER accountNumber");
  })().catch((error) => {
    customerRefundAccountSchemaPromise = null;
    throw error;
  });

  return customerRefundAccountSchemaPromise;
};

const hasValidClientPayoutDetails = (customer) => {
  const method = String(customer?.withdrawMethod || "upi").toLowerCase();
  const upiId = String(customer?.upiId || "").trim();
  const accountName = String(customer?.accountName || "").trim();
  const bankName = String(customer?.bankName || "").trim();
  const accountNumber = String(customer?.accountNumber || "").trim();
  const ifscCode = String(customer?.ifscCode || "").trim();

  if (method === "upi") return /^[\w.-]+@[\w.-]+$/.test(upiId);
  if (method === "bank") return Boolean(accountName && bankName && accountNumber && ifscCode);
  return false;
};

const getWithdrawalUserNotification = (status, payout, actorType = "expert") => {
  const isClient = actorType === "customer";
  const targetLabel = isClient ? "customer wallet withdrawal request" : "withdrawal request";
  const amountLabel = isClient ? "withdrawal amount" : "net payout";

  if (status === "approved") {
    return {
      type: isClient ? "customer_transfer_approved" : "withdrawal_approved",
      title: isClient ? "Withdrawal request approved" : "Withdrawal approved",
      body: `Your ${targetLabel} is approved. ${amountLabel} ${formatMoney(payout.freelancerAmount)} will be processed shortly.`,
    };
  }

  if (status === "paid") {
    return {
      type: isClient ? "customer_transfer_paid" : "withdrawal_paid",
      title: isClient ? "Withdrawal paid" : "Withdrawal paid",
      body: `Your ${targetLabel} of ${formatMoney(payout.freelancerAmount)} has been marked as paid.`,
    };
  }

  if (status === "rejected") {
    return {
      type: isClient ? "customer_transfer_rejected" : "withdrawal_rejected",
      title: isClient ? "Withdrawal request rejected" : "Withdrawal rejected",
      body: `Your ${targetLabel} was rejected. The amount has been returned to your wallet.`,
    };
  }

  return null;
};

export const freelancerGetAllTransactionsController = async (req, res) => {
  try {
    const freelancerId = req.userId;
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;

    const result = await db.query(
      `SELECT t.*, 
              u.firstName AS user_firstName, u.lastName AS user_lastName,
              t.bookingId AS booking_bookingId, 
              COALESCE(t.description, 'Booking') AS service_title
       FROM tbl_transactions t
       LEFT JOIN tbl_clients u ON u._id = t.userId
       WHERE t.freelancerId = ? AND t.type != 'debit'
       ORDER BY t.created_at DESC LIMIT ? OFFSET ?`,
      [freelancerId, limit, offset]
    );

    const totalRows = await db.query(
      "SELECT COUNT(*) AS count FROM tbl_transactions WHERE freelancerId = ? AND type != 'debit'",
      [freelancerId]
    );
    const total = totalRows[0]?.count || 0;

    const formattedResult = result.map(t => ({
      _id: t._id,
      amount: t.amount,
      commission: t.commission || 0,
      freelancerAmount: t.freelancerAmount || t.amount,
      refundAmount: Number(t.refundAmount || 0),
      type: t.type,
      status: t.status,
      bookingStatus: t.bookingStatus,
      method: t.method || "online",
      transactionId: t.utrNumber || t.paymentTransactionId || t._id,
      paymentTransactionId: t.paymentTransactionId,
      createdAt: t.created_at,
      created_at: t.created_at,
      updatedAt: t.updated_at,
      updated_at: t.updated_at,
      userId: t.userId ? {
        firstName: t.user_firstName,
        lastName: t.user_lastName
      } : null,
      bookingId: t.bookingId ? {
        bookingId: t.booking_bookingId,
        serviceId: {
          title: t.service_title
        }
      } : null
    }));

    return res.status(200).json({ result: formattedResult, total });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const freelancerGetAllWalletTransactionsController = async (req, res) => {
  try {
    const freelancerId = req.userId;
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;

    const result = await db.query(
      `SELECT * FROM tbl_transactions 
       WHERE freelancerId = ? AND type = 'debit' 
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [freelancerId, limit, offset]
    );

    const totalRows = await db.query(
      "SELECT COUNT(*) AS count FROM tbl_transactions WHERE freelancerId = ? AND type = 'debit'",
      [freelancerId]
    );
    const total = totalRows[0]?.count || 0;

    const formattedResult = result.map((t) => ({
      ...t,
      createdAt: t.created_at,
      created_at: t.created_at,
      updatedAt: t.updated_at,
      updated_at: t.updated_at,
    }));

    return res.status(200).json({ result: formattedResult, total });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const userGetAllTransactionsController = async (req, res) => {
  try {
    const userId = req.userId;
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;

    const result = await db.query(
      `SELECT t.*, 
              u.firstName AS user_firstName, u.lastName AS user_lastName,
              f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName,
              t.bookingId AS booking_bookingId, 
              COALESCE(f.title, t.description, 'Booking') AS service_title
       FROM tbl_transactions t
       LEFT JOIN tbl_clients u ON u._id = t.userId
       LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
       WHERE t.userId = ?
       ORDER BY t.created_at DESC LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    );

    const totalRows = await db.query(
      "SELECT COUNT(*) AS count FROM tbl_transactions WHERE userId = ?",
      [userId]
    );
    const total = totalRows[0]?.count || 0;

    const formattedResult = result.map(t => ({
      _id: t._id,
      amount: t.amount,
      refundAmount: Number(t.refundAmount || 0),
      type: t.type,
      status: t.status,
      bookingStatus: t.bookingStatus,
      method: t.method || "online",
      transactionId: t.utrNumber || t.paymentTransactionId || t._id,
      paymentTransactionId: t.paymentTransactionId,
      createdAt: t.created_at,
      created_at: t.created_at,
      updatedAt: t.updated_at,
      updated_at: t.updated_at,
      userId: {
        firstName: t.user_firstName,
        lastName: t.user_lastName
      },
      freelancerId: t.freelancerId ? {
        firstName: t.freelancer_firstName,
        lastName: t.freelancer_lastName
      } : null,
      bookingId: t.bookingId ? {
        bookingId: t.booking_bookingId,
        serviceId: {
          title: t.service_title
        }
      } : null
    }));

    return res.status(200).json({ result: formattedResult, total });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const customerGetWalletController = async (req, res) => {
  try {
    const wallet = await getClientWalletSummary(req.userId);
    return res.status(200).json({ wallet });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const customerGetWalletTransactionsController = async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;
    const payload = await listClientWalletTransactions(req.userId, { limit, offset });
    return res.status(200).json(payload);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const customerCreateWalletWithdrawalController = async (req, res) => {
  const userId = req.userId;
  const amount = Math.round((Number(req.body.amount || 0) + Number.EPSILON) * 100) / 100;
  const note = String(req.body.note || "").trim().slice(0, 250);

  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ message: "Valid withdrawal amount is required" });
  }

  if (amount < 100) {
    return res.status(400).json({ message: "Minimum withdrawal amount is Rs. 100" });
  }

  try {
    await ensureClientRefundAccountColumns();
    const customers = await db.query("SELECT * FROM tbl_clients WHERE _id = ?", [userId]);
    if (!customers?.length) {
      return res.status(404).json({ message: "Client not found" });
    }

    const customer = customers[0];
    if (!hasValidClientPayoutDetails(customer)) {
      return res.status(400).json({
        message: "Please add valid UPI or bank details before requesting withdrawal",
      });
    }

    const result = await db.transaction(async (tx) => {
      const walletDebit = await debitClientWallet({
        userId,
        amount,
        sourceType: "wallet_withdrawal",
        idempotencyKey: `customer-withdraw:${userId}:${Date.now()}:${generateId()}`,
        description: "Client wallet withdrawal request",
        metadata: {
          note,
          withdrawMethod: customer.withdrawMethod || "upi",
        },
      }, tx);

      const transactionId = generateId();
      await tx.query(
        `INSERT INTO tbl_transactions
         (_id, userId, amount, type, status, paymentGateway, description,
          withdrawMethod, upiId, accountName, bankName, accountNumber, ifscCode, commission, freelancerAmount)
         VALUES (?, ?, ?, 'debit', 'pending', 'wallet', ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          transactionId,
          userId,
          amount,
          note
            ? `Client wallet withdrawal request: ${note}`
            : "Client wallet withdrawal request",
          customer.withdrawMethod || "upi",
          customer.withdrawMethod === "upi" ? customer.upiId || "" : "",
          customer.withdrawMethod === "bank" ? customer.accountName || "" : "",
          customer.withdrawMethod === "bank" ? customer.bankName || "" : "",
          customer.withdrawMethod === "bank" ? customer.accountNumber || "" : "",
          customer.withdrawMethod === "bank" ? customer.ifscCode || "" : "",
          amount,
        ]
      );

      return { walletDebit, transactionId };
    });

    const customerName = [customer.firstName, customer.lastName].filter(Boolean).join(" ").trim() || "Client";
    await AdminNotificationService.sendToAdmins("withdrawal", {
      title: "Client withdrawal request",
      body: `${customerName} requested wallet withdrawal of ${formatMoney(amount)}.`,
      data: {
        type: "customer_withdrawal_pending",
        actorType: "customer",
        userId,
        withdrawalId: result.transactionId,
        transactionId: result.transactionId,
        amount,
        payoutMethod: customer.withdrawMethod || "upi",
        url: "/admin/withdrawals?type=customer",
      },
    });

    return res.status(200).json({
      message: "Withdrawal request submitted successfully",
      transactionId: result.transactionId,
      referenceId: `REF-${String(result.transactionId).slice(-8).toUpperCase()}`,
      walletTransactionId: result.walletDebit._id,
      amount,
      method: customer.withdrawMethod === "bank" ? "Bank Transfer" : "UPI",
      destination: customer.withdrawMethod === "bank"
        ? `${customer.bankName || "Bank"} (A/C: •••• ${String(customer.accountNumber || "").slice(-4)})`
        : (customer.upiId || ""),
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error?.code === "INSUFFICIENT_WALLET_BALANCE") {
      return res.status(400).json({ message: "Insufficient wallet balance" });
    }
    return res.status(500).json({ message: error.message });
  }
};

export const adminGetClientWalletController = async (req, res) => {
  try {
    const { employerId } = req.params;
    if (!employerId) {
      return res.status(400).json({ message: "Client id is required" });
    }

    const wallet = await getClientWalletSummary(employerId);
    return res.status(200).json({ wallet });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const adminGetClientWalletTransactionsController = async (req, res) => {
  try {
    const { employerId } = req.params;
    const limit = Number(req.query.limit) || 25;
    const offset = Number(req.query.offset) || 0;
    if (!employerId) {
      return res.status(400).json({ message: "Client id is required" });
    }

    const payload = await listClientWalletTransactions(employerId, { limit, offset });
    return res.status(200).json(payload);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const formatAdminTransaction = (t) => ({
  _id: t._id,
  amount: Number(t.amount || 0),
  commission: Number(t.commission || 0),
  freelancerAmount: Number(t.freelancerAmount || t.amount || 0),
  refundAmount: Number(t.refundAmount || 0),
  type: t.type,
  method: t.method || "online",
  status: t.status,
  bookingStatus: t.bookingStatus,
  description: t.description,
  utrNumber: t.utrNumber,
  transactionId: t.utrNumber || t.paymentTransactionId || t._id,
  paymentTransactionId: t.paymentTransactionId,
  createdAt: t.created_at,
  created_at: t.created_at,
  updatedAt: t.updated_at,
  updated_at: t.updated_at,
  userId: t.userId ? {
    _id: t.userId,
    firstName: t.user_firstName,
    lastName: t.user_lastName,
    profile: t.user_profile,
    profileImage: t.user_profile,
    email: t.user_email,
    phoneNumber: t.user_phoneNumber
  } : null,
  freelancerId: t.freelancerId ? {
    _id: t.freelancerId,
    firstName: t.freelancer_firstName,
    lastName: t.freelancer_lastName,
    displayName: t.freelancer_displayName,
    profile: t.freelancer_profile,
    profileImage: t.freelancer_profile,
    email: t.freelancer_email,
    phoneNumber: t.freelancer_phoneNumber
  } : null,
  bookingId: t.bookingId ? {
    _id: t.bookingId,
    bookingId: t.booking_bookingId,
    serviceId: {
      title: t.service_title
    }
  } : null,
  jobApplicationId: t.jobApplicationId ? {
    _id: t.jobApplicationId,
    jobId: t.job_id,
    jobTitle: t.job_title
  } : null
});

export const adminGetFreelancerTransactionsController = async (req, res) => {
  try {
    const { freelancerId } = req.params;
    const limit = Math.min(Number(req.query.limit) || 25, 100);
    const offset = Number(req.query.offset) || 0;

    if (!freelancerId) {
      return res.status(400).json({ message: "Yaar id is required" });
    }

    const rows = await db.query(
      `SELECT t.*,
              u.firstName AS user_firstName, u.lastName AS user_lastName,
              u.profile AS user_profile,
              u.email AS user_email, u.phoneNumber AS user_phoneNumber,
              t.bookingId AS booking_bookingId,
              COALESCE(t.description, 'Booking') AS service_title,
              NULL AS job_id,
              NULL AS job_title
       FROM tbl_transactions t
       LEFT JOIN tbl_clients u ON u._id = t.userId
       WHERE t.freelancerId = ?
       ORDER BY t.created_at DESC
       LIMIT ? OFFSET ?`,
      [freelancerId, limit, offset]
    );

    const totalRows = await db.query(
      "SELECT COUNT(*) AS count FROM tbl_transactions WHERE freelancerId = ?",
      [freelancerId]
    );

    return res.status(200).json({
      result: rows.map(formatAdminTransaction),
      total: totalRows[0]?.count || 0
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const adminGetEmployerTransactionsController = async (req, res) => {
  try {
    const { employerId } = req.params;
    const limit = Math.min(Number(req.query.limit) || 25, 100);
    const offset = Number(req.query.offset) || 0;

    if (!employerId) {
      return res.status(400).json({ message: "Client id is required" });
    }

    const rows = await db.query(
      `SELECT t.*,
              u.firstName AS user_firstName, u.lastName AS user_lastName,
              u.profile AS user_profile,
              u.email AS user_email, u.phoneNumber AS user_phoneNumber,
              f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName,
              f.displayName AS freelancer_displayName,
              f.profile AS freelancer_profile,
              f.email AS freelancer_email, f.phoneNumber AS freelancer_phoneNumber,
              t.bookingId AS booking_bookingId,
              COALESCE(f.title, t.description, 'Booking') AS service_title,
              NULL AS job_id,
              NULL AS job_title
       FROM tbl_transactions t
       LEFT JOIN tbl_clients u ON u._id = t.userId
       LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
       WHERE t.userId = ?
       ORDER BY t.created_at DESC
       LIMIT ? OFFSET ?`,
      [employerId, limit, offset]
    );

    const totalRows = await db.query(
      "SELECT COUNT(*) AS count FROM tbl_transactions WHERE userId = ?",
      [employerId]
    );

    return res.status(200).json({
      result: rows.map(formatAdminTransaction),
      total: totalRows[0]?.count || 0
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const toAdminWithdrawalStatus = (transaction) => {
  if (transaction.status === "success" || transaction.status === "completed") return "paid";
  if (transaction.status === "failed") return "rejected";
  if (transaction.status === "pending" && transaction.bookingStatus === "approved") return "approved";
  return "pending";
};

const getWithdrawalStatusFilter = (status) => {
  switch (status) {
    case "approved":
      return { sql: "t.status = ? AND t.bookingStatus = ?", params: ["pending", "approved"] };
    case "paid":
      return { sql: "t.status IN (?, ?)", params: ["success", "completed"] };
    case "rejected":
      return { sql: "t.status = ?", params: ["failed"] };
    case "pending":
      return { sql: "t.status = ? AND (t.bookingStatus IS NULL OR t.bookingStatus != ?)", params: ["pending", "approved"] };
    default:
      return null;
  }
};

const getDbWithdrawalStatus = (status) => {
  switch (status) {
    case "approved":
      return { status: "pending", bookingStatus: "approved" };
    case "paid":
      return { status: "success", bookingStatus: "paid" };
    case "rejected":
      return { status: "failed", bookingStatus: "rejected" };
    default:
      return { status, bookingStatus: null };
  }
};

const getWithdrawalPayoutIdentity = (transaction) => {
  const accountName = String(transaction.accountName || transaction.freelancer_accountName || transaction.user_accountName || "").trim();
  const upiName = String(transaction.upiName || "").trim();
  const upiId = String(transaction.upiId || transaction.freelancer_upiId || transaction.user_upiId || "").trim();
  const bankName = String(transaction.bankName || transaction.freelancer_bankName || transaction.user_bankName || "").trim();
  const accountNumber = String(transaction.accountNumber || transaction.freelancer_accountNumber || transaction.user_accountNumber || "").trim();

  return {
    payoutAccountName: accountName || upiName || null,
    payoutReference: upiId || accountNumber || null,
    payoutMethodLabel: upiId ? "UPI" : bankName ? "Bank" : null,
    isFreelancerMissing: !transaction.freelancerId || ![
      transaction.freelancer_firstName,
      transaction.freelancer_lastName,
      transaction.freelancer_email,
      transaction.freelancer_phoneNumber,
    ].some(Boolean),
  };
};

export const adminGetAllWalletTransactionsController = async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const status = String(req.query.status || "all");
    const actorType = String(req.query.actorType || req.query.withdrawalType || "expert").trim().toLowerCase();
    const keyword = String(req.query.keyword || "").trim();
    const dateFrom = String(req.query.dateFrom || "").trim();
    const dateTo = String(req.query.dateTo || "").trim();
    const defaultCommissionRate = await getDefaultCommissionRate();
    const where = ["t.type = 'debit'"];
    const params = [];

    if (actorType === "customer") {
      where.push("t.userId IS NOT NULL AND t.freelancerId IS NULL");
    } else if (actorType === "all") {
      where.push("(t.freelancerId IS NOT NULL OR t.userId IS NOT NULL)");
    } else {
      where.push("t.freelancerId IS NOT NULL");
    }

    const statusFilter = getWithdrawalStatusFilter(status);
    if (statusFilter) {
      where.push(statusFilter.sql);
      params.push(...statusFilter.params);
    }

    if (keyword) {
      where.push(`(
        t._id LIKE ? OR
        t.utrNumber LIKE ? OR
        f.firstName LIKE ? OR
        f.lastName LIKE ? OR
        f.email LIKE ? OR
        f.phoneNumber LIKE ? OR
        u.firstName LIKE ? OR
        u.lastName LIKE ? OR
        u.email LIKE ? OR
        u.phoneNumber LIKE ?
      )`);
      const likeKeyword = `%${keyword}%`;
      params.push(likeKeyword, likeKeyword, likeKeyword, likeKeyword, likeKeyword, likeKeyword, likeKeyword, likeKeyword, likeKeyword, likeKeyword);
    }

    if (dateFrom) {
      where.push("DATE(t.created_at) >= ?");
      params.push(dateFrom);
    }

    if (dateTo) {
      where.push("DATE(t.created_at) <= ?");
      params.push(dateTo);
    }

    const whereClause = `WHERE ${where.join(" AND ")}`;

    const result = await db.query(
      `SELECT t.*, 
              f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName,
              f.displayName AS freelancer_displayName,
              f.profile AS freelancer_profile,
              f.freelancerId AS freelancer_code,
              f.email AS freelancer_email, f.wallet AS freelancer_wallet,
              f.phoneNumber AS freelancer_phoneNumber, f.withdrawMethod AS freelancer_withdrawMethod,
              f.adminComission AS freelancer_adminComission,
              f.upiId AS freelancer_upiId, f.accountName AS freelancer_accountName,
              f.bankName AS freelancer_bankName, f.accountNumber AS freelancer_accountNumber,
              f.ifscCode AS freelancer_ifscCode,
              u.firstName AS user_firstName, u.lastName AS user_lastName,
              u.profile AS user_profile,
              u.userId AS user_code,
              u.email AS user_email, u.phoneNumber AS user_phoneNumber,
              u.withdrawMethod AS user_withdrawMethod, u.upiId AS user_upiId,
              u.accountName AS user_accountName, u.bankName AS user_bankName,
              u.accountNumber AS user_accountNumber, u.ifscCode AS user_ifscCode
       FROM tbl_transactions t
       LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
       LEFT JOIN tbl_clients u ON u._id = t.userId
       ${whereClause}
       ORDER BY t.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const totalRows = await db.query(
      `SELECT COUNT(*) AS count
       FROM tbl_transactions t
       LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
       LEFT JOIN tbl_clients u ON u._id = t.userId
       ${whereClause}`,
      params
    );
    const total = totalRows[0]?.count || 0;

    const aggregateRows = await db.query(
      `SELECT t.amount, t.commission, t.freelancerAmount, t.status, t.bookingStatus,
              t.type, t.userId, t.freelancerId,
              f.adminComission AS freelancer_adminComission
       FROM tbl_transactions t
       LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
       LEFT JOIN tbl_clients u ON u._id = t.userId
       ${whereClause}`,
      params
    );

    const statusCounts = aggregateRows.reduce((acc, row) => {
      const status = toAdminWithdrawalStatus(row);
      const payout = getEffectiveWithdrawalAmounts(row, defaultCommissionRate);

      acc[status] = (acc[status] || 0) + 1;
      if (status === "paid") {
        acc.paidAmount += payout.freelancerAmount;
        acc.paidCommissionAmount += payout.commission;
      }
      if (status === "pending" || status === "approved") {
        acc.pendingAmount += payout.freelancerAmount;
        acc.pendingCommissionAmount += payout.commission;
      }
      return acc;
    }, { pending: 0, approved: 0, paid: 0, rejected: 0, paidAmount: 0, pendingAmount: 0, paidCommissionAmount: 0, pendingCommissionAmount: 0 });

    const formattedResult = result.map((t) => {
      const payout = getEffectiveWithdrawalAmounts(t, defaultCommissionRate);
      const payoutIdentity = getWithdrawalPayoutIdentity(t);

      return {
        _id: t._id,
        amount: Number(t.amount || 0),
        commission: payout.commission,
        freelancerAmount: payout.freelancerAmount,
        commissionRate: payout.commissionRate,
        type: t.type,
        status: toAdminWithdrawalStatus(t),
        createdAt: t.created_at,
        created_at: t.created_at,
        updatedAt: t.updated_at,
        updated_at: t.updated_at,
        description: t.description,
        utrNumber: t.utrNumber,
        transactionId: t.utrNumber,
        withdrawMethod: t.withdrawMethod || t.freelancer_withdrawMethod || t.user_withdrawMethod,
        upiId: t.upiId || t.freelancer_upiId || t.user_upiId,
        accountName: t.accountName || t.freelancer_accountName || t.user_accountName,
        bankName: t.bankName || t.freelancer_bankName || t.user_bankName,
        accountNumber: t.accountNumber || t.freelancer_accountNumber || t.user_accountNumber,
        ifscCode: t.ifscCode || t.freelancer_ifscCode || t.user_ifscCode,
        ...payoutIdentity,
        bankDetails: (t.accountNumber || t.freelancer_accountNumber || t.user_accountNumber) ? {
          accountHolderName: t.accountName || t.freelancer_accountName || t.user_accountName || "",
          accountNumber: t.accountNumber || t.freelancer_accountNumber || t.user_accountNumber || "",
          bankName: t.bankName || t.freelancer_bankName || t.user_bankName || "",
          ifscCode: t.ifscCode || t.freelancer_ifscCode || t.user_ifscCode || ""
        } : null,
        upiDetails: (t.upiId || t.freelancer_upiId || t.user_upiId) ? {
          upiId: t.upiId || t.freelancer_upiId || t.user_upiId || "",
          upiName: t.accountName || t.freelancer_accountName || t.user_accountName || [
            t.freelancer_firstName,
            t.freelancer_lastName
          ].filter(Boolean).join(" ").trim() || [
            t.user_firstName,
            t.user_lastName
          ].filter(Boolean).join(" ").trim()
        } : null,
        freelancerId: t.freelancerId ? {
          _id: t.freelancerId,
          freelancerId: t.freelancer_code || t.freelancerId,
          firstName: t.freelancer_firstName,
          lastName: t.freelancer_lastName,
          displayName: t.freelancer_displayName,
          profile: t.freelancer_profile,
          profileImage: t.freelancer_profile,
          email: t.freelancer_email,
          wallet: t.freelancer_wallet,
          phoneNumber: t.freelancer_phoneNumber
        } : null,
        userId: t.userId ? {
          _id: t.userId,
          client_id: t.user_code || t.userId,
          userId: t.user_code || t.userId,
          firstName: t.user_firstName,
          lastName: t.user_lastName,
          profile: t.user_profile,
          profileImage: t.user_profile,
          email: t.user_email,
          phoneNumber: t.user_phoneNumber
        } : null
      };
    });

    return res.status(200).json({ result: formattedResult, total, statusCounts });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const adminChangeStatusController = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const utrNumber = req.body.utrNumber || req.body.transactionId || null;
    const allowedStatuses = ["approved", "paid", "rejected", "pending", "success", "completed", "failed"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid payout status" });
    }

    const txs = await db.query(
      `SELECT t.*, f.adminComission AS freelancer_adminComission,
              f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName,
              u.firstName AS user_firstName, u.lastName AS user_lastName
       FROM tbl_transactions t
       LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
       LEFT JOIN tbl_clients u ON u._id = t.userId
       WHERE t._id = ?`,
      [id]
    );
    if (!txs || txs.length === 0) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    const transaction = txs[0];
    const previousAdminStatus = toAdminWithdrawalStatus(transaction);
    const nextStatus = getDbWithdrawalStatus(status);

    await db.query(
      `UPDATE tbl_transactions 
       SET status = ?, bookingStatus = COALESCE(?, bookingStatus), utrNumber = ?, processDate = NOW() 
       WHERE _id = ?`,
      [nextStatus.status, nextStatus.bookingStatus, utrNumber, id]
    );

    if ((status === "failed" || status === "rejected") && transaction.status !== "failed") {
      if (transaction.freelancerId) {
        await db.query(
          "UPDATE tbl_yaars SET wallet = wallet + ? WHERE _id = ?",
          [Number(transaction.amount), transaction.freelancerId]
        );
      } else if (transaction.userId) {
        await db.transaction(async (tx) => {
          await creditClientWallet({
            userId: transaction.userId,
            amount: Number(transaction.amount),
            type: "credit",
            paymentType: "refund",
            status: "success",
            source: "refund",
            description: `Refund for rejected withdrawal #${id.slice(-6)}`,
            referenceId: id,
            notes: "Automatic refund after withdrawal request rejection",
          }, tx);
        });
      }
    }

    const updated = (await db.query("SELECT * FROM tbl_transactions WHERE _id = ?", [id]))[0];
    const updatedAdminStatus = toAdminWithdrawalStatus(updated);
    const payout = getEffectiveWithdrawalAmounts(transaction, await getDefaultCommissionRate());
    const actorType = transaction.userId && !transaction.freelancerId ? "customer" : "expert";
    const actorLabel = actorType === "customer" ? "Client" : "Yaar";
    const actorId = actorType === "customer" ? transaction.userId : transaction.freelancerId;
    const actorName = actorType === "customer"
      ? [transaction.user_firstName, transaction.user_lastName].filter(Boolean).join(" ").trim() || "Client"
      : [transaction.freelancer_firstName, transaction.freelancer_lastName].filter(Boolean).join(" ").trim() || "Yaar";
    const notification = previousAdminStatus !== updatedAdminStatus
      ? getWithdrawalUserNotification(updatedAdminStatus, payout, actorType)
      : null;

    if (notification && actorId) {
      await UserNotificationService.sendToUser(actorId, actorType === "customer" ? "User" : "Yaar", {
        title: notification.title,
        body: notification.body,
        data: {
          type: notification.type,
          withdrawalId: id,
          transactionId: id,
          status: updatedAdminStatus,
          grossAmount: Number(transaction.amount || 0),
          commission: payout.commission,
          netPayout: payout.freelancerAmount,
          commissionRate: payout.commissionRate,
          redirect: actorType === "customer" ? "/wallet-payments" : "/withdrawals",
        },
      });
    }

    if (previousAdminStatus !== updatedAdminStatus) {
      await AdminNotificationService.sendToAdmins("withdrawal_status", {
        title: `${actorLabel} withdrawal ${updatedAdminStatus}`,
        body: `${actorName} withdrawal request is now ${updatedAdminStatus}. Amount: ${formatMoney(payout.freelancerAmount)}.`,
        data: {
          type: `${actorType}_withdrawal_${updatedAdminStatus}`,
          actorType,
          freelancerId: transaction.freelancerId || undefined,
          userId: transaction.userId || undefined,
          withdrawalId: id,
          transactionId: id,
          status: updatedAdminStatus,
          grossAmount: Number(transaction.amount || 0),
          commission: payout.commission,
          netPayout: payout.freelancerAmount,
          commissionRate: payout.commissionRate,
          url: `/admin/withdrawals?type=${actorType}`,
        },
      });
    }

    if (updatedAdminStatus === "paid" && transaction.freelancerId) {
      queueInvoiceGeneration({
        source: "freelancer_payout_paid",
        transactionId: id,
      });
    }

    return res.status(200).json({
      ...updated,
      status: updatedAdminStatus,
      transactionId: updated.utrNumber,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const adminGetDetailsByIdController = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT t.*, 
              f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName,
              f.displayName AS freelancer_displayName,
              f.profile AS freelancer_profile,
              f.freelancerId AS freelancer_code,
              f.email AS freelancer_email, f.wallet AS freelancer_wallet, 
              f.phoneNumber AS freelancer_phoneNumber, f.withdrawMethod AS freelancer_withdrawMethod,
              f.adminComission AS freelancer_adminComission,
              f.upiId AS freelancer_upiId, f.accountName AS freelancer_accountName,
              f.bankName AS freelancer_bankName, f.accountNumber AS freelancer_accountNumber,
              f.ifscCode AS freelancer_ifscCode,
              u.firstName AS user_firstName, u.lastName AS user_lastName,
              u.profile AS user_profile,
              u.userId AS user_code,
              u.email AS user_email, u.phoneNumber AS user_phoneNumber,
              u.withdrawMethod AS user_withdrawMethod, u.upiId AS user_upiId,
              u.accountName AS user_accountName, u.bankName AS user_bankName,
              u.accountNumber AS user_accountNumber, u.ifscCode AS user_ifscCode
       FROM tbl_transactions t
       LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
       LEFT JOIN tbl_clients u ON u._id = t.userId
       WHERE t._id = ?`,
      [id]
    );

    if (!result || result.length === 0) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    const t = result[0];
    const defaultCommissionRate = await getDefaultCommissionRate();
    const payout = getEffectiveWithdrawalAmounts(t, defaultCommissionRate);
    const payoutIdentity = getWithdrawalPayoutIdentity(t);
    const formatted = {
      _id: t._id,
      freelancerId: t.freelancerId ? {
        _id: t.freelancerId,
        freelancerId: t.freelancer_code || t.freelancerId,
        firstName: t.freelancer_firstName,
        lastName: t.freelancer_lastName,
        displayName: t.freelancer_displayName,
        profile: t.freelancer_profile,
        profileImage: t.freelancer_profile,
        email: t.freelancer_email,
        wallet: t.freelancer_wallet,
        phoneNumber: t.freelancer_phoneNumber
      } : null,
      userId: t.userId ? {
        _id: t.userId,
        client_id: t.user_code || t.userId,
        userId: t.user_code || t.userId,
        firstName: t.user_firstName,
        lastName: t.user_lastName,
        profile: t.user_profile,
        profileImage: t.user_profile,
        email: t.user_email,
        phoneNumber: t.user_phoneNumber
      } : null,
      amount: Number(t.amount || 0),
      commission: payout.commission,
      freelancerAmount: payout.freelancerAmount,
      commissionRate: payout.commissionRate,
      type: t.type,
      method: t.method || "online",
      status: toAdminWithdrawalStatus(t),
      utrNumber: t.utrNumber,
      transactionId: t.utrNumber,
      processDate: t.processDate,
      withdrawMethod: t.withdrawMethod || t.freelancer_withdrawMethod || t.user_withdrawMethod,
      upiId: t.upiId || t.freelancer_upiId || t.user_upiId,
      accountName: t.accountName || t.freelancer_accountName || t.user_accountName,
      bankName: t.bankName || t.freelancer_bankName || t.user_bankName,
      accountNumber: t.accountNumber || t.freelancer_accountNumber || t.user_accountNumber,
      ifscCode: t.ifscCode || t.freelancer_ifscCode || t.user_ifscCode,
      ...payoutIdentity,
      bankDetails: (t.accountNumber || t.freelancer_accountNumber || t.user_accountNumber) ? {
        accountHolderName: t.accountName || t.freelancer_accountName || t.user_accountName || "",
        accountNumber: t.accountNumber || t.freelancer_accountNumber || t.user_accountNumber || "",
        bankName: t.bankName || t.freelancer_bankName || t.user_bankName || "",
        ifscCode: t.ifscCode || t.freelancer_ifscCode || t.user_ifscCode || ""
      } : null,
      upiDetails: (t.upiId || t.freelancer_upiId || t.user_upiId) ? {
        upiId: t.upiId || t.freelancer_upiId || t.user_upiId || "",
        upiName: t.accountName || t.freelancer_accountName || t.user_accountName || [
          t.freelancer_firstName,
          t.freelancer_lastName
        ].filter(Boolean).join(" ").trim() || [
          t.user_firstName,
          t.user_lastName
        ].filter(Boolean).join(" ").trim()
      } : null,
      created_at: t.created_at,
      updated_at: t.updated_at
    };

    return res.status(200).json(formatted);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

/**
 * Controller to fetch all platform payments & transactions for Admin Payments dashboard
 * Includes summary metrics (Gross Volume, Commission, Yaar Payouts, Refunds) & paginated records.
 */
export const adminGetAllPaymentsController = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const offset = req.query.offset !== undefined ? Number(req.query.offset) : (page - 1) * limit;
    const status = String(req.query.status || "all").trim().toLowerCase();
    const type = String(req.query.type || "all").trim().toLowerCase();
    const method = String(req.query.method || "all").trim().toLowerCase();
    const keyword = String(req.query.keyword || req.query.search || "").trim();
    const dateFrom = String(req.query.dateFrom || "").trim();
    const dateTo = String(req.query.dateTo || "").trim();

    const where = ["1=1"];
    const params = [];

    // Filter by transaction status
    if (status && status !== "all") {
      if (status === "completed" || status === "success" || status === "paid") {
        where.push("t.status IN ('completed', 'success', 'paid')");
      } else if (status === "pending") {
        where.push("t.status = 'pending'");
      } else if (status === "failed") {
        where.push("t.status IN ('failed', 'rejected', 'declined')");
      } else if (status === "refunded") {
        where.push("t.status IN ('refunded', 'refund')");
      } else {
        where.push("t.status = ?");
        params.push(status);
      }
    }

    // Filter by type (credit / debit)
    if (type && type !== "all") {
      where.push("t.type = ?");
      params.push(type);
    }

    // Filter by method (upi, razorpay, wallet, card, etc.)
    if (method && method !== "all") {
      where.push("(t.method LIKE ? OR t.paymentGateway LIKE ?)");
      params.push(`%${method}%`, `%${method}%`);
    }

    // Keyword search
    if (keyword) {
      where.push(`(
        t._id LIKE ? OR
        t.utrNumber LIKE ? OR
        t.paymentTransactionId LIKE ? OR
        t.description LIKE ? OR
        f.firstName LIKE ? OR
        f.lastName LIKE ? OR
        f.email LIKE ? OR
        f.phoneNumber LIKE ? OR
        u.firstName LIKE ? OR
        u.lastName LIKE ? OR
        u.email LIKE ? OR
        u.phoneNumber LIKE ?
      )`);
      const likeKey = `%${keyword}%`;
      params.push(
        likeKey, likeKey, likeKey, likeKey,
        likeKey, likeKey, likeKey, likeKey,
        likeKey, likeKey, likeKey, likeKey
      );
    }

    // Date range filters
    if (dateFrom) {
      where.push("DATE(t.created_at) >= ?");
      params.push(dateFrom);
    }
    if (dateTo) {
      where.push("DATE(t.created_at) <= ?");
      params.push(dateTo);
    }

    const whereClause = `WHERE ${where.join(" AND ")}`;

    // Query paginated list of transactions
    const querySql = `
      SELECT t.*,
             f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName,
             f.profile AS freelancer_profile, f.email AS freelancer_email,
             f.phoneNumber AS freelancer_phoneNumber, f.adminComission AS freelancer_adminComission,
             u.firstName AS user_firstName, u.lastName AS user_lastName,
             u.profile AS user_profile, u.email AS user_email,
             u.phoneNumber AS user_phoneNumber
      FROM tbl_transactions t
      LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
      LEFT JOIN tbl_clients u ON u._id = t.userId
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const rows = await db.query(querySql, [...params, limit, offset]);

    // Total count for pagination
    const countSql = `
      SELECT COUNT(*) AS total
      FROM tbl_transactions t
      LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
      LEFT JOIN tbl_clients u ON u._id = t.userId
      ${whereClause}
    `;
    const countRows = await db.query(countSql, params);
    const total = countRows[0]?.total || 0;

    // Platform aggregate metrics (Gross GMV, Platform Commission, Yaar Payouts, Refunds)
    const metricsSql = `
      SELECT
        COALESCE(SUM(CASE WHEN t.status IN ('completed', 'success', 'paid') AND t.type = 'credit' THEN t.amount ELSE 0 END), 0) AS totalVolume,
        COALESCE(SUM(CASE WHEN t.status IN ('completed', 'success', 'paid') AND t.type = 'credit' THEN COALESCE(t.commission, 0) ELSE 0 END), 0) AS totalCommission,
        COALESCE(SUM(CASE WHEN t.status IN ('completed', 'success', 'paid') THEN COALESCE(t.freelancerAmount, 0) ELSE 0 END), 0) AS totalYaarPayouts,
        COALESCE(SUM(CASE WHEN t.status = 'refunded' OR t.refundAmount > 0 THEN COALESCE(t.refundAmount, t.amount, 0) ELSE 0 END), 0) AS totalRefunds,
        COUNT(*) AS totalCount,
        SUM(CASE WHEN t.status IN ('completed', 'success', 'paid') THEN 1 ELSE 0 END) AS successCount,
        SUM(CASE WHEN t.status = 'pending' THEN 1 ELSE 0 END) AS pendingCount,
        SUM(CASE WHEN t.status IN ('failed', 'rejected', 'declined') THEN 1 ELSE 0 END) AS failedCount,
        SUM(CASE WHEN t.status IN ('refunded', 'refund') THEN 1 ELSE 0 END) AS refundedCount
      FROM tbl_transactions t
      LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
      LEFT JOIN tbl_clients u ON u._id = t.userId
      ${whereClause}
    `;
    const metricsRows = await db.query(metricsSql, params);
    const rawMetrics = metricsRows[0] || {};

    const defaultCommissionRate = await getDefaultCommissionRate();

    const formattedResult = (rows || []).map((t) => {
      const payout = getEffectiveWithdrawalAmounts(t, defaultCommissionRate);
      const grossAmount = Number(t.amount || 0);
      const commissionAmount = t.commission !== undefined && t.commission !== null ? Number(t.commission) : payout.commission;
      const netYaarAmount = t.freelancerAmount !== undefined && t.freelancerAmount !== null ? Number(t.freelancerAmount) : payout.freelancerAmount;

      return {
        _id: t._id,
        amount: grossAmount,
        commission: commissionAmount,
        freelancerAmount: netYaarAmount,
        commissionRate: payout.commissionRate,
        refundAmount: Number(t.refundAmount || 0),
        type: t.type || "credit",
        method: t.method || t.paymentGateway || "online",
        paymentGateway: t.paymentGateway || t.method || "online",
        status: t.status || "pending",
        bookingStatus: t.bookingStatus,
        disputeStatus: t.disputeStatus || "none",
        description: t.description || "",
        utrNumber: t.utrNumber || "",
        transactionId: t.utrNumber || t.paymentTransactionId || t._id,
        paymentTransactionId: t.paymentTransactionId || "",
        bookingId: t.bookingId || t._id,
        createdAt: t.created_at,
        created_at: t.created_at,
        updatedAt: t.updated_at,
        updated_at: t.updated_at,
        userId: t.userId ? {
          _id: t.userId,
          firstName: t.user_firstName || "",
          lastName: t.user_lastName || "",
          name: [t.user_firstName, t.user_lastName].filter(Boolean).join(" ").trim() || "User",
          email: t.user_email || "",
          phoneNumber: t.user_phoneNumber || "",
          profile: t.user_profile || "",
        } : null,
        freelancerId: t.freelancerId ? {
          _id: t.freelancerId,
          firstName: t.freelancer_firstName || "",
          lastName: t.freelancer_lastName || "",
          name: [t.freelancer_firstName, t.freelancer_lastName].filter(Boolean).join(" ").trim() || "Yaar Partner",
          email: t.freelancer_email || "",
          phoneNumber: t.freelancer_phoneNumber || "",
          profile: t.freelancer_profile || "",
        } : null,
      };
    });

    return res.status(200).json({
      result: formattedResult,
      total: Number(total),
      metrics: {
        totalVolume: Number(rawMetrics.totalVolume || 0),
        totalCommission: Number(rawMetrics.totalCommission || 0),
        totalYaarPayouts: Number(rawMetrics.totalYaarPayouts || 0),
        totalRefunds: Number(rawMetrics.totalRefunds || 0),
        totalCount: Number(rawMetrics.totalCount || 0),
        successCount: Number(rawMetrics.successCount || 0),
        pendingCount: Number(rawMetrics.pendingCount || 0),
        failedCount: Number(rawMetrics.failedCount || 0),
        refundedCount: Number(rawMetrics.refundedCount || 0),
      },
    });
  } catch (error) {
    console.error("[adminGetAllPaymentsController] Error:", error);
    return res.status(500).json({ message: error.message });
  }
};


