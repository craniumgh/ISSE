import db from "../config/db.js";

const ensureSettingsTables = async () => {
    await db.query(`
        CREATE TABLE IF NOT EXISTS tbl_system_settings (
            setting_id INT PRIMARY KEY AUTO_INCREMENT,
            setting_key VARCHAR(100) UNIQUE NOT NULL,
            setting_value TEXT,
            setting_type VARCHAR(30) DEFAULT 'string',
            description TEXT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_key (setting_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS tbl_app_version_history (
            history_id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
            android_latest_version VARCHAR(50) NOT NULL DEFAULT '',
            android_min_version VARCHAR(50) NOT NULL DEFAULT '',
            ios_latest_version VARCHAR(50) NOT NULL DEFAULT '',
            ios_min_version VARCHAR(50) NOT NULL DEFAULT '',
            is_force_update_enabled TINYINT(1) NOT NULL DEFAULT 0,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_created_at (created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await db.query(
        `INSERT INTO tbl_system_settings (setting_key, setting_value, setting_type, description)
         VALUES
            ('default_platform_commission_percent', '10', 'number', 'Default platform commission percentage for expert activation and payouts'),
            ('client_platform_fee', '49', 'number', 'Flat platform fee charged to Clients at the time of booking'),
            ('is_manual_search_enabled', '1', 'boolean', 'Global toggle for manual search feature'),
            ('android_latest_version', '', 'string', 'Latest Android app version available in store'),
            ('android_min_version', '', 'string', 'Minimum Android app version allowed to use the app'),
            ('ios_latest_version', '', 'string', 'Latest iOS app version available in store'),
            ('ios_min_version', '', 'string', 'Minimum iOS app version allowed to use the app'),
            ('play_store_url', '', 'string', 'Public Play Store URL for the Android app'),
            ('app_store_url', '', 'string', 'Public App Store URL for the iOS app'),
            ('is_force_update_enabled', '0', 'boolean', 'Global force update enforcement toggle')
         ON DUPLICATE KEY UPDATE setting_key = VALUES(setting_key)`
    );
};

export default {
    /**
     * Get a setting value by key
     * @param {string} key 
     */
    get_setting: async (key) => {
        try {
            await ensureSettingsTables();
            const result = await db.query(
                "SELECT setting_value FROM tbl_system_settings WHERE setting_key = ?",
                [key]
            );
            return result[0]?.setting_value || null;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Get all system settings
     */
    fetch_all_settings: async () => {
        try {
            await ensureSettingsTables();
            return await db.query("SELECT * FROM tbl_system_settings ORDER BY setting_key ASC");
        } catch (error) {
            throw error;
        }
    },

    /**
     * Update a setting value
     * @param {string} key 
     * @param {string} value 
     */
    update_setting: async (key, value) => {
        try {
            await ensureSettingsTables();
            const result = await db.query(
                "INSERT INTO tbl_system_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?",
                [key, value, value]
            );

            return result;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Check if manual search is enabled
     */
    is_manual_search_enabled: async () => {
        try {
            await ensureSettingsTables();
            const result = await db.query(
                "SELECT setting_value FROM tbl_system_settings WHERE setting_key = 'is_manual_search_enabled'"
            );
            // Return true if '1', false otherwise
            return result[0]?.setting_value === '1';
        } catch (error) {
            throw error;
        }
    },

    /**
     * Get multiple settings by keys
     * @param {string[]} keys 
     */
    get_settings_by_keys: async (keys) => {
        try {
            await ensureSettingsTables();
            if (!keys || keys.length === 0) return {};
            const result = await db.query(
                "SELECT setting_key, setting_value FROM tbl_system_settings WHERE setting_key IN (?)",
                [keys]
            );
            const settings = {};
            result.forEach(row => {
                settings[row.setting_key] = row.setting_value;
            });
            return settings;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Fetch the history of app version updates
     * @param {number} limit 
     */
    fetch_version_history: async (limit = 20) => {
        try {
            await ensureSettingsTables();
            return await db.query(
                "SELECT * FROM tbl_app_version_history ORDER BY created_at DESC LIMIT ?",
                [limit]
            );
        } catch (error) {
            throw error;
        }
    },

    /**
     * Create a new history record for app version update
     * @param {object} data 
     */
    create_version_history: async (data) => {
        try {
            await ensureSettingsTables();
            const sql = `
                INSERT INTO tbl_app_version_history 
                (android_latest_version, android_min_version, ios_latest_version, ios_min_version, is_force_update_enabled)
                VALUES (?, ?, ?, ?, ?)
            `;
            const params = [
                data.android_latest_version,
                data.android_min_version,
                data.ios_latest_version,
                data.ios_min_version,
                data.is_force_update_enabled ? 1 : 0
            ];
            return await db.query(sql, params);
        } catch (error) {
            throw error;
        }
    }
};
