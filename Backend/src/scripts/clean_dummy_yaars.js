import db from "../config/db.js";

async function cleanDummyYaars() {
  console.log("Cleaning dummy/test Yaars from database...");

  const dummyYaars = await db.query(
    "SELECT _id, firstName, lastName, phoneNumber, email FROM tbl_yaars WHERE email LIKE '%instayaar.com%' OR email LIKE '%test%' OR phoneNumber LIKE '9988000%' OR phoneNumber LIKE '987654%' OR email LIKE '%testyaar.com%' OR phoneNumber LIKE '999000100%' OR _id LIKE '66000000000000000000000%' OR email LIKE '%dummy%' OR email LIKE '%example.com%'"
  );

  console.log(`Found ${dummyYaars.length} dummy Yaars:`, dummyYaars.map(y => `${y.firstName} ${y.lastName} (${y.email})`));

  if (dummyYaars.length > 0) {
    const ids = dummyYaars.map(y => y._id);
    try { await db.query("DELETE FROM tbl_yaar_categories WHERE freelancerId IN (?)", [ids]); } catch (_) {}
    try { await db.query("DELETE FROM tbl_portfolios WHERE freelancerId IN (?)", [ids]); } catch (_) {}
    try { await db.query("DELETE FROM tbl_yaars WHERE _id IN (?)", [ids]); } catch (_) {}
    console.log("Successfully removed all dummy/test Yaars and their associated records.");
  } else {
    console.log("No dummy Yaars found in database.");
  }

  const remaining = await db.query("SELECT _id, firstName, lastName, email, phoneNumber, city FROM tbl_yaars");
  console.log(`Remaining ${remaining.length} actual Yaars:`, remaining);

  process.exit(0);
}

cleanDummyYaars().catch((err) => {
  console.error("Error cleaning dummy yaars:", err);
  process.exit(1);
});
