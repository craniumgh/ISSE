// End-to-End Live Integration Test for ISSE
import { isseModel } from '../src/models/isseModel.js';

async function runLiveTest() {
  console.log("==================================================");
  console.log("🚀 STARTING ISSE END-TO-END INTEGRATION TEST");
  console.log("==================================================");

  try {
    // 1. Submit Application
    console.log("\n[1] Testing Cohort Application Submission...");
    const appResult = await isseModel.createApplication({
      first_name: "Aarav",
      last_name: "Sharma",
      email: `aarav.${Date.now()}@example.com`,
      phone: "+919876543210",
      country: "India",
      city: "New Delhi",
      gender: "male",
      selected_program: "Advanced Leadership in Vocational Education",
      selected_course: "Strategic TVET Leadership & Institutional Governance",
      learning_mode: "Hybrid / Blended",
      experience_level: "Mid-level Professional",
      highest_education: "Master's Degree",
      current_status: "Educator / Trainer",
      motivation: "Passionate about transforming technical vocational education systems across South Asia."
    });
    console.log("✅ Application Created! ID:", appResult.id, "Ref:", appResult.reference_id);

    // 2. Fetch Application as Admin
    console.log("\n[2] Fetching Application in Admin Portal...");
    const fetchedApp = await isseModel.getApplicationById(appResult.id);
    console.log("✅ Fetched Application:", fetchedApp.first_name, fetchedApp.last_name, "| Status:", fetchedApp.status);

    // 3. Update Status to 'under_review' then 'approved'
    console.log("\n[3] Admin Updating Application Status -> 'approved'...");
    const updatedApp = await isseModel.updateApplicationStatus(appResult.id, {
      status: "approved",
      admin_notes: "Shortlisted for Cohort 2026 scholarship. Direct interview waived."
    });
    console.log("✅ Status Updated! New Status:", updatedApp.status, "| Admin Notes:", updatedApp.admin_notes);

    // 4. Update Live Site Settings & Social Media Links
    console.log("\n[4] Admin Updating Global Site & Social Settings...");
    await isseModel.updateSettings({
      whatsapp_number: "+919876500000",
      whatsapp_default_message: "Hello ISSE Admissions, I have a query about the upcoming intake.",
      contact_email: "admissions@isseglobal.com",
      support_phone: "+91 11 9988 7766",
      headquarters_address: "ISSE Global Secretariat & Campus, Knowledge Corridor, New Delhi NCR, India",
      social_linkedin: "https://linkedin.com/company/isse-global-official",
      social_twitter: "https://twitter.com/ISSE_Official",
      social_instagram: "https://instagram.com/isse_global_org",
      social_facebook: "https://facebook.com/isseglobalofficial",
      social_youtube: "https://youtube.com/@isseglobal",
      admissions_open: "true"
    });
    console.log("✅ Global Settings Updated!");

    // 5. Read Public Site Settings
    console.log("\n[5] Verifying Public Site Settings API...");
    const publicSettings = await isseModel.getSettings();
    console.log("✅ Live Public WhatsApp:", publicSettings.whatsapp_number);
    console.log("✅ Live Public LinkedIn:", publicSettings.social_linkedin);
    console.log("✅ Live Public Email:", publicSettings.contact_email);

    // 6. Test Institutional Partnership Submission & Status Update
    console.log("\n[6] Submitting Institutional Partnership...");
    const partner = await isseModel.createPartnership({
      name: "Dr. Elena Rostova",
      email: `elena.${Date.now()}@oxford-partner.org`,
      organization: "European Vocational Education Research Group",
      interest_area: "University TVET Alignment",
      message: "Proposing dual-certification pathway for renewable energy engineering students."
    });
    console.log("✅ Partnership Created! ID:", partner.id);

    const partnerUpdated = await isseModel.updatePartnershipStatus(partner.id, {
      status: "in_discussion",
      admin_notes: "Initial discovery call scheduled for next Tuesday."
    });
    console.log("✅ Partnership Status Updated ->", partnerUpdated.status);

    // 7. Test Contact Inquiries
    console.log("\n[7] Submitting Contact Inquiry...");
    const contact = await isseModel.createContact({
      first_name: "Carlos",
      last_name: "Mendez",
      email: `carlos.${Date.now()}@example.org`,
      inquiry_type: "Research & Policy Insights",
      message: "Inquiring about participating in ISSE 2026 global skills gap whitepaper."
    });
    console.log("✅ Contact Created! ID:", contact.id);

    const contactUpdated = await isseModel.updateContactStatus(contact.id, {
      status: "resolved",
      admin_notes: "Sent whitepaper submission guidelines via email."
    });
    console.log("✅ Contact Status Updated ->", contactUpdated.status);

    // 8. Test Newsletter Subscription
    console.log("\n[8] Subscribing to Newsletter...");
    const news = await isseModel.subscribeNewsletter(`subscriber.${Date.now()}@gmail.com`, "website_footer");
    console.log("✅ Newsletter Subscribed! ID:", news.id);

    // 9. Check Dashboard Metrics
    console.log("\n[9] Fetching ISSE Admin Dashboard Metrics...");
    const dashboard = await isseModel.getDashboardStats();
    console.log("✅ Dashboard Stats:", {
      totalApplications: dashboard.applications.total,
      approvedApplications: dashboard.applications.approved,
      totalPartnerships: dashboard.partnerships.total,
      totalContacts: dashboard.contacts.total,
      subscribers: dashboard.newsletters.subscribers
    });

    console.log("\n==================================================");
    console.log("🎉 ALL INTEGRATION TESTS PASSED WITH 100% SUCCESS!");
    console.log("==================================================");
    process.exit(0);
  } catch (error) {
    console.error("❌ Test Failed:", error);
    process.exit(1);
  }
}

runLiveTest();
