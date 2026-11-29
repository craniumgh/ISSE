-- Persist app language preference for customers and experts.
ALTER TABLE tbl_clients
  ADD COLUMN IF NOT EXISTS language VARCHAR(10) NOT NULL DEFAULT 'en' AFTER fcm;

ALTER TABLE tbl_yaars
  ADD COLUMN IF NOT EXISTS language VARCHAR(10) NOT NULL DEFAULT 'en' AFTER fcm;
