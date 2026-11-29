-- ============================================================
-- Migration: Enterprise Admin Suite — Multi-Level RBAC
-- Date: 2026-03-31
-- Description:
--   1. Renames old role values to new canonical roles
--   2. Adds `permissions` JSON column for per-admin overrides
--   3. Adds `created_by` to track who created each admin
-- ============================================================

-- Step 1: Migrate existing role values to new names
UPDATE tbl_admin SET role = 'admin'    WHERE role IN ('super_admin', 'admin');
UPDATE tbl_admin SET role = 'manager'  WHERE role = 'moderator';

-- Step 2: Modify role column to new ENUM
ALTER TABLE tbl_admin
  MODIFY COLUMN role ENUM('admin', 'manager', 'executive') NOT NULL DEFAULT 'manager';

-- Step 3: Add permissions JSON column (NULL = use role defaults)
ALTER TABLE tbl_admin
  ADD COLUMN IF NOT EXISTS permissions JSON NULL
    COMMENT 'Granular per-admin permission overrides. NULL = role defaults apply.'
    AFTER role;

-- Step 4: Add created_by for audit trail
ALTER TABLE tbl_admin
  ADD COLUMN IF NOT EXISTS created_by INT NULL
    COMMENT 'admin_id of the admin who created this account'
    AFTER permissions;

-- Done!
-- To verify:
-- DESCRIBE tbl_admin;
-- SELECT admin_id, email, role, permissions, created_by FROM tbl_admin;
