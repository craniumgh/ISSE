-- ============================================================
-- Support Chat DB Migration for InstaYaar
-- Matches 24-character ASCII hex user IDs
-- ============================================================

-- 1. Support Conversations (one per user, upsert-friendly)
CREATE TABLE IF NOT EXISTS support_conversations (
  id            INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  user_id       CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_type     ENUM('employer','expert') NOT NULL DEFAULT 'employer',
  status        ENUM('open','pending','active','resolved','closed') NOT NULL DEFAULT 'open',
  created_at    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_type_id (user_type, user_id),
  KEY idx_support_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Support Messages (persist-first, then broadcast)
CREATE TABLE IF NOT EXISTS support_messages (
  id              BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  conversation_id INT UNSIGNED     NOT NULL,
  sender_role     ENUM('user','admin') NOT NULL,
  sender_id        CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL,
  sender_name      VARCHAR(150) NULL,
  message         TEXT             NOT NULL,
  attachments     JSON NULL,
  is_read         TINYINT(1)       NOT NULL DEFAULT 0,
  status          ENUM('sent','delivered','seen') NOT NULL DEFAULT 'sent',
  created_at      DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_conv_id (conversation_id),
  KEY idx_unread  (conversation_id, sender_role, is_read)  -- fast unread count queries
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
