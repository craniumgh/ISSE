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
);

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
);
