// Seed ISSE Global Site & Social Settings
import { isseModel } from '../src/models/isseModel.js';

async function seedSettings() {
  console.log("Seeding ISSE Global settings into database...");

  const defaultSettings = {
    whatsapp_number: "+919876543210",
    whatsapp_default_message: "Hello ISSE Global, I would like to inquire about upcoming cohort admissions and certification programs.",
    contact_email: "info@isse-global.org",
    support_phone: "+91 11 4567 8900",
    headquarters_address: "ISSE Global Secretariat & Innovation Center, Knowledge Corridor, New Delhi NCR, India (International Desk: Toronto, Canada)",
    social_linkedin: "https://www.linkedin.com/company/isse-global",
    social_twitter: "https://twitter.com/ISSE_Global",
    social_instagram: "https://www.instagram.com/isse_global",
    social_facebook: "https://www.facebook.com/isseglobal",
    social_youtube: "https://www.youtube.com/@isseglobal",
    admissions_open: "true"
  };

  try {
    await isseModel.updateSettings(defaultSettings);
    console.log("✅ Successfully seeded ISSE Global settings!");

    const current = await isseModel.getSettings();
    console.log("\n--- Current Live Database Settings ---");
    console.log(JSON.stringify(current, null, 2));
    process.exit(0);
  } catch (error) {
    console.error("❌ Failed to seed settings:", error);
    process.exit(1);
  }
}

seedSettings();
