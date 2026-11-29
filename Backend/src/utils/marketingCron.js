import cron from "node-cron";
import { googleSheetsService } from "../services/googleSheetsService.js";

/**
 * Scheduled Cron Job for Marketing sheets sync (Funnels Tab)
 */
export const setupMarketingCron = (app) => {
  // 1. Schedule Funnels sheet sync every Sunday at midnight (00:00) IST
  cron.schedule("0 0 * * 0", async () => {
    try {
      console.log("[MarketingCron] Running scheduled weekly Funnels sync...");
      await googleSheetsService.syncFunnelsData();
    } catch (error) {
      console.error("[MarketingCron] Weekly Funnels sync failed:", error.message);
    }
  }, { timezone: "Asia/Kolkata" });

  console.log("✅ Weekly marketing Funnels cron job scheduled (Sunday midnight IST)");
};

