ALTER TABLE tbl_yaars
  MODIFY status ENUM('active', 'pending', 'inActive', 'suspended', 'hold', 'rejected', 'deleted') DEFAULT 'inActive';

ALTER TABLE tbl_yaars
  ADD COLUMN IF NOT EXISTS adminRejectionReason TEXT NULL AFTER status,
  ADD COLUMN IF NOT EXISTS adminRejectedAt DATETIME NULL AFTER adminRejectionReason;
