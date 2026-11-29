-- Admin notification inbox used by /admin/notifications APIs.
-- Safe to run repeatedly.

CREATE TABLE IF NOT EXISTS tbl_admin_notifications (
    notification_id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    admin_id INT NULL,
    type VARCHAR(80) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    data JSON NULL,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    read_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_admin_read_created (admin_id, is_read, created_at),
    INDEX idx_global_read_created (is_read, created_at),
    INDEX idx_type_created (type, created_at),
    CONSTRAINT fk_admin_notifications_admin
      FOREIGN KEY (admin_id) REFERENCES tbl_admin(admin_id)
      ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
