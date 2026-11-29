import { isseModel } from "../../models/isseModel.js";

// 1. Dashboard Stats
export async function getDashboardStats(req, res) {
  try {
    const stats = await isseModel.getDashboardStats();
    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Error fetching admin stats:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch stats", error: error.message });
  }
}

// 2. Applications Management
export async function getApplications(req, res) {
  try {
    const { page, limit, status, search, course, program } = req.query;
    const result = await isseModel.getApplications({ page, limit, status, search, course, program });
    return res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Error fetching applications:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch applications", error: error.message });
  }
}

export async function getApplicationById(req, res) {
  try {
    const { id } = req.params;
    const application = await isseModel.getApplicationById(id);
    if (!application) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }
    return res.status(200).json({ success: true, data: application });
  } catch (error) {
    console.error("Error fetching application details:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch details", error: error.message });
  }
}

export async function updateApplicationStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body;

    const validStatuses = ["pending", "under_review", "approved", "rejected", "enrolled", "completed"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const updated = await isseModel.updateApplicationStatus(id, { status, admin_notes });
    return res.status(200).json({
      success: true,
      message: `Application status updated to ${status}`,
      data: updated,
    });
  } catch (error) {
    console.error("Error updating application status:", error);
    return res.status(500).json({ success: false, message: "Failed to update status", error: error.message });
  }
}

export async function deleteApplication(req, res) {
  try {
    const { id } = req.params;
    await isseModel.deleteApplication(id);
    return res.status(200).json({ success: true, message: "Application deleted successfully" });
  } catch (error) {
    console.error("Error deleting application:", error);
    return res.status(500).json({ success: false, message: "Failed to delete application", error: error.message });
  }
}

export async function bulkDeleteApplications(req, res) {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No application IDs provided" });
    }
    const result = await isseModel.bulkDeleteApplications(ids);
    return res.status(200).json({ success: true, message: `${result.affectedRows} applications deleted`, data: result });
  } catch (error) {
    console.error("Error bulk deleting applications:", error);
    return res.status(500).json({ success: false, message: "Failed to bulk delete applications", error: error.message });
  }
}

// Certificates Management
export async function getCertificates(req, res) {
  try {
    const { page, limit, status, search } = req.query;
    const result = await isseModel.getCertificates({ page, limit, status, search });
    return res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  } catch (error) {
    console.error("Error fetching certificates:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch certificates" });
  }
}

export async function getCertificateById(req, res) {
  try {
    const certificate = await isseModel.getCertificateById(req.params.id);
    if (!certificate) return res.status(404).json({ success: false, message: "Certificate not found" });
    return res.status(200).json({ success: true, data: certificate });
  } catch (error) {
    console.error("Error fetching certificate:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch certificate" });
  }
}

export async function createCertificate(req, res) {
  try {
    const { certificate_no, holder_name, program_name, cohort_name, completion_date } = req.body;
    if (![certificate_no, holder_name, program_name, cohort_name, completion_date].every((value) => typeof value === "string" && value.trim())) {
      return res.status(400).json({ success: false, message: "Certificate number, holder, program, cohort, and completion date are required" });
    }
    const validStatuses = ["Valid", "Revoked", "Expired"];
    const validEmailStatuses = ["pending", "emailed", "failed"];
    if ((req.body.status && !validStatuses.includes(req.body.status)) || (req.body.email_status && !validEmailStatuses.includes(req.body.email_status))) {
      return res.status(400).json({ success: false, message: "Invalid certificate or email status" });
    }
    const certificate = await isseModel.createCertificate(req.body);
    return res.status(201).json({ success: true, message: "Certificate created successfully", data: certificate });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ success: false, message: "Certificate number already exists" });
    console.error("Error creating certificate:", error);
    return res.status(500).json({ success: false, message: "Failed to create certificate" });
  }
}

export async function updateCertificate(req, res) {
  try {
    const validStatuses = ["Valid", "Revoked", "Expired"];
    const validEmailStatuses = ["pending", "emailed", "failed"];
    const { status, email_status } = req.body;
    const requiredFields = ["certificate_no", "holder_name", "program_name", "cohort_name", "completion_date"];
    if (requiredFields.some((field) => req.body[field] !== undefined && (typeof req.body[field] !== "string" || !req.body[field].trim()))) {
      return res.status(400).json({ success: false, message: "Certificate number, holder, program, cohort, and completion date cannot be blank" });
    }
    if ((status !== undefined && !validStatuses.includes(status)) || (email_status !== undefined && !validEmailStatuses.includes(email_status))) {
      return res.status(400).json({ success: false, message: "Invalid certificate or email status" });
    }
    const certificate = await isseModel.updateCertificate(req.params.id, req.body);
    if (!certificate) return res.status(404).json({ success: false, message: "Certificate not found" });
    return res.status(200).json({ success: true, message: "Certificate updated successfully", data: certificate });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ success: false, message: "Certificate number already exists" });
    console.error("Error updating certificate:", error);
    return res.status(500).json({ success: false, message: "Failed to update certificate" });
  }
}

export async function deleteCertificate(req, res) {
  try {
    await isseModel.deleteCertificate(req.params.id);
    return res.status(200).json({ success: true, message: "Certificate deleted successfully" });
  } catch (error) {
    console.error("Error deleting certificate:", error);
    return res.status(500).json({ success: false, message: "Failed to delete certificate" });
  }
}

