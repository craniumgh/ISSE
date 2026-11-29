import crypto from "crypto";
import db from "../config/db.js";

const roundCurrency = (value) => {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
};

const generateId = () => crypto.randomBytes(12).toString("hex");

export const ensureClientWalletSchema = async (queryable = db) => {
  await queryable.query(`
    CREATE TABLE IF NOT EXISTS tbl_client_wallets (
      _id CHAR(24) PRIMARY KEY,
      userId CHAR(24) NOT NULL,
      balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      currency CHAR(3) NOT NULL DEFAULT 'INR',
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_customer_wallet_user (userId),
      INDEX idx_customer_wallet_status (status)
    )
  `);

  await queryable.query(`
    CREATE TABLE IF NOT EXISTS tbl_client_wallet_transactions (
      _id CHAR(24) PRIMARY KEY,
      walletId CHAR(24) NOT NULL,
      userId CHAR(24) NOT NULL,
      type VARCHAR(20) NOT NULL,
      sourceType VARCHAR(40) NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      balanceBefore DECIMAL(12,2) NOT NULL,
      balanceAfter DECIMAL(12,2) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'completed',
      bookingId CHAR(24) NULL,
      jobApplicationId CHAR(24) NULL,
      refundRequestId CHAR(24) NULL,
      platformTransactionId CHAR(24) NULL,
      idempotencyKey VARCHAR(160) NOT NULL,
      description VARCHAR(255) NULL,
      metadata JSON NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_customer_wallet_idempotency (idempotencyKey),
      INDEX idx_customer_wallet_user_created (userId, created_at),
      INDEX idx_customer_wallet_booking (bookingId),
      INDEX idx_customer_wallet_refund (refundRequestId)
    )
  `);
};

export const getOrCreateClientWallet = async (userId, queryable = db, { lock = false } = {}) => {
  if (!userId) throw new Error("Client id is required for wallet");

  await ensureClientWalletSchema(queryable);
  const existing = await queryable.query(
    `SELECT * FROM tbl_client_wallets WHERE userId = ? ${lock ? "FOR UPDATE" : ""}`,
    [userId]
  );
  if (existing?.length) return existing[0];

  const walletId = generateId();
  try {
    await queryable.query(
      "INSERT INTO tbl_client_wallets (_id, userId, balance) VALUES (?, ?, 0.00)",
      [walletId, userId]
    );
  } catch (error) {
    if (!String(error?.message || "").toLowerCase().includes("duplicate")) {
      throw error;
    }
  }

  const rows = await queryable.query(
    `SELECT * FROM tbl_client_wallets WHERE userId = ? ${lock ? "FOR UPDATE" : ""}`,
    [userId]
  );
  return rows[0];
};

const insertWalletLedger = async ({
  queryable,
  wallet,
  type,
  sourceType,
  amount,
  balanceBefore,
  balanceAfter,
  bookingId = null,
  jobApplicationId = null,
  refundRequestId = null,
  platformTransactionId = null,
  idempotencyKey,
  description = null,
  metadata = null,
}) => {
  const txId = generateId();
  await queryable.query(
    `INSERT INTO tbl_client_wallet_transactions
     (_id, walletId, userId, type, sourceType, amount, balanceBefore, balanceAfter, status,
      bookingId, jobApplicationId, refundRequestId, platformTransactionId, idempotencyKey, description, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?)`,
    [
      txId,
      wallet._id,
      wallet.userId,
      type,
      sourceType,
      amount,
      balanceBefore,
      balanceAfter,
      bookingId,
      jobApplicationId,
      refundRequestId,
      platformTransactionId,
      idempotencyKey,
      description,
      metadata ? JSON.stringify(metadata) : null,
    ]
  );
  return txId;
};

