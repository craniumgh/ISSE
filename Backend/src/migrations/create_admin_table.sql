-- ============================================
-- Create Admin Table if not exists
-- ============================================
CREATE TABLE IF NOT EXISTS tbl_admin (
    admin_id INT PRIMARY KEY AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'manager', 'executive') NOT NULL DEFAULT 'manager',
    permissions JSON NULL COMMENT 'Granular per-admin permission overrides. NULL = role defaults apply.',
    created_by INT NULL COMMENT 'admin_id of the admin who created this account',
    current_token_hash VARCHAR(255) DEFAULT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    last_login DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
