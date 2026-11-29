ALTER TABLE tbl_yaars
  ADD COLUMN verification_attempts INT DEFAULT 0,
  ADD COLUMN max_verification_attempts INT DEFAULT 5,
  ADD COLUMN verification_locked_until DATETIME NULL;
