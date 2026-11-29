import cron from "node-cron";
import crypto from "crypto";
import db from "../config/db.js";
import { getCachedSocketId } from "./cacheService.js";
import { creditClientWallet, ensureClientWalletSchema } from "./customerWalletService.js";
import { UserNotificationService } from "./notificationService.js";
import { getGlobalSocketIO } from "./socketManager.js";
import { queueInvoiceGeneration } from "./invoiceService.js";

let transactionDisputeSchemaReady = null;

const ensureTransactionDisputeSchema = async () => {
    if (transactionDisputeSchemaReady) return transactionDisputeSchemaReady;
    transactionDisputeSchemaReady = (async () => {
        const columns = await db.query("SHOW COLUMNS FROM tbl_transactions");
        const existingColumns = new Set((columns || []).map((column) => column.Field));
        if (!existingColumns.has("disputeStatus")) {
            await db.query("ALTER TABLE tbl_transactions ADD COLUMN disputeStatus ENUM('none','open','under_review','resolved','rejected') DEFAULT 'none' AFTER bookingStatus");
        }
    })().catch((error) => {
        transactionDisputeSchemaReady = null;
        throw error;
    });
    return transactionDisputeSchemaReady;
};

// ======================= HOURLY ESCROW RELEASE CRON JOB =======================
export const setupEscrowReleaseCron = () => {
    cron.schedule("0 * * * *", async () => {
        try {
            console.log("🪙 Starting automated escrow release check...");
            await ensureTransactionDisputeSchema();
            const now = new Date();
            
            const pendingReleases = await db.query(
                `SELECT * FROM tbl_transactions 
                 WHERE status = 'success' 
                   AND bookingStatus = 'completed' 
                   AND (disputeStatus IS NULL OR disputeStatus = 'none' OR disputeStatus = 'resolved')
                   AND isReleased = FALSE 
                   AND releaseDate <= ?`,
                [now]
            );

            if (!pendingReleases || !pendingReleases.length) {
                console.log("🪙 No funds eligible for release at this time.");
                return;
            }

            console.log(`🪙 Found ${pendingReleases.length} transactions for release.`);

            for (const transaction of pendingReleases) {
                await db.query("START TRANSACTION");
                
                try {
                    const experts = await db.query(
                        `SELECT * FROM tbl_yaars WHERE _id = ? FOR UPDATE`,
                        [transaction.freelancerId]
                    );
                    const expert = experts[0];
                    if (!expert) {
                        throw new Error(`Yaar ${transaction.freelancerId} not found`);
                    }

                    const grossAmount = Number(transaction.amount || 0);
                    const netAmount = Number(transaction.freelancerAmount || 0);

                    // Move funds from escrow to main wallet
                    await db.query(
                        `UPDATE tbl_yaars 
                         SET escrowWallet = escrowWallet - ?, 
                             wallet = wallet + ? 
                         WHERE _id = ?`,
                        [grossAmount, netAmount, transaction.freelancerId]
                    );

                    // Mark transaction as released
                    await db.query(
                        `UPDATE tbl_transactions SET isReleased = TRUE WHERE _id = ?`,
                        [transaction._id]
                    );

                    await db.query("COMMIT");
                    console.log(`✅ Released ₹${netAmount} to Yaar ${expert.firstName} (Booking: ${transaction.jobApplicationId})`);
                } catch (err) {
                    await db.query("ROLLBACK");
                    console.error(`❌ Failed to release transaction ${transaction._id}:`, err);
                }
            }
        } catch (error) {
            console.error("❌ Escrow release process failed:", error);
        }
    }, { timezone: "Asia/Kolkata" });

    console.log("✅ Hourly escrow release cron job scheduled");
};

// ======================= 5-MINUTE INSTANT JOBS CLEANUP CRON JOB =======================
export const setupInstantJobsCleanupCron = (app) => {
    // Jobs module deprecated - no-op cron
    console.log("✅ 5-minute instant jobs cleanup cron job scheduled");
};

// ======================= 24-HOUR BOOKING AUTO-CANCEL CRON JOB =======================
export const setupBookingAutoCancelCron = (app) => {
    // Legacy service bookings module deprecated - no-op cron
    console.log("✅ 10-minute service booking auto-cancel cron job scheduled");
};
