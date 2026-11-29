import db from '../config/db.js';

async function checkAdminNotifications() {
  const countResult = await db.query("SELECT COUNT(*) as total FROM tbl_admin_notifications");
  console.log("Total notifications:", countResult[0]?.total);

  const notifications = await db.query("SELECT * FROM tbl_admin_notifications ORDER BY created_at DESC LIMIT 10");
  console.log("Sample notifications:");
  console.table(notifications);
  process.exit(0);
}

checkAdminNotifications().catch(console.error);
