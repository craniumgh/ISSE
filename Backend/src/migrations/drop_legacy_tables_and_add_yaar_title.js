import db from "../config/db.js";

async function runMigration() {
  console.log("Starting DB migration: Adding 'title' to tbl_yaars and dropping legacy tables...");

  try {
    // 1. Check if 'title' column exists in tbl_yaars
    const columns = await db.query("SHOW COLUMNS FROM tbl_yaars LIKE 'title'");
    if (columns.length === 0) {
      await db.query("ALTER TABLE tbl_yaars ADD COLUMN title VARCHAR(255) NULL DEFAULT '' AFTER displayName");
      console.log("[MIGRATION] Added 'title' column to tbl_yaars.");
    } else {
      console.log("[MIGRATION] 'title' column already exists in tbl_yaars.");
    }

    // 2. Temporarily disable foreign keys
    await db.query("SET FOREIGN_KEY_CHECKS = 0");

    const tablesToDrop = [
      "tbl_report_schedules",
      "tbl_job_reviews",
      "tbl_job_applications",
      "tbl_jobs",
      "tbl_service_reviews",
      "tbl_service_schedules",
      "tbl_service_bookings",
      "tbl_services",
      "tbl_promotions",
    ];

    for (const table of tablesToDrop) {
      await db.query(`DROP TABLE IF EXISTS \`${table}\``);
      console.log(`[DROPPED] ${table}`);
    }

    // 3. Re-enable foreign keys
    await db.query("SET FOREIGN_KEY_CHECKS = 1");

    // 4. Show remaining tables
    const remainingTables = await db.query("SHOW TABLES");
    console.log(`\nRemaining Tables (${remainingTables.length}):`);
    for (const row of remainingTables) {
      console.log(`- ${Object.values(row)[0]}`);
    }

    console.log("\nMigration completed successfully!");
    process.exit(0);
  } catch (err) {
    console.error("Migration error:", err);
    try {
      await db.query("SET FOREIGN_KEY_CHECKS = 1");
    } catch (_) {}
    process.exit(1);
  }
}

runMigration();
