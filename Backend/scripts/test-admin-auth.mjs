import bcrypt from 'bcrypt';
import db from '../src/config/db.js';
import adminModel from '../src/models/admin.js';

async function testAuth() {
  console.log("=========================================");
  console.log("🔐 TESTING ADMIN LOGIN & CHANGE PASSWORD");
  console.log("=========================================");

  const email = "amitcarpenter198@gmail.com";
  const initialPassword = "Amit@123";

  try {
    // 1. Fetch user by email
    const [admin] = await adminModel.fetch_admin_by_email(email);
    if (!admin) {
      throw new Error(`Admin with email ${email} not found in database!`);
    }

    console.log("✅ Found Admin Record:", {
      id: admin.admin_id,
      name: admin.full_name,
      email: admin.email,
      role: admin.role,
      is_active: admin.is_active
    });

    // 2. Verify initial password Amit@123
    const isMatch = await bcrypt.compare(initialPassword, admin.password_hash);
    if (!isMatch) {
      throw new Error("Password does not match!");
    }
    console.log("✅ Password Verification SUCCESS for:", initialPassword);

    // 3. Test Change Password flow (Change to Amit@456 and back to Amit@123)
    const testNewPassword = "Amit@456";
    const hashedNew = await bcrypt.hash(testNewPassword, 10);
    await adminModel.update_admin_password(admin.admin_id, hashedNew);

    const [adminAfterChange] = await adminModel.fetch_admin_by_email(email);
    const isNewMatch = await bcrypt.compare(testNewPassword, adminAfterChange.password_hash);
    if (!isNewMatch) throw new Error("New password verification failed!");
    console.log("✅ Change Password SUCCESS: Password changed to", testNewPassword);

    // Revert back to Amit@123 as requested by user
    const hashedOriginal = await bcrypt.hash(initialPassword, 10);
    await adminModel.update_admin_password(admin.admin_id, hashedOriginal);
    console.log("✅ Reset back to requested active password:", initialPassword);

    console.log("\n=========================================");
    console.log("🎉 ALL ADMIN AUTH & PASSWORD TESTS PASSED!");
    console.log("=========================================");
    process.exit(0);
  } catch (err) {
    console.error("❌ Test Failed:", err);
    process.exit(1);
  }
}

testAuth();
