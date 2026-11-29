-- Add current_token_hash to tbl_admin for single-session login
ALTER TABLE tbl_admin ADD COLUMN current_token_hash VARCHAR(255) DEFAULT NULL;
