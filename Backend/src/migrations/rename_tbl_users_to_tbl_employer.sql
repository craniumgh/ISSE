-- Canonical rename: employers were previously stored in tbl_users.
-- Run during a maintenance window, after taking a database backup.

RENAME TABLE tbl_users TO tbl_clients;
