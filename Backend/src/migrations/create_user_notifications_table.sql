-- User notification inbox for mobile/web unread counts and notification routing.
CREATE TABLE IF NOT EXISTS tbl_user_notifications (
  notification_id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_type ENUM('Employer', 'Yaar') NOT NULL,
  notification_type VARCHAR(80) NOT NULL DEFAULT 'general',
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  data JSON NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_read_created (user_id, user_type, is_read, created_at),
  INDEX idx_user_created (user_id, user_type, created_at),
  INDEX idx_type_created (notification_type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
