import db from "../config/db.js";

const TABLES_TO_TRUNCATE = [
  // Chat & Support
  "support_messages",
  "support_conversations",
  "tbl_chat_messages",
  "tbl_support_chats",
  "tbl_contact_enquiries",

  // Location tracking
  "tbl_user_location_logs",

  // Notifications
  "tbl_admin_notifications",
  "tbl_user_notifications",

  // Invoices & Transactions / Wallets
  "tbl_transactions",
  "tbl_invoices",
  "tbl_client_reviews",
  "tbl_client_refund_requests",
  "tbl_client_wallet_transactions",
  "tbl_client_wallets",

  // Yaars & Clients
  "tbl_portfolios",
  "tbl_yaar_categories",
  "tbl_face_verification_attempts",
  "tbl_user_onboarding_states",
  "tbl_user_activity_log",
  "tbl_installs",
  "tbl_yaars",
  "tbl_clients",
];

async function cleanDatabase() {
  console.log("Starting database cleanup...");

  try {
    await db.query("SET FOREIGN_KEY_CHECKS = 0;");

    for (const table of TABLES_TO_TRUNCATE) {
      try {
        await db.query(`TRUNCATE TABLE \`${table}\`;`);
        console.log(`[CLEANED] ${table}`);
      } catch (err) {
        console.error(`[ERROR] Failed to truncate ${table}:`, err.message);
      }
    }

    await db.query("SET FOREIGN_KEY_CHECKS = 1;");
    console.log("Database cleanup completed successfully!");

    // Verify row counts of cleaned tables
    console.log("\n--- Verification of Cleared Tables ---");
    for (const table of TABLES_TO_TRUNCATE) {
      const [res] = await db.query(`SELECT COUNT(*) as count FROM \`${table}\``);
      console.log(`${table}: ${res.count} rows`);
    }

    // Check preserved tables
    console.log("\n--- Preserved System Tables ---");
    const preserved = [
      "tbl_admin",
      "tbl_categories",
      "tbl_settings",
      "tbl_system_settings",
      "tbl_invoice_template_settings",
      "tbl_invoice_template_versions",
    ];
    for (const table of preserved) {
      const [res] = await db.query(`SELECT COUNT(*) as count FROM \`${table}\``);
      console.log(`${table}: ${res.count} rows`);
    }

    process.exit(0);
  } catch (error) {
    console.error("Cleanup failed:", error);
    try {
      await db.query("SET FOREIGN_KEY_CHECKS = 1;");
    } catch (_) {}
    process.exit(1);
  }
}

cleanDatabase();
