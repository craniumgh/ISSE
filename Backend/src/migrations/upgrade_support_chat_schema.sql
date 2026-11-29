-- Upgrade legacy support chat tables to match Admin + Mobile support chat contracts.
ALTER TABLE support_conversations
  ADD COLUMN IF NOT EXISTS user_type ENUM('employer','expert') NOT NULL DEFAULT 'employer' AFTER user_id;

ALTER TABLE support_conversations
  MODIFY COLUMN user_type ENUM('employer','user','freelancer','expert') NOT NULL DEFAULT 'employer';

UPDATE support_conversations
SET user_type = 'employer'
WHERE user_type = 'user';

UPDATE support_conversations
SET user_type = 'expert'
WHERE user_type = 'freelancer';

ALTER TABLE support_conversations
  MODIFY COLUMN user_type ENUM('employer','expert') NOT NULL DEFAULT 'employer';

ALTER TABLE support_conversations
  MODIFY COLUMN status ENUM('open','pending','active','resolved','closed') NOT NULL DEFAULT 'open';

SET @drop_uq_user_id = (
  SELECT IF(
    COUNT(*) > 0,
    'ALTER TABLE support_conversations DROP INDEX uq_user_id',
    'SELECT 1'
  )
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'support_conversations'
    AND index_name = 'uq_user_id'
);
PREPARE stmt FROM @drop_uq_user_id;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @add_uq_user_type_id = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE support_conversations ADD UNIQUE KEY uq_user_type_id (user_type, user_id)',
    'SELECT 1'
  )
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'support_conversations'
    AND index_name = 'uq_user_type_id'
);
PREPARE stmt FROM @add_uq_user_type_id;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @add_support_status_index = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE support_conversations ADD INDEX idx_support_status (status)',
    'SELECT 1'
  )
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'support_conversations'
    AND index_name = 'idx_support_status'
);
PREPARE stmt FROM @add_support_status_index;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE support_messages
  ADD COLUMN IF NOT EXISTS sender_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER sender_role,
  ADD COLUMN IF NOT EXISTS sender_name VARCHAR(150) NULL AFTER sender_id,
  ADD COLUMN IF NOT EXISTS attachments JSON NULL AFTER message,
  ADD COLUMN IF NOT EXISTS status ENUM('sent','delivered','seen') NOT NULL DEFAULT 'sent' AFTER is_read;
