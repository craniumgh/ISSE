import db from "../config/db.js";

const TABLES_TO_CLEAR = [
  // Bookings & Transactions
  "tbl_transactions",
  "tbl_invoices",
  "tbl_reports",
  "tbl_client_reviews",
  "tbl_client_refund_requests",

  // Chats
  "tbl_chat_messages",
  "support_messages",
  "support_conversations",
  "tbl_support_chats",

  // Notifications & Location Tracking
  "tbl_admin_notifications",
  "tbl_user_notifications",
  "tbl_user_location_logs",

  // Wallet history
  "tbl_client_wallet_transactions",
];

async function resetBookingsChatsPayments() {
  console.log("Starting reset of Bookings, Chats, Payments & Invoices...");

  try {
    await db.query("SET FOREIGN_KEY_CHECKS = 0;");

    for (const table of TABLES_TO_CLEAR) {
      try {
        await db.query(`TRUNCATE TABLE \`${table}\`;`);
        console.log(`[CLEARED] ${table}`);
      } catch (err) {
        // Fallback to DELETE if TRUNCATE fails
        try {
          await db.query(`DELETE FROM \`${table}\`;`);
          console.log(`[DELETED] ${table}`);
        } catch (delErr) {
          console.error(`[SKIP/ERROR] Table ${table}:`, delErr.message);
        }
      }
    }

    // Reset customer wallets to 5000 test balance so user can seamlessly create bookings
    try {
      await db.query("UPDATE `tbl_client_wallets` SET `balance` = 5000.00 WHERE 1=1;");
      console.log("[UPDATED] tbl_client_wallets reset to ₹5,000 test balance");
    } catch (wErr) {
      console.log("[NOTE] tbl_client_wallets update notice:", wErr.message);
    }

    await db.query("SET FOREIGN_KEY_CHECKS = 1;");
    console.log("\nReset completed successfully!");

    // Verification
    console.log("\n--- Verification of Cleared Tables ---");
    for (const table of TABLES_TO_CLEAR) {
      try {
        const [res] = await db.query(`SELECT COUNT(*) as count FROM \`${table}\``);
        console.log(`- ${table}: ${res.count} rows`);
      } catch (_) {}
    }

    // Preserved Users Verification
    console.log("\n--- Preserved Accounts ---");
    const [clients] = await db.query("SELECT COUNT(*) as count FROM `tbl_clients`");
    const [yaars] = await db.query("SELECT COUNT(*) as count FROM `tbl_yaars`");
    console.log(`- Clients preserved: ${clients.count}`);
    console.log(`- Yaars preserved: ${yaars.count}`);

    process.exit(0);
  } catch (error) {
    console.error("Reset script failed:", error);
    try {
      await db.query("SET FOREIGN_KEY_CHECKS = 1;");
    } catch (_) {}
    process.exit(1);
  }
}

resetBookingsChatsPayments();
