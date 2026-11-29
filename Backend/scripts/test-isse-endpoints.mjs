import db from "../src/config/db.js";
import { isseModel } from "../src/models/isseModel.js";

async function testISSEBackend() {
  console.log("🧪 Testing ISSE Backend Models & DB Queries...");

  // 1. Test Application creation
  const appData = {
    firstName: "Kwame",
    lastName: "Mensah",
    email: "kwame.test@example.org",
    phone: "+233 24 000 0000",
    country: "Ghana",
    city: "Accra",
    gender: "Male",
    selectedProgram: "Global Employability",
    selectedCourse: "global-workplace-communication",
    learningMode: "Online Self-Paced + Mentorship",
    experienceLevel: "Beginner / Intermediate",
    highestEducation: "Bachelor's Degree",
    currentStatus: "Graduate",
    motivation: "Testing end to end application submission for ISSE Global workforce initiative.",
  };

  const newApp = await isseModel.createApplication(appData);
  console.log("✅ Created Application with Ref:", newApp.reference_id);

  // 2. Test Application status update
  const updatedApp = await isseModel.updateApplicationStatus(newApp.id, {
    status: "under_review",
    admin_notes: "Checked prerequisites. Profile verified by admissions team.",
  });
  console.log("✅ Updated Application Status to:", updatedApp.status);

  // 3. Test Partnership creation
  const partner = await isseModel.createPartnership({
    name: "Dr. Elena Rossi",
    email: "elena@manchester-univ.ac.uk",
    org: "Manchester Higher Ed Alliance",
    interest: "Curriculum Development",
    message: "Seeking integration of ISSE soft skill frameworks into technical STEM diplomas.",
  });
  console.log("✅ Created Partnership ID:", partner.id);

  // 4. Test Contact creation
  const contact = await isseModel.createContact({
    firstName: "Samuel",
    lastName: "Adeyemi",
    email: "samuel@example.com",
    inquiryType: "National Office / Government TVET",
    message: "Inquiry regarding TVET co-development in West Africa.",
  });
  console.log("✅ Created Contact Inquiry ID:", contact.id);

  // 5. Test Newsletter
  const sub = await isseModel.subscribeNewsletter("subscriber@example.org", "test_runner");
  console.log("✅ Subscribed Email:", sub.email);

  // 6. Test Settings & Dashboard Stats
  const settings = await isseModel.getSettings();
  console.log("✅ Current Settings:", Object.keys(settings));

  const stats = await isseModel.getDashboardStats();
  console.log("✅ Dashboard Stats:", stats.applications);

  console.log("🎉 ALL ISSE BACKEND TESTS PASSED!");
  process.exit(0);
}

testISSEBackend().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
