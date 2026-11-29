import db from "../../config/db.js";
import { googleSheetsService } from "../../services/googleSheetsService.js";

// Ensure table exists on first invocation
let isTableInitialized = false;
async function ensureContactTableExists() {
  if (isTableInitialized) return;
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS tbl_contact_enquiries (
          enquiry_id INT PRIMARY KEY AUTO_INCREMENT,
          form_type ENUM('contact_us', 'suggest_yaar', 'suggest_service') NOT NULL DEFAULT 'contact_us',
          name VARCHAR(150) NOT NULL,
          email VARCHAR(150) NULL,
          phone VARCHAR(20) NOT NULL,
          city VARCHAR(100) NULL,
          category VARCHAR(100) NULL,
          additional_info TEXT NULL,
          referred_by VARCHAR(150) NULL,
          service_requested VARCHAR(150) NULL,
          status ENUM('new', 'in_progress', 'contacted', 'closed') DEFAULT 'new',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_form_type (form_type),
          INDEX idx_status (status),
          INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    isTableInitialized = true;
  } catch (err) {
    console.error("[ContactController] Table initialization error:", err.message);
  }
}

/**
 * Public Endpoint: Submit Contact / Lead Form
 * POST /api/v1/contact/submit
 */
export async function submitContactEnquiry(req, res, next) {
  try {
    await ensureContactTableExists();

    const body = req.body || {};
    
    // Normalize field names across various web forms
    const formType = (body.form_type || body.formType || "contact_us").toLowerCase();
    const name = (body.name || "").trim();
    const email = (body.email || "").trim();
    const phone = (body.phone || body.tel || "").trim();
    const city = (body.city || "").trim();
    const category = (body.category || body.cat || "").trim();
    const additionalInfo = (body.additional_info || body.add || body.notes || "").trim();
    const referredBy = (body.referred_by || body.refered || "").trim();
    const serviceRequested = (body.service_requested || body.service || "").trim();

    if (!name) {
      return res.status(400).json({ success: false, message: "Name is required" });
    }
    if (!phone) {
      return res.status(400).json({ success: false, message: "Phone number is required" });
    }

    const validFormTypes = ["contact_us", "suggest_yaar", "suggest_service"];
    const normalizedFormType = validFormTypes.includes(formType) ? formType : "contact_us";

    // Insert record into MySQL database
    const query = `
      INSERT INTO tbl_contact_enquiries 
      (form_type, name, email, phone, city, category, additional_info, referred_by, service_requested, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')
    `;

    const result = await db.query(query, [
      normalizedFormType,
      name,
      email || null,
      phone,
      city || null,
      category || null,
      additionalInfo || null,
      referredBy || null,
      serviceRequested || null,
    ]);

    const enquiryId = result.insertId;

    // Asynchronously sync to Google Sheets (IY tab)
    googleSheetsService
      .syncContactFormSubmission({
        enquiryId,
        formType: normalizedFormType,
        name,
        email,
        phone,
        city,
        category,
        additionalInfo,
        referredBy,
        serviceRequested,
        status: "new",
        timestamp: Date.now(),
      })
      .catch((err) => {
        console.error("[ContactController] Background Google Sheets sync error:", err.message);
      });

    return res.status(201).json({
      success: true,
      message: "Contact form submission received successfully",
      enquiryId,
    });
  } catch (error) {
    console.error("[ContactController] Submit error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to process contact form submission",
      error: error.message,
    });
  }
}

/**
 * Admin Endpoint: Get List of Contact Enquiries
 * GET /admin/contact-enquiries
 */
export async function getContactEnquiriesAdmin(req, res, next) {
  try {
    await ensureContactTableExists();

    const page = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || "20", 10)));
    const offset = (page - 1) * limit;

    const { search, form_type, status } = req.query;

    const whereClauses = [];
    const queryParams = [];

    if (form_type) {
      whereClauses.push("form_type = ?");
      queryParams.push(form_type);
    }

    if (status) {
      whereClauses.push("status = ?");
      queryParams.push(status);
    }

    if (search) {
      whereClauses.push("(name LIKE ? OR email LIKE ? OR phone LIKE ? OR city LIKE ?)");
      const searchPattern = `%${search}%`;
      queryParams.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    // Count Total
    const countSql = `SELECT COUNT(*) AS total FROM tbl_contact_enquiries ${whereSql}`;
    const countResult = await db.query(countSql, queryParams);
    const total = countResult[0]?.total || 0;

    // Fetch Paginated Rows
    const dataSql = `
      SELECT * FROM tbl_contact_enquiries 
      ${whereSql}
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `;
    const rows = await db.query(dataSql, [...queryParams, limit, offset]);

    return res.status(200).json({
      success: true,
      data: rows,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[ContactController] Admin Get List Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch contact enquiries",
      error: error.message,
    });
  }
}

/**
 * Admin Endpoint: Update Contact Enquiry Status
 * PATCH /admin/contact-enquiries/:id/status
 */
export async function updateContactEnquiryStatusAdmin(req, res, next) {
  try {
    await ensureContactTableExists();

    const enquiryId = req.params.id;
    const { status } = req.body;

    const validStatuses = ["new", "in_progress", "contacted", "closed"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${validStatuses.join(", ")}`,
      });
    }

    const result = await db.query(
      "UPDATE tbl_contact_enquiries SET status = ? WHERE enquiry_id = ?",
      [status, enquiryId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Enquiry not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Enquiry status updated successfully",
    });
  } catch (error) {
    console.error("[ContactController] Admin Update Status Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update enquiry status",
      error: error.message,
    });
  }
}
