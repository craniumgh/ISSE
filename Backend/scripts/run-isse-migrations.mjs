import db from "../src/config/db.js";

export async function runISSEMigrations() {
  console.log("🚀 Starting ISSE Database Migrations...");

  try {
    // 1. Applications Table
    await db.query(`
      CREATE TABLE IF NOT EXISTS isse_applications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        reference_id VARCHAR(50) NOT NULL UNIQUE,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        country VARCHAR(100) NOT NULL,
        city VARCHAR(100) NULL,
        gender VARCHAR(50) NULL,
        selected_program VARCHAR(150) NOT NULL,
        selected_course VARCHAR(150) NOT NULL,
        learning_mode VARCHAR(100) NOT NULL,
        experience_level VARCHAR(100) NULL,
        highest_education VARCHAR(100) NULL,
        current_status VARCHAR(100) NULL,
        motivation TEXT NOT NULL,
        status ENUM('pending', 'under_review', 'approved', 'rejected', 'completed') DEFAULT 'pending',
        admin_notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_status (status),
        INDEX idx_email (email),
        INDEX idx_reference (reference_id),
        INDEX idx_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("✅ isse_applications table verified/created");

    // 2. Partnerships Table
    await db.query(`
      CREATE TABLE IF NOT EXISTS isse_partnerships (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        email VARCHAR(150) NOT NULL,
        organization VARCHAR(200) NOT NULL,
        interest_area VARCHAR(150) NOT NULL,
        message TEXT NOT NULL,
        status ENUM('new', 'contacted', 'in_discussion', 'partnered', 'closed') DEFAULT 'new',
        admin_notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_status (status),
        INDEX idx_email (email),
        INDEX idx_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("✅ isse_partnerships table verified/created");

    // 3. Contacts Table
    await db.query(`
      CREATE TABLE IF NOT EXISTS isse_contacts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL,
        inquiry_type VARCHAR(100) NOT NULL,
        message TEXT NOT NULL,
        status ENUM('new', 'in_progress', 'resolved', 'archived') DEFAULT 'new',
        admin_notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_status (status),
        INDEX idx_email (email),
        INDEX idx_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("✅ isse_contacts table verified/created");

    // 4. Newsletters Table
    await db.query(`
      CREATE TABLE IF NOT EXISTS isse_newsletters (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(150) NOT NULL UNIQUE,
        status ENUM('subscribed', 'unsubscribed') DEFAULT 'subscribed',
        source VARCHAR(100) DEFAULT 'website_footer',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_email (email)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("✅ isse_newsletters table verified/created");

    // 5. Settings Table
    await db.query(`
      CREATE TABLE IF NOT EXISTS isse_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        setting_key VARCHAR(100) NOT NULL UNIQUE,
        setting_value TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_key (setting_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("✅ isse_settings table verified/created");

    // Default Seed Settings
    const defaultSettings = [
      { key: "whatsapp_number", value: "14165550199" },
      { key: "whatsapp_default_message", value: "Hello ISSE Global, I would like to inquire about courses and admissions." },
      { key: "contact_email", value: "info@isse-global.org" },
      { key: "support_phone", value: "+1 (416) ISSE-TALK" },
      { key: "headquarters_address", value: "Toronto, Canada" },
      { key: "social_linkedin", value: "https://linkedin.com" },
      { key: "social_twitter", value: "https://twitter.com" },
      { key: "social_instagram", value: "https://instagram.com" },
      { key: "social_facebook", value: "https://facebook.com" },
      { key: "admissions_open", value: "true" }
    ];

    for (const setting of defaultSettings) {
      await db.query(
        `INSERT INTO isse_settings (setting_key, setting_value)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE setting_value = IF(setting_value IS NULL OR setting_value = '', VALUES(setting_value), setting_value)`,
        [setting.key, setting.value]
      );
    }
    console.log("✅ Default ISSE settings seeded successfully");

    console.log("🎉 All ISSE Migrations Completed Successfully!");
  } catch (err) {
    console.error("❌ Migration Error:", err);
    throw err;
  }
}

// Auto-run if executed directly
if (process.argv[1]?.includes("run-isse-migrations")) {
  runISSEMigrations()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
