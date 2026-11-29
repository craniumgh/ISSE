import pdf from "html-pdf-node";
import db from "../../config/db.js";
import {
  ensureInvoiceSchema,
  getDefaultInvoiceTemplateSettings,
  getInvoiceTemplateSettings,
  ensureInvoicePdf,
  getInvoiceById,
  normalizeInvoiceNumber,
  publishInvoiceTemplateDraft,
  regenerateInvoicePdf,
  renderPreviewBookingInvoiceHtml,
  resendInvoiceById,
  saveInvoiceTemplateDraft,
} from "../../utils/invoiceService.js";
import auditLogger from "../../utils/auditLogger.js";

const INVOICE_TYPES = new Set([
  "customer_payment_receipt",
  "customer_balance_receipt",
  "customer_refund_credit_note",
  "freelancer_earning_statement",
  "freelancer_payout_slip",
  "platform_commission_invoice",
]);

const RECIPIENT_TYPES = new Set(["user", "expert", "admin", "platform"]);
const SEND_STATUSES = new Set(["pending", "sent", "failed", "skipped"]);
const INVOICE_STATUSES = new Set(["draft", "issued", "void"]);
const CUSTOMER_INVOICE_TYPES = [
  "customer_payment_receipt",
  "customer_balance_receipt",
  "customer_refund_credit_note",
];
const FREELANCER_INVOICE_TYPES = [
  "freelancer_earning_statement",
  "freelancer_payout_slip",
];

const toPositiveInt = (value, fallback, max) => {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, max);
};

const parsePayload = (payload) => {
  if (!payload) return {};
  if (typeof payload === "object") return payload;
  try {
    return JSON.parse(payload);
  } catch {
    return {};
  }
};

const serializeInvoice = (invoice) => {
  const payload = parsePayload(invoice.payload);
  const bookingCode = invoice.bookingCode || payload.bookingCode || null;

  return {
    ...invoice,
    originalInvoiceNumber: invoice.invoiceNumber,
    invoiceNumber: normalizeInvoiceNumber(invoice.invoiceNumber),
    payload,
    bookingCode: bookingCode ? String(bookingCode).replace(/^KD-BOOK-/i, "IY-BOOK-") : null,
    itemTitle: invoice.itemTitle || payload.itemTitle || null,
    hasPdf: Boolean(invoice.pdfPath),
  };
};

const buildAdminInvoiceWhere = (query) => {
  const where = [];
  const params = [];

  if (INVOICE_TYPES.has(query.invoiceType)) {
    where.push("invoiceType = ?");
    params.push(query.invoiceType);
  }

  if (RECIPIENT_TYPES.has(query.recipientType)) {
    where.push("recipientType = ?");
    params.push(query.recipientType);
  }

  if (SEND_STATUSES.has(query.sendStatus)) {
    where.push("sendStatus = ?");
    params.push(query.sendStatus);
  }

  if (INVOICE_STATUSES.has(query.status)) {
    where.push("status = ?");
    params.push(query.status);
  }

  if (query.recipientId) {
    where.push("recipientId = ?");
    params.push(String(query.recipientId));
  }

  if (query.from) {
    where.push("issuedAt >= ?");
    params.push(query.from);
  }

  if (query.to) {
    where.push("issuedAt <= ?");
    params.push(query.to);
  }

  if (query.search) {
    const rawKeyword = String(query.search).trim();
    const keyword = `%${rawKeyword}%`;
    const legacyKeyword = `%${toLegacyInvoiceSearchTerm(rawKeyword)}%`;
    where.push("(invoiceNumber LIKE ? OR invoiceNumber LIKE ? OR recipientEmail LIKE ? OR recipientName LIKE ? OR transactionId LIKE ?)");
    params.push(keyword, legacyKeyword, keyword, keyword, keyword);
  }

  return {
    clause: where.length ? `WHERE ${where.join(" AND ")}` : "",
    params,
  };
};

const csvEscape = (value) => {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
};

