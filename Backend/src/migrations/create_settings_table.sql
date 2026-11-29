-- =====================================================
-- SYSTEM SETTINGS TABLE MIGRATION
-- =====================================================
CREATE TABLE IF NOT EXISTS tbl_system_settings (
  setting_id INT AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(100) UNIQUE NOT NULL,
  setting_value TEXT,
  description TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert initial value for Manual Search
INSERT INTO tbl_system_settings (setting_key, setting_value, description) 
VALUES ('is_manual_search_enabled', '1', 'Global toggle for manual search feature (1=Enabled, 0=Disabled)')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
