import db from '../config/db.js';

async function updatePendingToConfirmed() {
  const result = await db.query(
    "UPDATE tbl_transactions SET bookingStatus = 'confirmed' WHERE status = 'completed' AND (bookingStatus = 'pending' OR bookingStatus IS NULL)"
  );
  console.log("Updated transactions to confirmed:", result);
  process.exit(0);
}

updatePendingToConfirmed().catch(console.error);