const toLegacyInvoiceSearchTerm = (value = "") => {
  const raw = String(value || "").trim();
  const legacyMap = {
    IYPAY: "KDPAY",
    IYBAL: "KDBAL",
    IYCRN: "KDCRN",
    IYEARN: "KDEARN",
    IYPAYOUT: "KDPAYOUT",
    IYCOMM: "KDCOMM",
  };
  const [currentPrefix, legacyPrefix] = Object.entries(legacyMap)
    .find(([prefix]) => raw.toUpperCase().startsWith(`${prefix}-`)) || [];

  return currentPrefix ? raw.replace(new RegExp(`^${currentPrefix}`, "i"), legacyPrefix) : raw;
};

const logInvoiceAudit = (req, actionType, invoice, status = "success", errorMessage = null, metadata = null) => {
  const displayInvoiceNumber = normalizeInvoiceNumber(invoice?.invoiceNumber || "");
  auditLogger.log({
    actor: auditLogger.actorFromAdmin(req),
    category: "system",
    actionType,
    targetEntity: "invoice",
    targetId: invoice?._id || null,
    targetName: displayInvoiceNumber || null,
    description: `${actionType} ${displayInvoiceNumber}`.trim(),
    req,
    status,
    errorMessage,
    metadata,
  });
};

const getActorInvoiceScope = (req) => {
  const isFreelancer = req.userType === "Yaar";
  return {
    recipientType: isFreelancer ? "expert" : "user",
    recipientId: req.userId,
    allowedInvoiceTypes: isFreelancer ? FREELANCER_INVOICE_TYPES : CUSTOMER_INVOICE_TYPES,
  };
};

const getScopedInvoice = async (req, invoiceId) => {
  const scope = getActorInvoiceScope(req);
  const typePlaceholders = scope.allowedInvoiceTypes.map(() => "?").join(", ");
  const rows = await db.query(
    `SELECT * FROM tbl_invoices
     WHERE _id = ? AND recipientType = ? AND recipientId = ? AND invoiceType IN (${typePlaceholders})
     LIMIT 1`,
    [invoiceId, scope.recipientType, scope.recipientId, ...scope.allowedInvoiceTypes]
  );
  return rows?.length ? rows[0] : null;
};

const sendPdfResponse = async (res, invoice) => {
  const pdfPath = await ensureInvoicePdf(invoice);
  const safeFileName = String(normalizeInvoiceNumber(invoice.invoiceNumber) || invoice._id || "invoice").replace(/[^a-zA-Z0-9-_]/g, "-");
  const fileName = `${safeFileName}.pdf`;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, max-age=0, must-revalidate");
  return res.download(pdfPath, fileName, (error) => {
    if (!error) return;
    console.error("[InvoiceController] PDF download stream failed:", {
      invoiceId: invoice?._id,
      invoiceNumber: invoice?.invoiceNumber,
      pdfPath,
      error: error.message,
    });
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: "Invoice PDF could not be downloaded" });
    }
  });
};

