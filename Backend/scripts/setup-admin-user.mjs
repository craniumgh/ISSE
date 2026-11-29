import bcrypt from 'bcrypt';
import db from '../src/config/db.js';

async function setupAdmin() {
  console.log("Setting up Admin table and seeding credentials...");

  try {
    // 1. Create table tbl_admin if not exists
    await db.query(`
      CREATE TABLE IF NOT EXISTS tbl_admin (
        admin_id INT AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(255) DEFAULT 'Amit Carpenter',
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'super_admin',
        permissions TEXT NULL,
        is_active TINYINT(1) DEFAULT 1,
        last_login DATETIME NULL,
        current_token_hash VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_admin_email (email)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log("✅ Table `tbl_admin` verified / created!");

    // 2. Hash password Amit@123
    const email = "amitcarpenter198@gmail.com".toLowerCase();
    const plainPassword = "Amit@123";
    const password_hash = await bcrypt.hash(plainPassword, 10);

    // Full permissions array for super admin
    const fullPermissions = JSON.stringify({
      view_dashboard: true,
      manage_applications: true,
      manage_partnerships: true,
      manage_inquiries: true,
      manage_newsletters: true,
      manage_settings: true,
      view_reports: true,
      manage_admins: true,
      all: true
    });

    // 3. Upsert admin user
    const [existing] = await db.query("SELECT * FROM tbl_admin WHERE email = ?", [email]);

    if (existing && existing.length > 0) {
      await db.query(
        "UPDATE tbl_admin SET password_hash = ?, full_name = 'Amit Carpenter', role = 'super_admin', is_active = 1, permissions = ? WHERE email = ?",
        [password_hash, fullPermissions, email]
      );
      console.log(`✅ Admin user ${email} updated with password ${plainPassword}!`);
    } else {
      await db.query(
        "INSERT INTO tbl_admin (full_name, email, password_hash, role, permissions, is_active) VALUES (?, ?, ?, ?, ?, 1)",
        ['Amit Carpenter', email, password_hash, 'super_admin', fullPermissions]
      );
      console.log(`✅ Admin user ${email} created successfully with password ${plainPassword}!`);
    }

    // 4. Verify login query
    const [verified] = await db.query("SELECT admin_id, full_name, email, role, is_active FROM tbl_admin WHERE email = ?", [email]);
    console.log("\n--- Verified Admin in Database ---");
    console.log(verified[0]);

    process.exit(0);
  } catch (error) {
    console.error("❌ Failed to setup admin user:", error);
    process.exit(1);
  }
}

setupAdmin();
