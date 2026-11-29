import db from "../config/db.js";
import { normalizeLocale } from "./localization.js";

const LANGUAGE_COLUMN = "language";
let columnsReady = false;

export const getRequestLanguage = (req) => {
  const requested =
    req?.user?.language ||
    req?.freelancer?.language ||
    req?.body?.language ||
    req?.query?.language ||
    req?.query?.lang ||
    req?.headers?.language ||
    req?.headers?.["accept-language"];

  if (typeof requested === "string" && requested.includes(",")) {
    return normalizeLocale(requested.split(",")[0]);
  }

  return normalizeLocale(requested || "en");
};

export const ensureActorLanguageColumns = async () => {
  if (columnsReady) return;

  const employerColumns = await db.query(`SHOW COLUMNS FROM tbl_clients LIKE ?`, [LANGUAGE_COLUMN]);
  if (!employerColumns || employerColumns.length === 0) {
    await db.query(`ALTER TABLE tbl_clients ADD COLUMN language VARCHAR(10) NOT NULL DEFAULT 'en' AFTER fcm`);
  }

  const freelancerColumns = await db.query(`SHOW COLUMNS FROM tbl_yaars LIKE ?`, [LANGUAGE_COLUMN]);
  if (!freelancerColumns || freelancerColumns.length === 0) {
    await db.query(`ALTER TABLE tbl_yaars ADD COLUMN language VARCHAR(10) NOT NULL DEFAULT 'en' AFTER fcm`);
  }

  columnsReady = true;
};

export const updateActorLanguage = async ({ userId, userType, language }) => {
  const normalizedLanguage = normalizeLocale(language);
  await ensureActorLanguageColumns();

  if (String(userType || "").toLowerCase().includes("expert")) {
    await db.query("UPDATE tbl_yaars SET language = ? WHERE _id = ?", [normalizedLanguage, userId]);
    return normalizedLanguage;
  }

  await db.query("UPDATE tbl_clients SET language = ? WHERE _id = ?", [normalizedLanguage, userId]);
  return normalizedLanguage;
};

export const getActorLanguage = async ({ userId, userType }) => {
  await ensureActorLanguageColumns();
  const isFreelancer = String(userType || "").toLowerCase().includes("expert");
  const rows = await db.query(
    isFreelancer ? "SELECT language FROM tbl_yaars WHERE _id = ? LIMIT 1" : "SELECT language FROM tbl_clients WHERE _id = ? LIMIT 1",
    [userId]
  );

  return normalizeLocale(rows?.[0]?.language || "en");
};
