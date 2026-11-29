import fs from "fs";
import path from "path";
import { google } from "googleapis";
import db from "../config/db.js";

const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_SPREADSHEET_ID || "1qevIe-lntA8_KQdahplUaz2sxeeT4t7XU3-jSfRLjzQ";

class GoogleSheetsService {
  constructor() {
    this.sheets = null;
    this.initialized = false;
    this._initAuth();
  }

  _initAuth() {
    try {
      let auth = null;

      // 1. Check for JSON key file in backend root
      const rootDir = process.cwd();
      const possibleJsonPaths = [
        process.env.GOOGLE_APPLICATION_CREDENTIALS,
        path.join(rootDir, "google-credentials.json"),
        path.join(rootDir, "service-account.json"),
      ].filter(Boolean);

      for (const jsonPath of possibleJsonPaths) {
        if (fs.existsSync(jsonPath)) {
          console.log(`[GoogleSheetsService] Loading Service Account credentials from file: ${jsonPath}`);
          auth = new google.auth.GoogleAuth({
            keyFile: jsonPath,
            scopes: ["https://www.googleapis.com/auth/spreadsheets"],
          });
          break;
        }
      }

      // 2. Fallback to ENV variables
      if (!auth) {
        const serviceEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
        const privateKey = process.env.GOOGLE_PRIVATE_KEY ? process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n") : null;

        if (serviceEmail && privateKey) {
          console.log(`[GoogleSheetsService] Loading Service Account credentials from ENV for: ${serviceEmail}`);
          auth = new google.auth.JWT({
            email: serviceEmail,
            key: privateKey,
            scopes: ["https://www.googleapis.com/auth/spreadsheets"],
          });
        }
      }

      if (!auth) {
        this.initialized = false;
        return;
      }

      this.sheets = google.sheets({ version: "v4", auth });
      this.initialized = true;
      console.log("[GoogleSheetsService] Initialized Google Sheets Client successfully.");
    } catch (error) {
      console.error("[GoogleSheetsService] Auth Initialization Error:", error.message);
      this.initialized = false;
    }
  }

  /**
   * Helper to return unmasked phone numbers to satisfy InstaYaar requirement
   */
  maskPhoneNumber(phone) {
    if (!phone) return "N/A";
    return String(phone).trim();
  }

