-- Upgrade legacy tbl_audit_logs schema while preserving existing rows.
-- Legacy columns (_id, action, details, performedBy) are retained for backward compatibility.

ALTER TABLE tbl_audit_logs
  ADD COLUMN IF NOT EXISTS audit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE FIRST,
  ADD COLUMN IF NOT EXISTS actor_type ENUM('admin','user','system') NOT NULL DEFAULT 'admin' AFTER created_at,
  ADD COLUMN IF NOT EXISTS actor_id INT UNSIGNED NULL AFTER actor_type,
  ADD COLUMN IF NOT EXISTS actor_name VARCHAR(150) DEFAULT NULL AFTER actor_id,
  ADD COLUMN IF NOT EXISTS actor_role VARCHAR(50) DEFAULT NULL AFTER actor_name,
  ADD COLUMN IF NOT EXISTS action_category ENUM(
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
  ) NOT NULL DEFAULT 'system' AFTER actor_role,
  ADD COLUMN IF NOT EXISTS action_type VARCHAR(100) NOT NULL DEFAULT 'LEGACY_ACTION' AFTER action_category,
  ADD COLUMN IF NOT EXISTS target_entity VARCHAR(50) DEFAULT NULL AFTER action_type,
  ADD COLUMN IF NOT EXISTS target_id VARCHAR(50) DEFAULT NULL AFTER target_entity,
  ADD COLUMN IF NOT EXISTS target_name VARCHAR(255) DEFAULT NULL AFTER target_id,
  ADD COLUMN IF NOT EXISTS description TEXT DEFAULT NULL AFTER target_name,
  ADD COLUMN IF NOT EXISTS old_value JSON DEFAULT NULL AFTER description,
  ADD COLUMN IF NOT EXISTS new_value JSON DEFAULT NULL AFTER old_value,
  ADD COLUMN IF NOT EXISTS ip_address VARCHAR(45) DEFAULT NULL AFTER new_value,
  ADD COLUMN IF NOT EXISTS user_agent TEXT DEFAULT NULL AFTER ip_address,
  ADD COLUMN IF NOT EXISTS status ENUM('success','failure') NOT NULL DEFAULT 'success' AFTER user_agent,
  ADD COLUMN IF NOT EXISTS error_message TEXT DEFAULT NULL AFTER status,
  ADD COLUMN IF NOT EXISTS metadata JSON DEFAULT NULL AFTER error_message;

UPDATE tbl_audit_logs
SET
  action_type = COALESCE(NULLIF(action, ''), action_type),
  description = COALESCE(description, details),
  actor_name = COALESCE(actor_name, performedBy),
  target_entity = COALESCE(target_entity, 'legacy')
WHERE action IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_actor ON tbl_audit_logs (actor_type, actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON tbl_audit_logs (action_category, action_type);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON tbl_audit_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_status ON tbl_audit_logs (status);