export const creditClientWallet = async ({
  userId,
  amount,
  sourceType = "manual_credit",
  bookingId = null,
  jobApplicationId = null,
  refundRequestId = null,
  platformTransactionId = null,
  idempotencyKey,
  description = null,
  metadata = null,
}, queryable = db) => {
  const creditAmount = roundCurrency(amount);
  if (!userId) throw new Error("Client id is required for wallet credit");
  if (!Number.isFinite(creditAmount) || creditAmount <= 0) {
    throw new Error("Wallet credit amount must be greater than zero");
  }
  if (!idempotencyKey) throw new Error("Wallet credit idempotency key is required");

  const existing = await queryable.query(
    "SELECT * FROM tbl_client_wallet_transactions WHERE idempotencyKey = ? LIMIT 1",
    [idempotencyKey]
  );
  if (existing?.length) return existing[0];

  const wallet = await getOrCreateClientWallet(userId, queryable, { lock: true });
  const balanceBefore = roundCurrency(wallet.balance);
  const balanceAfter = roundCurrency(balanceBefore + creditAmount);

  const walletTxId = await insertWalletLedger({
    queryable,
    wallet,
    type: "credit",
    sourceType,
    amount: creditAmount,
    balanceBefore,
    balanceAfter,
    bookingId,
    jobApplicationId,
    refundRequestId,
    platformTransactionId,
    idempotencyKey,
    description,
    metadata,
  });

  await queryable.query(
    "UPDATE tbl_client_wallets SET balance = ? WHERE _id = ?",
    [balanceAfter, wallet._id]
  );

  return {
    _id: walletTxId,
    walletId: wallet._id,
    userId,
    type: "credit",
    sourceType,
    amount: creditAmount,
    balanceBefore,
    balanceAfter,
    idempotencyKey,
  };
};

export const debitClientWallet = async ({
  userId,
  amount,
  sourceType = "booking_payment",
  bookingId = null,
  jobApplicationId = null,
  platformTransactionId = null,
  idempotencyKey,
  description = null,
  metadata = null,
}, queryable = db) => {
  const debitAmount = roundCurrency(amount);
  if (!userId) throw new Error("Client id is required for wallet debit");
  if (!Number.isFinite(debitAmount) || debitAmount <= 0) {
    throw new Error("Wallet debit amount must be greater than zero");
  }
  if (!idempotencyKey) throw new Error("Wallet debit idempotency key is required");

  const existing = await queryable.query(
    "SELECT * FROM tbl_client_wallet_transactions WHERE idempotencyKey = ? LIMIT 1",
    [idempotencyKey]
  );
  if (existing?.length) return existing[0];

  const wallet = await getOrCreateClientWallet(userId, queryable, { lock: true });
  const balanceBefore = roundCurrency(wallet.balance);
  if (balanceBefore < debitAmount) {
    const error = new Error("Insufficient wallet balance");
    error.code = "INSUFFICIENT_WALLET_BALANCE";
    throw error;
  }

  const balanceAfter = roundCurrency(balanceBefore - debitAmount);
  const walletTxId = await insertWalletLedger({
    queryable,
    wallet,
    type: "debit",
    sourceType,
    amount: debitAmount,
    balanceBefore,
    balanceAfter,
    bookingId,
    jobApplicationId,
    platformTransactionId,
    idempotencyKey,
    description,
    metadata,
  });

  await queryable.query(
    "UPDATE tbl_client_wallets SET balance = ? WHERE _id = ?",
    [balanceAfter, wallet._id]
  );

  return {
    _id: walletTxId,
    walletId: wallet._id,
    userId,
    type: "debit",
    sourceType,
    amount: debitAmount,
    balanceBefore,
    balanceAfter,
    idempotencyKey,
  };
};

export const getClientWalletSummary = async (userId) => {
  const wallet = await getOrCreateClientWallet(userId);
  return {
    walletId: wallet._id,
    userId: wallet.userId,
    balance: roundCurrency(wallet.balance),
    currency: wallet.currency || "INR",
    status: wallet.status || "active",
    minWithdrawalAmount: 100,
    maxWithdrawalAmount: 50000,
  };
};

export const listClientWalletTransactions = async (userId, { limit = 20, offset = 0 } = {}) => {
  await ensureClientWalletSchema();
  const safeLimit = Math.min(Number(limit) || 20, 100);
  const safeOffset = Number(offset) || 0;
  const rows = await db.query(
    `SELECT *
     FROM tbl_client_wallet_transactions
     WHERE userId = ?
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [userId, safeLimit, safeOffset]
  );
  const totalRows = await db.query(
    "SELECT COUNT(*) AS total FROM tbl_client_wallet_transactions WHERE userId = ?",
    [userId]
  );

  return {
    result: rows.map((row) => ({
      ...row,
      amount: roundCurrency(row.amount),
      balanceBefore: roundCurrency(row.balanceBefore),
      balanceAfter: roundCurrency(row.balanceAfter),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    total: Number(totalRows?.[0]?.total || 0),
  };
};

export const debitWallet = debitClientWallet;
export const creditWallet = creditClientWallet;