  /**
   * Helper to retry a promise-returning function with exponential backoff
   */
  async _retryWithBackoff(fn, retries = 3, delay = 1000) {
    try {
      return await fn();
    } catch (error) {
      if (retries <= 0) throw error;
      console.warn(`[GoogleSheetsService] Request failed. Retrying in ${delay}ms... Error: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, delay));
      return this._retryWithBackoff(fn, retries - 1, delay * 2);
    }
  }

  /**
   * Append User Registration details to 'Registrations' sheet
   */
  async syncUserRegistration({ userId, firstName, lastName, phone, email, city, state, source = "App", timestamp }) {
    if (!this.initialized) {
      this._initAuth();
    }
    if (!this.initialized) {
      console.warn("[GoogleSheetsService] Bypassing sync: Google Sheets Auth not configured.");
      return false;
    }

    try {
      const fullName = [firstName, lastName].filter(Boolean).join(" ") || "N/A";
      const unmaskedPhone = this.maskPhoneNumber(phone);
      const formattedDate = new Date(timestamp || Date.now()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

      const values = [[
        userId || "N/A",
        formattedDate,
        fullName,
        unmaskedPhone,
        email || "N/A",
        city || "N/A",
        state || "N/A",
        source,
        "" // Column I: Remarks / Team Comments (left empty for team manual input)
      ]];

      await this._retryWithBackoff(() =>
        this.sheets.spreadsheets.values.append({
          spreadsheetId: SPREADSHEET_ID,
          range: "Registrations!A:I",
          valueInputOption: "USER_ENTERED",
          requestBody: { values },
        })
      );

      console.log(`[GoogleSheetsService] User Registration ${userId} synced successfully.`);
      return true;
    } catch (error) {
      console.error("[GoogleSheetsService] Failed to sync user registration:", error.message);
      return false;
    }
  }

  /**
   * Update User Registration details in 'Registrations' sheet by searching for userId in Column A
   */
  async updateUserRegistration(userId, { firstName, lastName, phone, email, city, state }) {
    if (!this.initialized) {
      this._initAuth();
    }
    if (!this.initialized) {
      console.warn("[GoogleSheetsService] Bypassing sync: Google Sheets Auth not configured.");
      return false;
    }

    try {
      // 1. Fetch Column A values to locate row
      const response = await this._retryWithBackoff(() =>
        this.sheets.spreadsheets.values.get({
          spreadsheetId: SPREADSHEET_ID,
          range: "Registrations!A:A",
        })
      );

      const rows = response.data.values || [];
      let rowIndex = -1;
      for (let i = 0; i < rows.length; i++) {
        if (rows[i][0] === String(userId)) {
          rowIndex = i + 1; // 1-indexed row number
          break;
        }
      }

      if (rowIndex === -1) {
        console.warn(`[GoogleSheetsService] User registration row for ${userId} not found in sheet.`);
        return false;
      }

      // 2. Fetch current row data to keep existing info where fields are undefined
      const rowResponse = await this._retryWithBackoff(() =>
        this.sheets.spreadsheets.values.get({
          spreadsheetId: SPREADSHEET_ID,
          range: `Registrations!A${rowIndex}:H${rowIndex}`,
        })
      );
      const currentRow = rowResponse.data.values?.[0] || [];

      const fullName = [firstName, lastName].filter(Boolean).join(" ") || currentRow[2] || "N/A";
      const unmaskedPhone = phone ? this.maskPhoneNumber(phone) : (currentRow[3] || "N/A");
      const emailVal = email !== undefined ? (email || "N/A") : (currentRow[4] || "N/A");
      const cityVal = city !== undefined ? (city || "N/A") : (currentRow[5] || "N/A");
      const stateVal = state !== undefined ? (state || "N/A") : (currentRow[6] || "N/A");

      // 3. Update C:G (Name, Phone, Email, Location, State)
      await this._retryWithBackoff(() =>
        this.sheets.spreadsheets.values.update({
          spreadsheetId: SPREADSHEET_ID,
          range: `Registrations!C${rowIndex}:G${rowIndex}`,
          valueInputOption: "USER_ENTERED",
          requestBody: {
            values: [[fullName, unmaskedPhone, emailVal, cityVal, stateVal]],
          },
        })
      );

      console.log(`[GoogleSheetsService] User Registration Row ${rowIndex} for user ${userId} updated successfully.`);
      return true;
    } catch (error) {
      console.error(`[GoogleSheetsService] Failed to update user registration for ${userId}:`, error.message);
      return false;
    }
  }

  /**
   * Append Booking Summary details to 'Bookings' sheet
   */
  async syncBookingSummary({ bookingId, timestamp, customerName, customerPhone, serviceName, amount, paymentType, paymentStatus }) {
    if (!this.initialized) {
      this._initAuth();
    }
    if (!this.initialized) {
      console.warn("[GoogleSheetsService] Bypassing sync: Google Sheets Auth not configured.");
      return false;
    }

    try {
      const unmaskedPhone = this.maskPhoneNumber(customerPhone);
      const formattedDate = new Date(timestamp || Date.now()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

      const values = [[
        bookingId || "N/A",
        formattedDate,
        customerName || "N/A",
        unmaskedPhone,
        serviceName || "N/A",
        amount ? `₹${amount}` : "₹0",
        paymentType || "N/A",
        paymentStatus || "N/A",
        "" // Column I: Remarks / Team Comments (left empty for team manual input)
      ]];

      await this._retryWithBackoff(() =>
        this.sheets.spreadsheets.values.append({
          spreadsheetId: SPREADSHEET_ID,
          range: "Bookings!A:I",
          valueInputOption: "USER_ENTERED",
          requestBody: { values },
        })
      );

      console.log(`[GoogleSheetsService] Booking Summary ${bookingId} synced successfully.`);
      return true;
    } catch (error) {
      console.error("[GoogleSheetsService] Failed to sync booking summary:", error.message);
      return false;
    }
  }

  /**
   * Sync Weekly Funnels Sheet metrics
   */
  async syncFunnelsData() {
    if (!this.initialized) {
      this._initAuth();
    }
    if (!this.initialized) {
      console.warn("[GoogleSheetsService] Bypassing sync: Google Sheets Auth not configured.");
      return false;
    }

    try {
      // Ensure installs table exists
      await db.query(`
        CREATE TABLE IF NOT EXISTS tbl_installs (
          _id CHAR(24) PRIMARY KEY,
          deviceId VARCHAR(255) NOT NULL UNIQUE,
          platform VARCHAR(50) NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_install_created_at (created_at)
        )
      `);

      // 1. Get header row from Funnels tab
      const headerResponse = await this._retryWithBackoff(() =>
        this.sheets.spreadsheets.values.get({
          spreadsheetId: SPREADSHEET_ID,
          range: "Funnels!A1:Z1",
        })
      );

      let headers = headerResponse.data.values?.[0] || [];
      if (!headers.length) {
        console.warn("[GoogleSheetsService] Funnels sheet headers are empty. Initializing default headers...");
        const defaultHeaders = ["Weeks", "Jul 27-02", "Aug 03-09", "Aug 10-16", "Aug 17-23", "Aug 24-30"];
        await this._retryWithBackoff(() =>
          this.sheets.spreadsheets.values.update({
            spreadsheetId: SPREADSHEET_ID,
            range: "Funnels!A1:F1",
            valueInputOption: "USER_ENTERED",
            requestBody: { values: [defaultHeaders] },
          })
        );
        await this._retryWithBackoff(() =>
          this.sheets.spreadsheets.values.update({
            spreadsheetId: SPREADSHEET_ID,
            range: "Funnels!A3:A5",
            valueInputOption: "USER_ENTERED",
            requestBody: { values: [["Installs"], ["Registrations"], ["Orders"]] },
          })
        );
        headers = defaultHeaders;
      }

      const updates = [];
      const currentYear = new Date().getFullYear();

      // B is index 1, C is index 2... Skip index 0 (row labels)
      for (let i = 1; i < headers.length; i++) {
        const header = headers[i];
        if (!header) continue;

        const dates = this._parseHeaderToDates(header, currentYear);
        if (!dates) {
          console.warn(`[GoogleSheetsService] Failed to parse date range from header: "${header}"`);
          continue;
        }

        const { startDate, endDate } = dates;

        // A. Installs Count
        const installsRes = await db.query(
          "SELECT COUNT(*) AS count FROM tbl_installs WHERE created_at BETWEEN ? AND ?",
          [startDate, endDate]
        );
        const installsCount = installsRes[0]?.count || 0;

        // B. Registrations Count (using tbl_clients in InstaYaar)
        const registrationsRes = await db.query(
          "SELECT COUNT(*) AS count FROM tbl_clients WHERE created_at BETWEEN ? AND ?",
          [startDate, endDate]
        );
        const registrationsCount = registrationsRes[0]?.count || 0;

        // C. Orders / Successful Transactions Count (using tbl_transactions)
        const ordersRes = await db.query(
          "SELECT COUNT(*) AS count FROM tbl_transactions WHERE status IN ('success', 'paid') AND created_at BETWEEN ? AND ?",
          [startDate, endDate]
        );
        const ordersCount = ordersRes[0]?.count || 0;

        const colLetter = this._getColumnLetter(i + 1);

        updates.push({
          range: `Funnels!${colLetter}3:${colLetter}5`,
          values: [[installsCount], [registrationsCount], [ordersCount]],
        });
      }

      if (updates.length > 0) {
        await this._retryWithBackoff(() =>
          this.sheets.spreadsheets.values.batchUpdate({
            spreadsheetId: SPREADSHEET_ID,
            requestBody: {
              data: updates,
              valueInputOption: "USER_ENTERED",
            },
          })
        );
        console.log(`[GoogleSheetsService] Funnels sheet batch updated successfully for ${updates.length} weeks.`);
        return true;
      }

      return false;
    } catch (error) {
      console.error("[GoogleSheetsService] Failed to sync Funnels data:", error.message);
      return false;
    }
  }

  _parseHeaderToDates(header, year) {
    const match = header.trim().match(/^([A-Za-z]{3,})\s+(\d+)-(\d+)$/);
    if (!match) return null;
    const monthMap = {
      jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
      jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
    };
    const monthStr = match[1].toLowerCase().slice(0, 3);
    const startDay = parseInt(match[2], 10);
    const endDay = parseInt(match[3], 10);
    const startMonth = monthMap[monthStr];
    if (startMonth === undefined) return null;

    const startDate = new Date(year, startMonth, startDay, 0, 0, 0);
    let endMonth = startMonth;
    let endYear = year;
    if (endDay < startDay) {
      endMonth = startMonth + 1;
      if (endMonth > 11) {
        endMonth = 0;
        endYear = year + 1;
      }
    }
    const endDate = new Date(endYear, endMonth, endDay, 23, 59, 59, 999);
    return { startDate, endDate };
  }

  _getColumnLetter(colNum) {
    let temp = colNum;
    let letter = "";
    while (temp > 0) {
      let tempMod = (temp - 1) % 26;
      letter = String.fromCharCode(65 + tempMod) + letter;
      temp = Math.floor((temp - tempMod) / 26);
    }
    return letter;
  }

  /**
   * Append Contact Form submission details to 'IY' tab in Google Sheet
   */
  async syncContactFormSubmission({
    enquiryId,
    formType,
    name,
    email,
    phone,
    city,
    category,
    additionalInfo,
    referredBy,
    serviceRequested,
    status = "new",
    timestamp,
  }) {
    if (!this.initialized) {
      this._initAuth();
    }
    if (!this.initialized) {
      console.warn("[GoogleSheetsService] Bypassing sync: Google Sheets Auth not configured.");
      return false;
    }

    try {
      const contactSpreadsheetId = process.env.GOOGLE_SHEETS_CONTACT_SPREADSHEET_ID || "1zuDAJHppJw7k2Ja6BrrDeiij2eHxlVTMShJ7aspofkI";
      const sheetTab = "IY";
      const formattedDate = new Date(timestamp || Date.now()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

      let readableFormType = "Contact Us";
      if (formType === "suggest_yaar") readableFormType = "Suggest a Yaar";
      else if (formType === "suggest_service") readableFormType = "Suggest a Service";

      // Build consolidated details string
      const detailsParts = [];
      if (category) detailsParts.push(`Category: ${category}`);
      if (serviceRequested) detailsParts.push(`Service Requested: ${serviceRequested}`);
      if (referredBy) detailsParts.push(`Referred By: ${referredBy}`);
      if (additionalInfo) detailsParts.push(`Notes: ${additionalInfo}`);
      const detailsText = detailsParts.join(" | ") || "N/A";

      const values = [[
        `IY-ENQ-${enquiryId || Date.now()}`,
        formattedDate,
        readableFormType,
        name || "N/A",
        email || "N/A",
        phone ? this.maskPhoneNumber(phone) : "N/A",
        city || "N/A",
        detailsText,
        status.toUpperCase()
      ]];

      // Check if header row exists
      try {
        const headerCheck = await this.sheets.spreadsheets.values.get({
          spreadsheetId: contactSpreadsheetId,
          range: `${sheetTab}!A1:I1`,
        });
        if (!headerCheck.data.values || headerCheck.data.values.length === 0) {
          const defaultHeaders = [
            "Enquiry ID",
            "Date & Time",
            "Form Type",
            "Name",
            "Email",
            "Phone",
            "City",
            "Details & Notes",
            "Status"
          ];
          await this._retryWithBackoff(() =>
            this.sheets.spreadsheets.values.update({
              spreadsheetId: contactSpreadsheetId,
              range: `${sheetTab}!A1:I1`,
              valueInputOption: "USER_ENTERED",
              requestBody: { values: [defaultHeaders] },
            })
          );
        }
      } catch (headerErr) {
        console.warn("[GoogleSheetsService] Header check warning (proceeding to append):", headerErr.message);
      }

      await this._retryWithBackoff(() =>
        this.sheets.spreadsheets.values.append({
          spreadsheetId: contactSpreadsheetId,
          range: `${sheetTab}!A:I`,
          valueInputOption: "USER_ENTERED",
          requestBody: { values },
        })
      );

      console.log(`[GoogleSheetsService] Contact Form Enquiry ${enquiryId} synced successfully to '${sheetTab}' tab.`);
      return true;
    } catch (error) {
      console.error("[GoogleSheetsService] Failed to sync contact form submission:", error.message);
      return false;
    }
  }
}

export const googleSheetsService = new GoogleSheetsService();