export const adminListInvoicesController = async (req, res) => {
  try {
    await ensureInvoiceSchema();
    const limit = toPositiveInt(req.query.limit, 20, 100);
    const offset = Math.max(0, toPositiveInt(req.query.offset, 0, 1000000));
    const { clause, params } = buildAdminInvoiceWhere(req.query);

    const rows = await db.query(
      `SELECT * FROM tbl_invoices ${clause} ORDER BY issuedAt DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const countRows = await db.query(`SELECT COUNT(*) AS total FROM tbl_invoices ${clause}`, params);

    return res.status(200).json({
      success: true,
      result: rows.map(serializeInvoice),
      total: Number(countRows?.[0]?.total || 0),
      limit,
      offset,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminGetTemplateSettingsController = async (req, res) => {
  try {
    const [draft, published] = await Promise.all([
      getInvoiceTemplateSettings("draft"),
      getInvoiceTemplateSettings("published"),
    ]);
    return res.status(200).json({
      success: true,
      result: {
        defaults: getDefaultInvoiceTemplateSettings(),
        draft,
        published,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminSaveTemplateDraftController = async (req, res) => {
  try {
    const draft = await saveInvoiceTemplateDraft({
      settings: req.body?.settings || {},
      adminId: req.admin?.admin_id || null,
    });
    logInvoiceAudit(req, "INVOICE_TEMPLATE_DRAFT_SAVED", { _id: "invoice-template" }, "success");
    return res.status(200).json({ success: true, result: draft, message: "Invoice template draft saved" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminPublishTemplateSettingsController = async (req, res) => {
  try {
    const published = await publishInvoiceTemplateDraft({ adminId: req.admin?.admin_id || null });
    logInvoiceAudit(req, "INVOICE_TEMPLATE_PUBLISHED", { _id: "invoice-template" }, "success");
    return res.status(200).json({ success: true, result: published, message: "Invoice template published" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminListPreviewBookingsController = async (req, res) => {
  try {
    const limit = toPositiveInt(req.query.limit, 20, 100);
    const offset = Math.max(0, toPositiveInt(req.query.offset, 0, 1000000));

    const rows = await db.query(
      `SELECT t._id, t.bookingId, t.amount AS price, t.type AS paymentType, t.created_at AS date, t.status,
              COALESCE(f.title, t.description, 'Service') AS service_title,
              u.firstName AS user_firstName, u.lastName AS user_lastName, u.email AS user_email,
              f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName
       FROM tbl_transactions t
       LEFT JOIN tbl_clients u ON u._id = t.userId
       LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
       ORDER BY
         CASE WHEN t.status = 'completed' OR t.status = 'success' THEN 0
              WHEN t.status IN ('booked', 'confirmed', 'active', 'ongoing', 'in_progress', 'pending') THEN 1
              ELSE 2 END,
         t.created_at DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    const countRows = await db.query("SELECT COUNT(*) AS total FROM tbl_transactions");

    return res.status(200).json({
      success: true,
      result: rows,
      total: Number(countRows?.[0]?.total || 0),
      limit,
      offset,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminGetInvoiceController = async (req, res) => {
  try {
    const invoice = await getInvoiceById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });
    return res.status(200).json({ success: true, result: serializeInvoice(invoice) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminDownloadInvoiceController = async (req, res) => {
  try {
    const invoice = await getInvoiceById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });
    logInvoiceAudit(req, "INVOICE_DOWNLOADED", invoice);
    return sendPdfResponse(res, invoice);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminResendInvoiceController = async (req, res) => {
  try {
    const result = await resendInvoiceById(req.params.id);
    if (!result.found) return res.status(404).json({ success: false, message: "Invoice not found" });
    logInvoiceAudit(
      req,
      "INVOICE_RESEND_REQUESTED",
      result.invoice,
      result.sent || result.skipped ? "success" : "failure",
      result.error || null,
      { sent: result.sent === true, skipped: result.skipped === true }
    );

    return res.status(200).json({
      success: result.sent === true,
      result: {
        sent: result.sent === true,
        skipped: result.skipped === true,
        error: result.error || null,
      },
      message: result.sent ? "Invoice resent successfully" : "Invoice resend failed",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminRegenerateInvoiceController = async (req, res) => {
  try {
    const result = await regenerateInvoicePdf(req.params.id);
    if (!result.found) return res.status(404).json({ success: false, message: "Invoice not found" });

    logInvoiceAudit(req, "INVOICE_PDF_REGENERATED", result.invoice, "success", null, {
      pdfPath: result.pdfPath,
    });

    return res.status(200).json({
      success: true,
      result: serializeInvoice(result.invoice),
      message: "Invoice PDF regenerated successfully",
    });
  } catch (error) {
    logInvoiceAudit(req, "INVOICE_PDF_REGENERATE_FAILED", { _id: req.params.id }, "failure", error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminVoidInvoiceController = async (req, res) => {
  try {
    await ensureInvoiceSchema();
    const invoice = await getInvoiceById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });
    if (invoice.status === "void") {
      return res.status(200).json({ success: true, result: serializeInvoice(invoice), message: "Invoice is already void" });
    }

    const reason = String(req.body?.reason || "").trim();
    if (reason.length < 8) {
      return res.status(400).json({ success: false, message: "Void reason must be at least 8 characters" });
    }

    const payload = parsePayload(invoice.payload);
    payload.void = {
      reason,
      adminId: req.admin?.admin_id || null,
      adminName: req.admin?.full_name || req.admin?.email || null,
      voidedAt: new Date().toISOString(),
    };

    await db.query(
      "UPDATE tbl_invoices SET status = 'void', payload = ?, updated_at = CURRENT_TIMESTAMP WHERE _id = ?",
      [JSON.stringify(payload), invoice._id]
    );

    const updated = await getInvoiceById(invoice._id);
    logInvoiceAudit(req, "INVOICE_VOIDED", updated, "success", null, { reason });

    return res.status(200).json({
      success: true,
      result: serializeInvoice(updated),
      message: "Invoice voided successfully",
    });
  } catch (error) {
    logInvoiceAudit(req, "INVOICE_VOID_FAILED", { _id: req.params.id }, "failure", error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminExportInvoicesController = async (req, res) => {
  try {
    await ensureInvoiceSchema();
    const limit = toPositiveInt(req.query.limit, 1000, 5000);
    const { clause, params } = buildAdminInvoiceWhere(req.query);
    const rows = await db.query(
      `SELECT * FROM tbl_invoices ${clause} ORDER BY issuedAt DESC, created_at DESC LIMIT ?`,
      [...params, limit]
    );

    const headers = [
      "Invoice Number",
      "Template",
      "Recipient Type",
      "Recipient Name",
      "Recipient Email",
      "Amount",
      "Tax Amount",
      "Net Amount",
      "Status",
      "Delivery",
      "Transaction ID",
      "Booking ID",
      "Job Application ID",
      "Issued At",
      "Sent At",
    ];
    const body = rows.map((invoice) => [
      normalizeInvoiceNumber(invoice.invoiceNumber),
      invoice.invoiceType,
      invoice.recipientType,
      invoice.recipientName,
      invoice.recipientEmail,
      invoice.amount,
      invoice.taxAmount,
      invoice.netAmount,
      invoice.status,
      invoice.sendStatus,
      invoice.transactionId,
      invoice.bookingId,
      invoice.jobApplicationId,
      invoice.issuedAt,
      invoice.sentAt,
    ]);
    const csv = [headers, ...body].map((row) => row.map(csvEscape).join(",")).join("\n");

    auditLogger.log({
      actor: auditLogger.actorFromAdmin(req),
      category: "system",
      actionType: "INVOICES_EXPORTED",
      targetEntity: "invoice",
      description: "Admin exported invoice CSV",
      req,
      status: "success",
      metadata: { count: rows.length, filters: req.query },
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="InstaYaar-invoices-${Date.now()}.csv"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.send(csv);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const listMyInvoicesController = async (req, res) => {
  try {
    await ensureInvoiceSchema();
    const limit = toPositiveInt(req.query.limit, 20, 50);
    const offset = Math.max(0, toPositiveInt(req.query.offset, 0, 1000000));
    const scope = getActorInvoiceScope(req);
    const params = [scope.recipientType, scope.recipientId];
    const typePlaceholders = scope.allowedInvoiceTypes.map(() => "?").join(", ");
    const where = ["recipientType = ?", "recipientId = ?", `invoiceType IN (${typePlaceholders})`];
    params.push(...scope.allowedInvoiceTypes);

    if (INVOICE_TYPES.has(req.query.invoiceType)) {
      if (!scope.allowedInvoiceTypes.includes(req.query.invoiceType)) {
        return res.status(200).json({
          success: true,
          result: [],
          total: 0,
          limit,
          offset,
        });
      }
      where.push("invoiceType = ?");
      params.push(req.query.invoiceType);
    }

    const clause = `WHERE ${where.join(" AND ")}`;
    const rows = await db.query(
      `SELECT * FROM tbl_invoices ${clause} ORDER BY issuedAt DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const countRows = await db.query(`SELECT COUNT(*) AS total FROM tbl_invoices ${clause}`, params);

    return res.status(200).json({
      success: true,
      result: rows.map(serializeInvoice),
      total: Number(countRows?.[0]?.total || 0),
      limit,
      offset,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getMyInvoiceController = async (req, res) => {
  try {
    const invoice = await getScopedInvoice(req, req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });
    return res.status(200).json({ success: true, result: serializeInvoice(invoice) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const downloadMyInvoiceController = async (req, res) => {
  try {
    const invoice = await getScopedInvoice(req, req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });
    return sendPdfResponse(res, invoice);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const downloadMyRefundInvoiceByTransactionController = async (req, res) => {
  try {
    await ensureInvoiceSchema();
    const transactionKey = String(req.params.transactionId || "").trim();
    if (!transactionKey) {
      return res.status(400).json({ success: false, message: "Transaction id is required" });
    }

    const scope = getActorInvoiceScope(req);
    if (scope.recipientType !== "user") {
      return res.status(403).json({ success: false, message: "Refund invoices are available to the customer account" });
    }

    const transactions = await db.query(
      `SELECT _id, bookingId, jobApplicationId
       FROM tbl_transactions
       WHERE userId = ?
         AND (_id = ? OR paymentTransactionId = ? OR gatewayTransactionId = ? OR utrNumber = ?)
       ORDER BY created_at DESC
       LIMIT 5`,
      [scope.recipientId, transactionKey, transactionKey, transactionKey, transactionKey]
    );

    if (!transactions?.length) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    const transactionIds = transactions.map((transaction) => transaction._id).filter(Boolean);
    const bookingIds = transactions.map((transaction) => transaction.bookingId).filter(Boolean);
    const jobApplicationIds = transactions.map((transaction) => transaction.jobApplicationId).filter(Boolean);
    const where = [
      "recipientType = ?",
      "recipientId = ?",
      "invoiceType = 'customer_refund_credit_note'",
    ];
    const params = [scope.recipientType, scope.recipientId];
    const relationWhere = [];

    if (transactionIds.length) {
      relationWhere.push(`transactionId IN (${transactionIds.map(() => "?").join(", ")})`);
      params.push(...transactionIds);
    }
    if (bookingIds.length) {
      relationWhere.push(`bookingId IN (${bookingIds.map(() => "?").join(", ")})`);
      params.push(...bookingIds);
    }
    if (jobApplicationIds.length) {
      relationWhere.push(`jobApplicationId IN (${jobApplicationIds.map(() => "?").join(", ")})`);
      params.push(...jobApplicationIds);
    }

    if (!relationWhere.length) {
      return res.status(404).json({ success: false, message: "Refund invoice not found" });
    }

    where.push(`(${relationWhere.join(" OR ")})`);
    const rows = await db.query(
      `SELECT * FROM tbl_invoices
       WHERE ${where.join(" AND ")}
       ORDER BY issuedAt DESC, created_at DESC
       LIMIT 1`,
      params
    );

    if (!rows?.length) {
      return res.status(404).json({ success: false, message: "Refund invoice is not ready yet" });
    }

    return sendPdfResponse(res, rows[0]);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const resendMyInvoiceController = async (req, res) => {
  try {
    const invoice = await getScopedInvoice(req, req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });

    const result = await resendInvoiceById(invoice._id);
    return res.status(result.sent ? 200 : 502).json({
      success: result.sent === true,
      result: {
        sent: result.sent === true,
        skipped: result.skipped === true,
        error: result.error || null,
      },
      message: result.sent ? "Invoice email sent successfully" : result.error || "Invoice email could not be sent",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getPreviewDataForBooking = async (bookingId) => {
  const bookings = await db.query(
    `SELECT t.*, t.bookingId AS bookingCode, NULL AS bookingAddress, t.amount AS service_amount, t.created_at AS bookingDate,
            COALESCE(f.title, t.description, 'InstaYaar Service') AS service_title, f.price AS service_price,
            u.firstName AS user_firstName, u.lastName AS user_lastName, u.email AS user_email, u.phoneNumber AS user_phoneNumber,
            f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName, f.email AS freelancer_email, f.phoneNumber AS freelancer_phoneNumber,
            f.serviceLocation AS freelancer_address, f.gstNo AS freelancer_gstNumber
     FROM tbl_transactions t
     LEFT JOIN tbl_clients u ON u._id = t.userId
     LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
     WHERE t._id = ? OR t.bookingId = ?
     LIMIT 1`,
    [bookingId, bookingId]
  );

  if (!bookings || bookings.length === 0) {
    return null;
  }

  const booking = bookings[0];

  const transactions = [booking];
  const transaction = booking;

  const serviceAmount = Number(booking.service_amount || booking.price || 0);
  const totalPaid = transaction ? Number(transaction.amount) : (serviceAmount + 177.00);
  const transactionId = transaction ? transaction._id : "pay_P1q2R3s4T5u6V7";
  const paymentMethod = transaction ? (transaction.paymentGateway || "Razorpay UPI") : "Razorpay UPI";

  const convenienceFeeWithTax = Math.max(0, totalPaid - serviceAmount);
  const convenienceFee = Number((convenienceFeeWithTax / 1.18).toFixed(2));
  const totalConvenienceGst = Number((convenienceFeeWithTax - convenienceFee).toFixed(2));
  const platformCgst = Number((totalConvenienceGst / 2).toFixed(2));
  const platformSgst = Number((totalConvenienceGst / 2).toFixed(2));

  const commissionFee = transaction ? Number(transaction.commission || (serviceAmount * 0.10)) : (serviceAmount * 0.10);
  const commissionCgst = Number((commissionFee * 0.09).toFixed(2));
  const commissionSgst = Number((commissionFee * 0.09).toFixed(2));
  const totalPlatformFee = Number((commissionFee + commissionCgst + commissionSgst).toFixed(2));

  const invoiceDate = new Date(booking.created_at || new Date()).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
  const previewBookingCode = String(booking.bookingCode || booking.bookingId || booking._id || "XXXXX")
    .replace(/^KD-BOOK-/i, "IY-BOOK-");

  return {
    customerName: [booking.user_firstName, booking.user_lastName].filter(Boolean).join(" ") || "Client",
    customerAddress: booking.bookingAddress || booking.address || "No address provided",
    customerEmail: booking.user_email || "no-email@InstaYaar.com",
    customerPhone: booking.user_phoneNumber || "No phone provided",
    expertName: [booking.freelancer_firstName, booking.freelancer_lastName].filter(Boolean).join(" ") || "Yaar Partner",
    expertAddress: booking.freelancer_address || "No address provided",
    expertEmail: booking.freelancer_email || "no-email@InstaYaar.com",
    expertPhone: booking.freelancer_phoneNumber || "No phone provided",
    expertGstin: booking.freelancer_gstNumber || "Unregistered (Threshold Limit Exempted)",
    transactionId,
    paymentMethod,
    serviceName: booking.service_title || "Marketplace Service",
    serviceDate: booking.bookingDate ? new Date(booking.bookingDate).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }) : "Not specified",
    serviceAmount: serviceAmount.toFixed(2),
    
    bookingCode: previewBookingCode,
    receiptNumber: `IYPAY-PREV-${previewBookingCode}`.toUpperCase(),
    receiptDate: invoiceDate,
    convenienceFee: convenienceFee.toFixed(2),
    platformCgst: platformCgst.toFixed(2),
    platformSgst: platformSgst.toFixed(2),
    totalPaid: totalPaid.toFixed(2),

    invoiceNumber: `EXP-INV-PREV-${previewBookingCode}`.toUpperCase(),
    invoiceDate: invoiceDate,
    serviceTax: "0.00",
    totalInvoice: serviceAmount.toFixed(2),

    commissionInvoiceNumber: `IYCOMM-PREV-${previewBookingCode}`.toUpperCase(),
    commissionFee: commissionFee.toFixed(2),
    commissionCgst: commissionCgst.toFixed(2),
    commissionSgst: commissionSgst.toFixed(2),
    totalPlatformFee: totalPlatformFee.toFixed(2),
  };
};

export const adminPreviewBookingInvoiceController = async (req, res) => {
  try {
    const { bookingId, docType } = req.query;
    if (!bookingId) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }

    const data = await getPreviewDataForBooking(bookingId);
    if (!data) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    if (!["receipt", "expertInvoice", "taxInvoice"].includes(docType)) {
      return res.status(400).json({ success: false, message: "Invalid document type" });
    }

    const html = await renderPreviewBookingInvoiceHtml(data, docType);
    res.setHeader("Content-Type", "text/html");
    return res.send(html);
  } catch (error) {
    console.error("Preview invoice error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const adminDownloadPreviewInvoiceController = async (req, res) => {
  try {
    const { bookingId, docType } = req.query;
    if (!bookingId) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }

    const data = await getPreviewDataForBooking(bookingId);
    if (!data) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    if (!["receipt", "expertInvoice", "taxInvoice"].includes(docType)) {
      return res.status(400).json({ success: false, message: "Invalid document type" });
    }

    const html = await renderPreviewBookingInvoiceHtml(data, docType);
    const buffer = await pdf.generatePdf({ content: html }, { format: "A4", printBackground: true });
    
    const fileName = `${docType}_booking_${bookingId}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    return res.send(buffer);
  } catch (error) {
    console.error("Download preview invoice error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
