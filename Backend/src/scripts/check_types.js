import db from '../config/db.js';

async function checkTypes() {
  const types = await db.query("SELECT type, COUNT(*) as count FROM tbl_admin_notifications GROUP BY type ORDER BY count DESC");
  console.log("Types in tbl_admin_notifications:");
  console.table(types);
  process.exit(0);
}

checkTypes().catch(console.error);
