import db from '../src/config/db.js';

async function setupNotifications() {
  console.log("Setting up Admin Notifications table and indexes...");

  try {
    // 1. Create table tbl_admin_notifications
    await db.query(`
      CREATE TABLE IF NOT EXISTS tbl_admin_notifications (
        notification_id INT AUTO_INCREMENT PRIMARY KEY,
        admin_id INT NULL,
        type VARCHAR(100) DEFAULT 'general',
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        data LONGTEXT NULL,
        is_read TINYINT(1) DEFAULT 0,
        read_at DATETIME NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_admin_notif_read (is_read),
        INDEX idx_admin_notif_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log("✅ Table `tbl_admin_notifications` verified / created!");

    // 2. Insert sample starter notifications for ISSE Global
    const [existingCount] = await db.query("SELECT COUNT(*) as count FROM tbl_admin_notifications");
    if (existingCount[0]?.count === 0) {
      await db.query(`
        INSERT INTO tbl_admin_notifications (type, title, message, data, is_read) VALUES
        ('system', 'Welcome to ISSE Global Admin Portal', 'Your command center is active and ready to receive candidate applications and institutional proposals.', '{"url": "/admin/dashboard"}', 0),
        ('application', 'Cohort Admissions System Live', 'Online candidate application portal is actively connected and processing registrations.', '{"url": "/admin/applications"}', 0)
      `);
      console.log("✅ Sample starter notifications inserted!");
    } else {
      console.log(`ℹ️ Existing notifications found: ${existingCount[0]?.count}`);
    }

    // 3. Verify query
    const [rows] = await db.query("SELECT * FROM tbl_admin_notifications ORDER BY created_at DESC LIMIT 5");
    console.log("\n--- Latest Notifications in Database ---");
    console.log(rows);

    process.exit(0);
  } catch (error) {
    console.error("❌ Failed to setup notifications table:", error);
    process.exit(1);
  }
}

setupNotifications();
