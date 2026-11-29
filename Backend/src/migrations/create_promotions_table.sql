-- Broadcast push notification history for admin communications.
CREATE TABLE IF NOT EXISTS tbl_promotions (
    promotion_id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(120) NOT NULL,
    body TEXT NOT NULL,
    image_url VARCHAR(500) NULL,
    link_url VARCHAR(500) NULL,
    target_type ENUM('all', 'employers', 'experts') NOT NULL DEFAULT 'all',
    target_count INT UNSIGNED NOT NULL DEFAULT 0,
    sent_count INT UNSIGNED NOT NULL DEFAULT 0,
    failure_count INT UNSIGNED NOT NULL DEFAULT 0,
    sent_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_promotions_target_type (target_type),
    INDEX idx_promotions_created_at (created_at),
    CONSTRAINT fk_promotions_admin
        FOREIGN KEY (sent_by) REFERENCES tbl_admin(admin_id)
        ON DELETE SET NULL
);
