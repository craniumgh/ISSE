-- ============================================================
-- MIGRATION: Additive Table for Server-Side Onboarding State Persistence
-- ============================================================
CREATE TABLE IF NOT EXISTS tbl_user_onboarding_states (
    user_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    role ENUM('client', 'yaar') NOT NULL,
    current_step INT NOT NULL DEFAULT 1,
    completed_steps JSON NOT NULL,
    required_steps JSON NOT NULL,
    is_identity_verified BOOLEAN DEFAULT FALSE,
    is_profile_completed BOOLEAN DEFAULT FALSE,
    is_onboarding_complete BOOLEAN DEFAULT FALSE,
    is_published BOOLEAN DEFAULT FALSE,
    resume_route VARCHAR(100) NOT NULL DEFAULT '/onboarding/identity',
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_onboarding_role (role),
    INDEX idx_onboarding_complete (is_onboarding_complete)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
