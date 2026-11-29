import { googleSheetsService } from "../services/googleSheetsService.js";

/**
 * Non-blocking Async Queue dispatcher for Marketing Sync (Google Sheets)
 */

export const queueUserRegistrationSync = (userData) => {
  setImmediate(async () => {
    try {
      await googleSheetsService.syncUserRegistration(userData);
    } catch (err) {
      console.error("[MarketingSyncQueue] User registration sync error:", err.message);
    }
  });
};

export const queueUserRegistrationUpdateSync = (userData) => {
  setImmediate(async () => {
    try {
      await googleSheetsService.updateUserRegistration(userData.userId, userData);
    } catch (err) {
      console.error("[MarketingSyncQueue] User registration update sync error:", err.message);
    }
  });
};

export const queueBookingSummarySync = (bookingData) => {
  setImmediate(async () => {
    try {
      await googleSheetsService.syncBookingSummary(bookingData);
    } catch (err) {
      console.error("[MarketingSyncQueue] Booking summary sync error:", err.message);
    }
  });
};