export async function bulkDeleteCertificates(req, res) {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No certificate IDs provided" });
    }
    const result = await isseModel.bulkDeleteCertificates(ids);
    return res.status(200).json({ success: true, message: `${result.affectedRows} certificates deleted`, data: result });
  } catch (error) {
    console.error("Error bulk deleting certificates:", error);
    return res.status(500).json({ success: false, message: "Failed to bulk delete certificates" });
  }
}

// 3. Partnerships Management
export async function getPartnerships(req, res) {
  try {
    const { page, limit, status, search } = req.query;
    const result = await isseModel.getPartnerships({ page, limit, status, search });
    return res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Error fetching partnerships:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch partnerships", error: error.message });
  }
}

export async function updatePartnershipStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body;
    const updated = await isseModel.updatePartnershipStatus(id, { status, admin_notes });
    return res.status(200).json({
      success: true,
      message: "Partnership status updated",
      data: updated,
    });
  } catch (error) {
    console.error("Error updating partnership status:", error);
    return res.status(500).json({ success: false, message: "Failed to update status", error: error.message });
  }
}

export async function deletePartnership(req, res) {
  try {
    const { id } = req.params;
    await isseModel.deletePartnership(id);
    return res.status(200).json({ success: true, message: "Partnership deleted successfully" });
  } catch (error) {
    console.error("Error deleting partnership:", error);
    return res.status(500).json({ success: false, message: "Failed to delete partnership", error: error.message });
  }
}

export async function bulkDeletePartnerships(req, res) {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No partnership IDs provided" });
    }
    const result = await isseModel.bulkDeletePartnerships(ids);
    return res.status(200).json({ success: true, message: `${result.affectedRows} partnerships deleted`, data: result });
  } catch (error) {
    console.error("Error bulk deleting partnerships:", error);
    return res.status(500).json({ success: false, message: "Failed to bulk delete partnerships", error: error.message });
  }
}

// 4. Contact Inquiries Management
export async function getContacts(req, res) {
  try {
    const { page, limit, status, search } = req.query;
    const result = await isseModel.getContacts({ page, limit, status, search });
    return res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Error fetching contacts:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch contacts", error: error.message });
  }
}

export async function updateContactStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body;
    const updated = await isseModel.updateContactStatus(id, { status, admin_notes });
    return res.status(200).json({
      success: true,
      message: "Contact inquiry status updated",
      data: updated,
    });
  } catch (error) {
    console.error("Error updating contact status:", error);
    return res.status(500).json({ success: false, message: "Failed to update status", error: error.message });
  }
}

export async function deleteContact(req, res) {
  try {
    const { id } = req.params;
    await isseModel.deleteContact(id);
    return res.status(200).json({ success: true, message: "Contact inquiry deleted successfully" });
  } catch (error) {
    console.error("Error deleting contact inquiry:", error);
    return res.status(500).json({ success: false, message: "Failed to delete contact inquiry", error: error.message });
  }
}

export async function bulkDeleteContacts(req, res) {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No contact IDs provided" });
    }
    const result = await isseModel.bulkDeleteContacts(ids);
    return res.status(200).json({ success: true, message: `${result.affectedRows} inquiries deleted`, data: result });
  } catch (error) {
    console.error("Error bulk deleting contacts:", error);
    return res.status(500).json({ success: false, message: "Failed to bulk delete contacts", error: error.message });
  }
}

// 5. Newsletters Management
export async function getNewsletters(req, res) {
  try {
    const { page, limit, search } = req.query;
    const result = await isseModel.getNewsletters({ page, limit, search });
    return res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Error fetching newsletters:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch newsletters", error: error.message });
  }
}

export async function deleteNewsletter(req, res) {
  try {
    const { id } = req.params;
    await isseModel.deleteNewsletter(id);
    return res.status(200).json({ success: true, message: "Subscriber deleted successfully" });
  } catch (error) {
    console.error("Error deleting newsletter subscriber:", error);
    return res.status(500).json({ success: false, message: "Failed to delete subscriber", error: error.message });
  }
}

export async function bulkDeleteNewsletters(req, res) {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "No subscriber IDs provided" });
    }
    const result = await isseModel.bulkDeleteNewsletters(ids);
    return res.status(200).json({ success: true, message: `${result.affectedRows} subscribers deleted`, data: result });
  } catch (error) {
    console.error("Error bulk deleting newsletters:", error);
    return res.status(500).json({ success: false, message: "Failed to bulk delete subscribers", error: error.message });
  }
}

// 6. Settings & Social Links Management
export async function getSettings(req, res) {
  try {
    const settings = await isseModel.getSettings();
    return res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error("Error fetching admin settings:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch settings", error: error.message });
  }
}

export async function updateSettings(req, res) {
  try {
    const settingsObject = req.body;
    if (!settingsObject || typeof settingsObject !== "object") {
      return res.status(400).json({ success: false, message: "Invalid settings payload" });
    }

    const updated = await isseModel.updateSettings(settingsObject);
    return res.status(200).json({
      success: true,
      message: "Settings and social links updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Error updating settings:", error);
    return res.status(500).json({ success: false, message: "Failed to update settings", error: error.message });
  }
}
