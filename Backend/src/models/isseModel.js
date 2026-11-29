import db from "../config/db.js";

// Helper to generate unique reference ID (e.g. ISSE-748921)
export function generateApplicationReference() {
  const randomNum = Math.floor(100000 + Math.random() * 900000);
  return `ISSE-${randomNum}`;
}

export const isseModel = {
  // ===================== APPLICATIONS =====================
  async createApplication(data) {
    const referenceId = generateApplicationReference();
    const sql = `
      INSERT INTO isse_applications (
        reference_id, first_name, last_name, email, phone, country, city, gender,
        selected_program, selected_course, learning_mode, experience_level,
        highest_education, current_status, motivation, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `;
    const params = [
      referenceId,
      data.firstName || data.first_name,
      data.lastName || data.last_name,
      data.email,
      data.phone,
      data.country,
      data.city || null,
      data.gender || null,
      data.selectedProgram || data.selected_program || "General Program",
      data.selectedCourse || data.selected_course,
      data.learningMode || data.learning_mode || "Online Self-Paced + Mentorship",
      data.experienceLevel || data.experience_level || "Beginner / Intermediate",
      data.highestEducation || data.highest_education || "Bachelor's Degree",
      data.currentStatus || data.current_status || "Job Seeker / Graduate",
      data.motivation,
    ];

    const result = await db.query(sql, params);
    return {
      id: result.insertId,
      reference_id: referenceId,
      ...data,
      status: "pending",
    };
  },

  async getApplications({ page = 1, limit = 20, status, search, course, program } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    let conditions = ["1=1"];
    let params = [];

    if (status && status !== "all") {
      conditions.push("status = ?");
      params.push(status);
    }
    if (course && course !== "all") {
      conditions.push("selected_course = ?");
      params.push(course);
    }
    if (program && program !== "all") {
      conditions.push("selected_program = ?");
      params.push(program);
    }
    if (search && search.trim()) {
      conditions.push("(first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR reference_id LIKE ? OR country LIKE ?)");
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term, term);
    }

    const whereClause = conditions.join(" AND ");
    const countSql = `SELECT COUNT(*) as total FROM isse_applications WHERE ${whereClause}`;
    const [countResult] = await db.query(countSql, params);
    const total = countResult?.total || 0;

    const dataSql = `
      SELECT * FROM isse_applications 
      WHERE ${whereClause} 
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `;
    const rows = await db.query(dataSql, [...params, Number(limit), Number(offset)]);

    return {
      data: rows,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    };
  },

  async getApplicationById(id) {
    const rows = await db.query("SELECT * FROM isse_applications WHERE id = ?", [id]);
    return rows[0] || null;
  },

  async updateApplicationStatus(id, { status, admin_notes }) {
    let updates = ["status = ?"];
    let params = [status];

    if (admin_notes !== undefined) {
      updates.push("admin_notes = ?");
      params.push(admin_notes);
    }

    params.push(id);
    const sql = `UPDATE isse_applications SET ${updates.join(", ")} WHERE id = ?`;
    await db.query(sql, params);
    return this.getApplicationById(id);
  },

  async deleteApplication(id) {
    await db.query("DELETE FROM isse_applications WHERE id = ?", [id]);
    return { success: true, id };
  },

  async bulkDeleteApplications(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return { affectedRows: 0 };
    const placeholders = ids.map(() => "?").join(",");
    const res = await db.query(`DELETE FROM isse_applications WHERE id IN (${placeholders})`, ids);
    return { affectedRows: res.affectedRows };
  },

  // ===================== CERTIFICATES =====================
  async getCertificates({ page = 1, limit = 20, status, search } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const offset = (safePage - 1) * safeLimit;
    const conditions = ["1=1"];
    const params = [];

    if (status && status !== "all") {
      conditions.push("status = ?");
      params.push(status);
    }
    if (search && search.trim()) {
      conditions.push("(certificate_no LIKE ? OR holder_name LIKE ? OR holder_email LIKE ? OR program_name LIKE ?)");
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const whereClause = conditions.join(" AND ");
    const [countResult] = await db.query(`SELECT COUNT(*) AS total FROM isse_certificates WHERE ${whereClause}`, params);
    const rows = await db.query(
      `SELECT * FROM isse_certificates WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, safeLimit, offset]
    );

    return {
      data: rows,
      pagination: { total: countResult?.total || 0, page: safePage, limit: safeLimit, totalPages: Math.ceil((countResult?.total || 0) / safeLimit) },
    };
  },

  async getCertificateById(id) {
    const rows = await db.query("SELECT * FROM isse_certificates WHERE id = ?", [id]);
    return rows[0] || null;
  },

  async createCertificate(data) {
    const result = await db.query(
      `INSERT INTO isse_certificates
        (certificate_no, holder_name, holder_email, program_name, cohort_name, completion_date, issue_date, grade, status, email_status, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.certificate_no.trim(),
        data.holder_name.trim(),
        data.holder_email?.trim() || null,
        data.program_name.trim(),
        data.cohort_name.trim(),
        data.completion_date.trim(),
        data.issue_date || null,
        data.grade?.trim() || "Distinction",
        data.status || "Valid",
        data.email_status || "pending",
        data.metadata == null ? null : JSON.stringify(data.metadata),
      ]
    );
    return this.getCertificateById(result.insertId);
  },

  async updateCertificate(id, data) {
    const fields = ["certificate_no", "holder_name", "holder_email", "program_name", "cohort_name", "completion_date", "issue_date", "grade", "status", "email_status", "metadata"];
    const updates = [];
    const params = [];
    for (const field of fields) {
      if (data[field] !== undefined) {
        updates.push(`${field} = ?`);
        params.push(field === "metadata" && data[field] !== null ? JSON.stringify(data[field]) : data[field]);
      }
    }
    if (updates.length) {
      params.push(id);
      await db.query(`UPDATE isse_certificates SET ${updates.join(", ")} WHERE id = ?`, params);
    }
    return this.getCertificateById(id);
  },

  async deleteCertificate(id) {
    await db.query("DELETE FROM isse_certificates WHERE id = ?", [id]);
    return { success: true, id };
  },

  async bulkDeleteCertificates(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return { affectedRows: 0 };
    const placeholders = ids.map(() => "?").join(",");
    const result = await db.query(`DELETE FROM isse_certificates WHERE id IN (${placeholders})`, ids);
    return { affectedRows: result.affectedRows };
  },

  async verifyCertificate(certificateNo) {
    const rows = await db.query(
      `SELECT certificate_no, holder_name, program_name, cohort_name, completion_date, issue_date, grade, status
       FROM isse_certificates WHERE certificate_no = ? LIMIT 1`,
      [certificateNo.trim()]
    );
    return rows[0] || null;
  },

  // ===================== PARTNERSHIPS =====================
  async createPartnership(data) {
    const sql = `
      INSERT INTO isse_partnerships (name, email, organization, interest_area, message, status)
      VALUES (?, ?, ?, ?, ?, 'new')
    `;
    const params = [
      data.name,
      data.email,
      data.org || data.organization,
      data.interest || data.interest_area || "Pilot Program Collaboration",
      data.message,
    ];
    const result = await db.query(sql, params);
    return { id: result.insertId, ...data, status: "new" };
  },

  async getPartnerships({ page = 1, limit = 20, status, search } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    let conditions = ["1=1"];
    let params = [];

    if (status && status !== "all") {
      conditions.push("status = ?");
      params.push(status);
    }
    if (search && search.trim()) {
      conditions.push("(name LIKE ? OR email LIKE ? OR organization LIKE ? OR interest_area LIKE ?)");
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const whereClause = conditions.join(" AND ");
    const [countResult] = await db.query(`SELECT COUNT(*) as total FROM isse_partnerships WHERE ${whereClause}`, params);
    const total = countResult?.total || 0;

    const rows = await db.query(
      `SELECT * FROM isse_partnerships WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    return {
      data: rows,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    };
  },

  async updatePartnershipStatus(id, { status, admin_notes }) {
    let updates = ["status = ?"];
    let params = [status];
    if (admin_notes !== undefined) {
      updates.push("admin_notes = ?");
      params.push(admin_notes);
    }
    params.push(id);
    await db.query(`UPDATE isse_partnerships SET ${updates.join(", ")} WHERE id = ?`, params);
    const rows = await db.query("SELECT * FROM isse_partnerships WHERE id = ?", [id]);
    return rows[0] || null;
  },

  async deletePartnership(id) {
    await db.query("DELETE FROM isse_partnerships WHERE id = ?", [id]);
    return { success: true, id };
  },

  async bulkDeletePartnerships(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return { affectedRows: 0 };
    const placeholders = ids.map(() => "?").join(",");
    const res = await db.query(`DELETE FROM isse_partnerships WHERE id IN (${placeholders})`, ids);
    return { affectedRows: res.affectedRows };
  },

  // ===================== CONTACTS =====================
  async createContact(data) {
    const sql = `
      INSERT INTO isse_contacts (first_name, last_name, email, inquiry_type, message, status)
      VALUES (?, ?, ?, ?, ?, 'new')
    `;
    const params = [
      data.firstName || data.first_name,
      data.lastName || data.last_name,
      data.email,
      data.inquiryType || data.inquiry_type || "General Inquiries",
      data.message,
    ];
    const result = await db.query(sql, params);
    return { id: result.insertId, ...data, status: "new" };
  },

  async getContacts({ page = 1, limit = 20, status, search } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    let conditions = ["1=1"];
    let params = [];

    if (status && status !== "all") {
      conditions.push("status = ?");
      params.push(status);
    }
    if (search && search.trim()) {
      conditions.push("(first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR inquiry_type LIKE ?)");
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const whereClause = conditions.join(" AND ");
    const [countResult] = await db.query(`SELECT COUNT(*) as total FROM isse_contacts WHERE ${whereClause}`, params);
    const total = countResult?.total || 0;

    const rows = await db.query(
      `SELECT * FROM isse_contacts WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    return {
      data: rows,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    };
  },

  async updateContactStatus(id, { status, admin_notes }) {
    let updates = ["status = ?"];
    let params = [status];
    if (admin_notes !== undefined) {
      updates.push("admin_notes = ?");
      params.push(admin_notes);
    }
    params.push(id);
    await db.query(`UPDATE isse_contacts SET ${updates.join(", ")} WHERE id = ?`, params);
    const rows = await db.query("SELECT * FROM isse_contacts WHERE id = ?", [id]);
    return rows[0] || null;
  },

  async deleteContact(id) {
    await db.query("DELETE FROM isse_contacts WHERE id = ?", [id]);
    return { success: true, id };
  },

  async bulkDeleteContacts(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return { affectedRows: 0 };
    const placeholders = ids.map(() => "?").join(",");
    const res = await db.query(`DELETE FROM isse_contacts WHERE id IN (${placeholders})`, ids);
    return { affectedRows: res.affectedRows };
  },

  // ===================== NEWSLETTER =====================
  async subscribeNewsletter(email, source = "website_footer") {
    const sql = `
      INSERT INTO isse_newsletters (email, source, status)
      VALUES (?, ?, 'subscribed')
      ON DUPLICATE KEY UPDATE status = 'subscribed', source = VALUES(source)
    `;
    await db.query(sql, [email.trim().toLowerCase(), source]);
    return { email, status: "subscribed" };
  },

  async getNewsletters({ page = 1, limit = 50, search } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    let conditions = ["1=1"];
    let params = [];

    if (search && search.trim()) {
      conditions.push("email LIKE ?");
      params.push(`%${search.trim()}%`);
    }

    const whereClause = conditions.join(" AND ");
    const [countResult] = await db.query(`SELECT COUNT(*) as total FROM isse_newsletters WHERE ${whereClause}`, params);
    const total = countResult?.total || 0;

    const rows = await db.query(
      `SELECT * FROM isse_newsletters WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    return {
      data: rows,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    };
  },

  async deleteNewsletter(id) {
    await db.query("DELETE FROM isse_newsletters WHERE id = ?", [id]);
    return { success: true, id };
  },

  async bulkDeleteNewsletters(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return { affectedRows: 0 };
    const placeholders = ids.map(() => "?").join(",");
    const res = await db.query(`DELETE FROM isse_newsletters WHERE id IN (${placeholders})`, ids);
    return { affectedRows: res.affectedRows };
  },

  // ===================== SETTINGS & SOCIALS =====================
  async getSettings() {
    const rows = await db.query("SELECT setting_key, setting_value FROM isse_settings");
    const settingsMap = {};
    for (const r of rows) {
      settingsMap[r.setting_key] = r.setting_value;
    }
    return settingsMap;
  },

  async updateSettings(settingsObject) {
    for (const [key, value] of Object.entries(settingsObject)) {
      await db.query(
        `INSERT INTO isse_settings (setting_key, setting_value)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [key, value !== undefined && value !== null ? String(value) : ""]
      );
    }
    return this.getSettings();
  },

  // ===================== DASHBOARD STATS =====================
  async getDashboardStats() {
    const [totalApps] = await db.query("SELECT COUNT(*) as c FROM isse_applications");
    const [pendingApps] = await db.query("SELECT COUNT(*) as c FROM isse_applications WHERE status = 'pending'");
    const [underReviewApps] = await db.query("SELECT COUNT(*) as c FROM isse_applications WHERE status = 'under_review'");
    const [approvedApps] = await db.query("SELECT COUNT(*) as c FROM isse_applications WHERE status = 'approved'");
    const [rejectedApps] = await db.query("SELECT COUNT(*) as c FROM isse_applications WHERE status = 'rejected'");
    const [completedApps] = await db.query("SELECT COUNT(*) as c FROM isse_applications WHERE status = 'completed'");
    const [enrolledApps] = await db.query("SELECT COUNT(*) as c FROM isse_applications WHERE status = 'enrolled'");

    const [totalPartnerships] = await db.query("SELECT COUNT(*) as c FROM isse_partnerships");
    const [newPartnerships] = await db.query("SELECT COUNT(*) as c FROM isse_partnerships WHERE status = 'new'");

    const [totalContacts] = await db.query("SELECT COUNT(*) as c FROM isse_contacts");
    const [newContacts] = await db.query("SELECT COUNT(*) as c FROM isse_contacts WHERE status = 'new'");

    const [totalSubscribers] = await db.query("SELECT COUNT(*) as c FROM isse_newsletters WHERE status = 'subscribed'");

    // Recent 5 Applications
    const recentApplications = await db.query(
      "SELECT id, reference_id, first_name, last_name, email, selected_course, status, created_at FROM isse_applications ORDER BY created_at DESC LIMIT 6"
    );

    // Recent 5 Partnerships
    const recentPartnerships = await db.query(
      "SELECT id, name, organization, interest_area, status, created_at FROM isse_partnerships ORDER BY created_at DESC LIMIT 5"
    );

    return {
      applications: {
        total: totalApps?.c || 0,
        pending: pendingApps?.c || 0,
        under_review: underReviewApps?.c || 0,
        approved: approvedApps?.c || 0,
        rejected: rejectedApps?.c || 0,
        completed: completedApps?.c || 0,
        enrolled: enrolledApps?.c || 0,
      },
      partnerships: {
        total: totalPartnerships?.c || 0,
        new: newPartnerships?.c || 0,
      },
      contacts: {
        total: totalContacts?.c || 0,
        new: newContacts?.c || 0,
      },
      newsletters: {
        subscribers: totalSubscribers?.c || 0,
      },
      recentApplications,
      recentPartnerships,
    };
  },
};
