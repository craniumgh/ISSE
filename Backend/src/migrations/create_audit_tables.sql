-- ============================================================
-- Dhol Platform — Audit Management Reports Migration
-- ============================================================

-- 1. Master audit log table — append-only (no UPDATE/DELETE allowed)
CREATE TABLE IF NOT EXISTS tbl_audit_logs (
  audit_id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_type      ENUM('admin', 'user', 'system') NOT NULL DEFAULT 'admin',
  actor_id        INT UNSIGNED NOT NULL,
  actor_name      VARCHAR(150) DEFAULT NULL,
  actor_role      VARCHAR(50) DEFAULT NULL,           -- super_admin | manager | executive | user
  action_category ENUM(
    'user_management',
    'subscription',
    'match_management',
    'document_verification',
    'report_management',
    'auth',
    'settings',
    'promo_code',
    'faq',
    'mcq',
    'system'
  ) NOT NULL,
  action_type     VARCHAR(100) NOT NULL,              -- e.g. USER_APPROVED, SUBSCRIPTION_CANCELLED
  target_entity   VARCHAR(50) DEFAULT NULL,           -- 'user' | 'subscription' | 'match' | etc.
  target_id       VARCHAR(50) DEFAULT NULL,
  target_name     VARCHAR(255) DEFAULT NULL,
  description     TEXT DEFAULT NULL,
  old_value       JSON DEFAULT NULL,                  -- state before change
  new_value       JSON DEFAULT NULL,                  -- state after change
  ip_address      VARCHAR(45) DEFAULT NULL,
  user_agent      TEXT DEFAULT NULL,
  status          ENUM('success', 'failure') NOT NULL DEFAULT 'success',
  error_message   TEXT DEFAULT NULL,
  metadata        JSON DEFAULT NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  INDEX idx_actor         (actor_type, actor_id),
  INDEX idx_action        (action_category, action_type),
  INDEX idx_target        (target_entity, target_id(20)),
  INDEX idx_created_at    (created_at),
  INDEX idx_status        (status),
  INDEX idx_actor_role    (actor_role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Security events — login attempts, suspicious activity, lockouts
CREATE TABLE IF NOT EXISTS tbl_security_events (
  event_id       BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_type     ENUM(
    'login_success',
    'login_failure',
    'logout',
    'password_reset',
    'otp_sent',
    'otp_verified',
    'account_locked',
    'suspicious_ip',
    'token_expired',
    'unauthorized_access'
  ) NOT NULL,
  actor_type     ENUM('admin', 'user') NOT NULL,
  actor_id       INT UNSIGNED DEFAULT NULL,
  actor_name     VARCHAR(150) DEFAULT NULL,
  ip_address     VARCHAR(45) DEFAULT NULL,
  user_agent     TEXT DEFAULT NULL,
  location_data  JSON DEFAULT NULL,
  risk_level     ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'low',
  details        TEXT DEFAULT NULL,
  resolved       TINYINT(1) NOT NULL DEFAULT 0,
  resolved_by    INT UNSIGNED DEFAULT NULL,
  resolved_at    TIMESTAMP DEFAULT NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  INDEX idx_actor     (actor_type, actor_id),
  INDEX idx_event     (event_type),
  INDEX idx_risk      (risk_level),
  INDEX idx_resolved  (resolved),
  INDEX idx_created   (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Scheduled report jobs
CREATE TABLE IF NOT EXISTS tbl_report_schedules (
  schedule_id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  schedule_name  VARCHAR(100) NOT NULL,
  report_type    VARCHAR(100) NOT NULL,               -- 'audit_logs' | 'platform_report' | 'security_events'
  frequency      ENUM('daily', 'weekly', 'monthly') NOT NULL,
  filters        JSON DEFAULT NULL,
  recipients     JSON DEFAULT NULL,                  -- array of admin emails
  format         ENUM('csv', 'pdf') NOT NULL DEFAULT 'csv',
  last_run_at    TIMESTAMP DEFAULT NULL,
  next_run_at    TIMESTAMP DEFAULT NULL,
  created_by     INT UNSIGNED NOT NULL,
  is_active      TINYINT(1) NOT NULL DEFAULT 1,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_frequency   (frequency, is_active),
  INDEX idx_next_run    (next_run_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Ensure tbl_user_activity_log exists (may already exist)
-- ============================================================
CREATE TABLE IF NOT EXISTS tbl_user_activity_log (
  log_id       BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL,
  activity     VARCHAR(100) NOT NULL,
  details      JSON DEFAULT NULL,
  ip_address   VARCHAR(45) DEFAULT NULL,
  user_agent   TEXT DEFAULT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  INDEX idx_user      (user_id),
  INDEX idx_activity  (activity),
  INDEX idx_created   (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
