-- Rename legacy KaamDham role table names to InstaYaar role names.
-- Run during a maintenance window after taking a verified DB backup.

DELIMITER //

DROP PROCEDURE IF EXISTS rename_table_if_present//
CREATE PROCEDURE rename_table_if_present(IN old_table_name VARCHAR(128), IN new_table_name VARCHAR(128))
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = old_table_name
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = new_table_name
  ) THEN
    SET @rename_sql = CONCAT('RENAME TABLE `', old_table_name, '` TO `', new_table_name, '`');
    PREPARE rename_stmt FROM @rename_sql;
    EXECUTE rename_stmt;
    DEALLOCATE PREPARE rename_stmt;
  END IF;
END//

CALL rename_table_if_present('tbl_employer', 'tbl_clients')//
CALL rename_table_if_present('tbl_freelancers', 'tbl_yaars')//
CALL rename_table_if_present('tbl_freelancer_categories', 'tbl_yaar_categories')//
CALL rename_table_if_present('tbl_customer_wallets', 'tbl_client_wallets')//
CALL rename_table_if_present('tbl_customer_wallet_transactions', 'tbl_client_wallet_transactions')//
CALL rename_table_if_present('tbl_customer_refund_requests', 'tbl_client_refund_requests')//

DROP PROCEDURE IF EXISTS rename_table_if_present//

DELIMITER ;
