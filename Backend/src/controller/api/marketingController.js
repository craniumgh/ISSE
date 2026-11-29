import db from "../../config/db.js";
import crypto from "crypto";
import { googleSheetsService } from "../../services/googleSheetsService.js";

let isSchemaEnsured = false;

const ensureInstallsTable = async () => {
  if (isSchemaEnsured) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS tbl_installs (
      _id CHAR(24) PRIMARY KEY,
      deviceId VARCHAR(255) NOT NULL UNIQUE,
      platform VARCHAR(50) NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_install_created_at (created_at)
    )
  `);
  isSchemaEnsured = true;
};

const generateId = () => crypto.randomBytes(12).toString("hex");

export const trackInstallController = async (req, res) => {
  try {
    await ensureInstallsTable();
    const { deviceId, platform } = req.body;

    if (!deviceId || !platform) {
      return res.status(400).json({ message: "Missing required fields: deviceId, platform" });
    }

    const cleanedPlatform = String(platform).trim().toLowerCase();
    if (!["ios", "android", "web"].includes(cleanedPlatform)) {
      return res.status(400).json({ message: "Invalid platform value. Must be 'ios', 'android' or 'web'" });
    }

    const existing = await db.query("SELECT _id FROM tbl_installs WHERE deviceId = ? LIMIT 1", [deviceId]);
    if (existing && existing.length > 0) {
      return res.status(200).json({ message: "Install already tracked for this device", alreadyTracked: true });
    }

    const _id = generateId();
    await db.query(
      "INSERT INTO tbl_installs (_id, deviceId, platform) VALUES (?, ?, ?)",
      [_id, deviceId, cleanedPlatform]
    );

    return res.status(201).json({ message: "Install tracked successfully", alreadyTracked: false });
  } catch (error) {
    console.error("[MarketingController] trackInstall error:", error.message);
    return res.status(500).json({ message: error.message });
  }
};

export const syncFunnelsManualController = async (req, res) => {
  try {
    await ensureInstallsTable();
    const success = await googleSheetsService.syncFunnelsData();
    if (success) {
      return res.status(200).json({ message: "Funnels data synced successfully" });
    } else {
      return res.status(500).json({ message: "Failed to sync funnels data" });
    }
  } catch (error) {
    console.error("[MarketingController] syncFunnelsManual error:", error.message);
    return res.status(500).json({ message: error.message });
  }
};
