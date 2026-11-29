import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const dumpPath = path.resolve(scriptDirectory, "../../isse_db.sql");
const databaseName = process.env.ISSE_DATABASE_NAME || "isse_db";
const resumePartial = process.argv.includes("--resume-partial");
dotenv.config({ path: path.resolve(scriptDirectory, "../.env") });

if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) {
  throw new Error("ISSE_DATABASE_NAME must contain only letters, numbers, and underscores.");
}

const dump = await fs.readFile(dumpPath, "utf8");
const compatibleDump = dump.replaceAll("utf8mb4_0900_ai_ci", "utf8mb4_unicode_ci");
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  charset: "utf8mb4",
  multipleStatements: true,
});

try {
  const [existing] = await connection.query(
    "SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = ?",
    [databaseName]
  );
  if (existing.length && !resumePartial) {
    throw new Error(`Database '${databaseName}' already exists; refusing to import over existing data.`);
  }

  if (resumePartial && !existing.length) {
    throw new Error(`Database '${databaseName}' does not exist; cannot resume the import.`);
  }

  if (!existing.length) {
    await connection.query(`CREATE DATABASE ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`, [databaseName]);
  }
  await connection.changeUser({ database: databaseName });

  if (resumePartial) {
    const autoIncrementTables = [
      "isse_applications",
      "isse_certificates",
      "isse_contacts",
      "isse_newsletters",
      "isse_partnerships",
      "isse_settings",
      "tbl_admin",
      "tbl_admin_notifications",
    ];
    const placeholders = autoIncrementTables.map(() => "?").join(", ");
    const [tables] = await connection.query(
      `SELECT TABLE_NAME, AUTO_INCREMENT FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (${placeholders}, 'tbl_client_reviews')`,
      [databaseName, ...autoIncrementTables]
    );
    const tableNames = new Set(tables.map(({ TABLE_NAME }) => TABLE_NAME));

    if (tableNames.has("tbl_client_reviews")) {
      const unfinishedTables = autoIncrementTables.filter((name) =>
        !tables.some((table) => table.TABLE_NAME === name && table.AUTO_INCREMENT != null)
      );
      if (unfinishedTables.length) {
        throw new Error(`Import is incomplete; missing tables or auto-increment values: ${unfinishedTables.join(", ")}`);
      }
      console.log(`Import into '${databaseName}' is already complete.`);
    } else {
      if (!tableNames.has("isse_certificates")) {
        throw new Error("Database does not match the expected partial-import state; refusing to modify it.");
      }
      const resumeAt = compatibleDump.indexOf("CREATE TABLE `tbl_client_reviews`");
      if (resumeAt < 0) throw new Error("Could not find the dump resume point.");
      await connection.query(
        "SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT; SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS; SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION; SET NAMES utf8mb4;"
      );
      await connection.query(compatibleDump.slice(resumeAt));
      console.log(`Resumed import into '${databaseName}' successfully.`);
    }
  } else {
    await connection.query(compatibleDump);
    console.log(`Created '${databaseName}' and imported ${path.basename(dumpPath)} successfully.`);
  }
} catch (error) {
  console.error(`Failed to initialize '${databaseName}':`, error.message);
  throw error;
} finally {
  await connection.end();
}