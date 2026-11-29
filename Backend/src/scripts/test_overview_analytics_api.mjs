import db from "../config/db.js";

async function testOverview() {
  console.log("=== Testing Overview Analytics Computation ===");
  
  const fromDate = "2026-08-11";
  const toDate = "2026-09-10";

  const [clientTotals, yaarTotals, bookingTotals, revenueTotals] = await Promise.all([
    db.query(`SELECT COUNT(*) AS total, SUM(CASE WHEN DATE(created_at) BETWEEN ? AND ? THEN 1 ELSE 0 END) AS in_period FROM tbl_clients`, [fromDate, toDate]),
    db.query(`SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active, SUM(CASE WHEN isVerified = 1 OR isAadharVerified = 1 THEN 1 ELSE 0 END) AS verified FROM tbl_yaars`),
    db.query(`SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed, COALESCE(SUM(amount), 0) AS total_gbv FROM tbl_transactions WHERE type = 'credit'`),
    db.query(`SELECT COALESCE(SUM(amount), 0) AS total_revenue FROM tbl_transactions WHERE status = 'completed' AND type = 'credit'`),
  ]);

  console.log("Clients:", clientTotals[0]);
  console.log("Yaars:", yaarTotals[0]);
  console.log("Bookings:", bookingTotals[0]);
  console.log("Revenue:", revenueTotals[0]);

  const topPerforming = await db.query(`
    SELECT y._id, y.firstName, y.lastName, y.profile, COUNT(b._id) AS completed_bookings, y.averageRating AS rating
    FROM tbl_yaars y
    JOIN tbl_transactions b ON b.freelancerId = y._id AND b.status IN ('completed', 'success', 'paid') AND b.type = 'credit'
    GROUP BY y._id, y.firstName, y.lastName, y.profile, y.averageRating
    ORDER BY completed_bookings DESC
    LIMIT 5
  `);
  console.log("\nTop Performing Yaars:", topPerforming);

  const topCities = await db.query(`
    SELECT city, COUNT(*) as count FROM tbl_yaars WHERE city IS NOT NULL GROUP BY city ORDER BY count DESC LIMIT 8
  `);
  console.log("\nTop Cities by Yaars:", topCities);

  const topActivities = await db.query(`
    SELECT c.name, COUNT(DISTINCT yc.freelancerId) as count
    FROM tbl_categories c
    JOIN tbl_yaar_categories yc ON yc.categoryId = c._id
    GROUP BY c._id, c.name
    ORDER BY count DESC
  `);
  console.log("\nTop Activities by Yaars:", topActivities);

  process.exit(0);
}

testOverview();
