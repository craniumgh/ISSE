import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import ejs from "ejs";
import pdf from "html-pdf-node";
import QRCode from "qrcode";
import db from "../config/db.js";
import { sendEmail } from "./send_mail.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const invoiceDir = path.join(__dirname, "..", "generated", "invoices");
const invoiceTemplateCandidates = [
  path.join(__dirname, "..", "views", "invoices", "instayaar_invoice.ejs"),
];
const logoCandidates = [
  process.env.INVOICE_LOGO_PATH ? path.resolve(process.env.INVOICE_LOGO_PATH) : null,
  path.join(__dirname, "..", "..", "public", "instayaar-logo.png"),
  path.join(__dirname, "..", "..", "public", "logo.png"),
].filter(Boolean);
const defaultInvoiceTemplateSettings = {
  legalName: process.env.INVOICE_COMPANY_NAME || "Joshful Apps Pvt Ltd",
  brandName: process.env.INVOICE_BRAND_NAME || "InstaYaar",
  gstin: process.env.INVOICE_GSTIN || "19AAGCJ6311A1ZY",
  addressLine1: process.env.INVOICE_ADDRESS_LINE_1 || "83 S.P. Mukherjee Road",
  addressLine2: process.env.INVOICE_ADDRESS_LINE_2 || "Hazra, Kalighat, Kolkata 700026, West Bengal",
  email: process.env.INVOICE_EMAIL || "hello@InstaYaar.com",
  phone: process.env.INVOICE_PHONE || "9073008080",
  receiptNote: "InstaYaar works on an aggregator model. This document is a payment receipt, not the service invoice. The Yaar issues the service invoice to the customer for the full service amount. Joshful Apps Pvt Ltd issues a separate tax invoice to the Yaar for the platform fee.",
  expertInvoiceNote: "This invoice represents a direct transaction between the customer and the independent service Yaar. InstaYaar acts as aggregator, escrow facilitator, and marketplace support layer.",
  platformTaxInvoiceNote: "This tax invoice is issued by the platform to the Yaar for marketplace commission/platform fee. GST and ITC treatment must be validated against the Yaar and platform tax profile.",
  sacCode: "998313",
};

let schemaReadyPromise = null;
let logoDataUriPromise = null;
let templateSettingsSchemaReadyPromise = null;
let invoiceTemplatePathPromise = null;
let logoPathPromise = null;

const generateId = () => crypto.randomBytes(12).toString("hex");
const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const money = (amount) =>
  `Rs. ${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const safeName = (value) => String(value || "invoice").replace(/[^a-zA-Z0-9-_]/g, "-");
const titleCase = (value) =>
  String(value || "")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const sanitizePdfText = (value) =>
  String(value ?? "-")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

const buildSimplePdfBuffer = (lines) => {
  const objects = [];
  const contentLines = [
    "BT",
    "/F1 18 Tf",
    "50 790 Td",
    "0 -28 Td",
    ...lines.flatMap((line, index) => {
      const font = index === 0 ? "/F1 18 Tf" : "/F1 11 Tf";
      return [font, `(${sanitizePdfText(line)}) Tj`, "0 -18 Td"];
    }),
    "ET",
  ];
  const stream = contentLines.join("\n");

  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  objects.push(`<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream`);

  let pdfBody = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdfBody, "ascii"));
    pdfBody += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdfBody, "ascii");
  const xrefRows = offsets.map((offset, index) =>
    index === 0 ? "0000000000 65535 f " : `${String(offset).padStart(10, "0")} 00000 n `
  );
  pdfBody += `xref\n0 ${offsets.length}\n${xrefRows.join("\n")}\ntrailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdfBody, "ascii");
};

const buildFallbackInvoicePdf = (invoice) => {
  const payload = parseJson(invoice.payload, {});
  const details = Array.isArray(payload.customDetails) ? payload.customDetails : [];
  const amounts = Array.isArray(payload.customAmounts) ? payload.customAmounts : [];
  const issuedAt = invoice.issuedAt || invoice.created_at || new Date().toISOString();
  const lines = [
    payload.documentTitle || titleCase(invoice.invoiceType) || "Invoice",
    `Invoice Number: ${normalizeInvoiceNumber(invoice.invoiceNumber || invoice._id || "-")}`,
    `Issued At: ${issuedAt}`,
    `Recipient: ${payload.recipientName || invoice.recipientName || invoice.recipientEmail || "-"}`,
    `Email: ${payload.recipientEmail || invoice.recipientEmail || "-"}`,
    `Status: ${payload.statusStamp || titleCase(invoice.sendStatus) || "-"}`,
    "",
    "Details",
    ...details.slice(0, 8).map((row) => `${row.label || "Item"}: ${row.value || "-"}`),
    "",
    "Amounts",
    ...amounts.slice(0, 8).map((row) => `${row.label || "Amount"}: ${row.value || "-"}`),
    `${payload.totalLabel || "Total"}: ${payload.totalDisplay || money(invoice.netAmount || invoice.amount || 0)}`,
  ];

  return buildSimplePdfBuffer(lines.filter((line) => line !== null && line !== undefined));
};

const legacyInvoicePrefixMap = {
  KDPAY: "IYPAY",
  KDBAL: "IYBAL",
  KDCRN: "IYCRN",
  KDEARN: "IYEARN",
  KDPAYOUT: "IYPAYOUT",
  KDCOMM: "IYCOMM",
};

export const normalizeInvoiceNumber = (value = "") => {
  const raw = String(value || "");
  const [legacyPrefix, currentPrefix] = Object.entries(legacyInvoicePrefixMap)
    .find(([prefix]) => raw.startsWith(`${prefix}-`)) || [];

  return legacyPrefix ? raw.replace(legacyPrefix, currentPrefix) : raw;
};

const normalizeBookingCode = (value = "") => String(value || "").replace(/^KD-BOOK-/i, "IY-BOOK-");

const paymentTypeLabel = (value) => {
  const normalized = String(value || "").toLowerCase();
  if (normalized === "full") return "Full Payment";
  if (normalized === "advance") return "Advance Payment";
  if (normalized === "remaining") return "Remaining Payment";
  return titleCase(value) || "-";
};

const transactionTypeLabel = (invoiceType, payload = {}) => {
  if (invoiceType === "customer_payment_receipt" || invoiceType === "customer_balance_receipt") return "Client Payment";
  if (invoiceType === "customer_refund_credit_note") return "Client Refund";
  if (invoiceType === "freelancer_earning_statement") return "Yaar Earning";
  if (invoiceType === "freelancer_payout_slip") return `Payout ${titleCase(payload.payoutStatus) || "Request"}`;
  return titleCase(payload.transactionType) || "-";
};

const visibleDetails = (rows) => rows.filter((row) => row.value && row.value !== "-");

const parseJson = (value, fallback = {}) => {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const getInvoiceTemplatePath = async () => {
  if (!invoiceTemplatePathPromise) {
    invoiceTemplatePathPromise = (async () => {
      for (const candidate of invoiceTemplateCandidates) {
        try {
          await fs.access(candidate);
          return candidate;
        } catch {
          // Try the next supported template filename.
        }
      }

      throw new Error(`Invoice template file not found. Checked: ${invoiceTemplateCandidates.join(", ")}`);
    })();
  }

  return invoiceTemplatePathPromise;
};

const getInvoiceLogoPath = async () => {
  if (!logoPathPromise) {
    logoPathPromise = (async () => {
      for (const candidate of logoCandidates) {
        try {
          await fs.access(candidate);
          return candidate;
        } catch {
          // Try the next supported logo location.
        }
      }

      console.warn(`[InvoiceService] logo file not found. Checked: ${logoCandidates.join(", ")}`);
      return "";
    })();
  }

  return logoPathPromise;
};

export const getDefaultInvoiceTemplateSettings = () => ({ ...defaultInvoiceTemplateSettings });

export const ensureInvoiceTemplateSettingsSchema = async () => {
  if (!templateSettingsSchemaReadyPromise) {
    templateSettingsSchemaReadyPromise = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS tbl_invoice_template_settings (
          _id VARCHAR(24) PRIMARY KEY,
          settings LONGTEXT NOT NULL,
          status ENUM('draft', 'published') NOT NULL,
          updatedBy VARCHAR(80) NULL,
          publishedAt DATETIME NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await db.query(`
        CREATE TABLE IF NOT EXISTS tbl_invoice_template_versions (
          _id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
          settings LONGTEXT NOT NULL,
          publishedBy VARCHAR(80) NULL,
          publishedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      const defaults = JSON.stringify(defaultInvoiceTemplateSettings);
      await db.query(
        `INSERT IGNORE INTO tbl_invoice_template_settings (_id, settings, status, publishedAt)
         VALUES ('draft', ?, 'draft', NULL), ('published', ?, 'published', NOW())`,
        [defaults, defaults]
      );
    })();
  }

  return templateSettingsSchemaReadyPromise;
};

const sanitizeTemplateSettings = (input = {}) => {
  const merged = { ...defaultInvoiceTemplateSettings, ...input };
  return Object.fromEntries(
    Object.entries(merged).map(([key, value]) => [key, String(value ?? "").trim()])
  );
};

export const getInvoiceTemplateSettings = async (status = "published") => {
  await ensureInvoiceTemplateSettingsSchema();
  const rowId = status === "draft" ? "draft" : "published";
  const rows = await db.query("SELECT * FROM tbl_invoice_template_settings WHERE _id = ? LIMIT 1", [rowId]);
  const settings = sanitizeTemplateSettings(parseJson(rows?.[0]?.settings, defaultInvoiceTemplateSettings));
  return {
    status: rowId,
    settings,
    updatedAt: rows?.[0]?.updated_at || null,
    publishedAt: rows?.[0]?.publishedAt || null,
  };
};

export const saveInvoiceTemplateDraft = async ({ settings, adminId }) => {
  await ensureInvoiceTemplateSettingsSchema();
  const sanitized = sanitizeTemplateSettings(settings);
  await db.query(
    `INSERT INTO tbl_invoice_template_settings (_id, settings, status, updatedBy)
     VALUES ('draft', ?, 'draft', ?)
     ON DUPLICATE KEY UPDATE settings = VALUES(settings), updatedBy = VALUES(updatedBy), status = 'draft'`,
    [JSON.stringify(sanitized), adminId || null]
  );
  return getInvoiceTemplateSettings("draft");
};

export const publishInvoiceTemplateDraft = async ({ adminId }) => {
  await ensureInvoiceTemplateSettingsSchema();
  const draft = await getInvoiceTemplateSettings("draft");
  await db.query(
    `INSERT INTO tbl_invoice_template_settings (_id, settings, status, updatedBy, publishedAt)
     VALUES ('published', ?, 'published', ?, NOW())
     ON DUPLICATE KEY UPDATE settings = VALUES(settings), updatedBy = VALUES(updatedBy), publishedAt = NOW(), status = 'published'`,
    [JSON.stringify(draft.settings), adminId || null]
  );
  await db.query(
    "INSERT INTO tbl_invoice_template_versions (_id, settings, publishedBy) VALUES (?, ?, ?)",
    [generateId(), JSON.stringify(draft.settings), adminId || null]
  );
  return getInvoiceTemplateSettings("published");
};

const formatLeadTime = (hours) => {
  const numericHours = Number(hours);
  if (!Number.isFinite(numericHours) || numericHours < 0) return "Not available";
  if (numericHours >= 24) {
    const days = Math.floor(numericHours / 24);
    const remainingHours = Math.floor(numericHours % 24);
    return `${days} day${days === 1 ? "" : "s"}${remainingHours ? ` ${remainingHours} hour${remainingHours === 1 ? "" : "s"}` : ""}`;
  }
  return `${Math.floor(numericHours)} hour${Math.floor(numericHours) === 1 ? "" : "s"}`;
};

const parseRefundPolicyRules = (policy) => {
  if (!policy) return [];
  const pattern = /(\d+)% refund \(>\s*(\d+)\s*(days?|hrs?|hours?)\)/gi;
  return [...String(policy).matchAll(pattern)]
    .map((match) => {
      const percentage = Number(match[1]);
      const value = Number(match[2]);
      const unit = match[3].toLowerCase();
      const thresholdHours = unit.startsWith("day") ? value * 24 : value;
      const unitLabel = unit.startsWith("day") ? "day" : "hour";
      return {
        percentage,
        thresholdHours,
        label: `${percentage}% refund if cancelled more than ${value} ${unitLabel}${value === 1 ? "" : "s"} before booking`,
      };
    })
    .filter((rule) => Number.isFinite(rule.percentage) && Number.isFinite(rule.thresholdHours))
    .sort((a, b) => b.thresholdHours - a.thresholdHours);
};

const buildRefundExplanation = ({
  policy,
  refundPercentage,
  refundAmount,
  paidAmount,
  cancellationFee,
  cancellationLeadHours,
  cancellationReason,
}) => {
  const rules = parseRefundPolicyRules(policy);
  const numericRefundPercentage = Number(refundPercentage);
  const numericRefundAmount = Number(refundAmount || 0);
  const numericPaidAmount = Number(paidAmount || 0);
  const numericCancellationFee = Number(
    cancellationFee ?? Math.max(0, numericPaidAmount - numericRefundAmount)
  );
  const isProfessionalOrAdminCancellation = /freelancer|professional|admin|platform/i.test(String(cancellationReason || ""));
  const appliedRule = isProfessionalOrAdminCancellation && numericRefundPercentage === 100
    ? { label: "Full refund because the booking was cancelled by the platform or professional." }
    : rules.find((rule) => rule.percentage === numericRefundPercentage);

  return {
    title: "Refund Calculation",
    rows: visibleDetails([
      { label: "Cancellation Reason", value: cancellationReason || "Client cancellation" },
      { label: "Paid Amount", value: numericPaidAmount > 0 ? money(numericPaidAmount) : null },
      { label: "Refund Percentage", value: Number.isFinite(numericRefundPercentage) ? `${numericRefundPercentage}%` : null },
      { label: "Refund Amount", value: money(numericRefundAmount) },
      { label: "Non-refundable / Deducted Amount", value: money(numericCancellationFee) },
      { label: "Cancelled Before Booking", value: formatLeadTime(cancellationLeadHours) },
      { label: "Applied Rule", value: appliedRule?.label || (Number.isFinite(numericRefundPercentage) ? `${numericRefundPercentage}% refund rule applied` : null) },
      { label: "Service Policy", value: policy || "Standard marketplace cancellation rules applied." },
    ]),
  };
};

const getRefundDisplayExplanation = (payload = {}, invoice = {}) => {
  const paidAmount = Number(payload.paidAmount || invoice.amount || 0);
  const refundAmount = Number(payload.refundAmount || invoice.netAmount || invoice.amount || 0);
  const cancellationFee = Number(payload.cancellationFee ?? Math.max(0, paidAmount - refundAmount));
  const rawLeadHours = payload.cancellationLeadHours;
  const leadHours = rawLeadHours === null || rawLeadHours === undefined || rawLeadHours === ""
    ? null
    : Number(rawLeadHours);

  return buildRefundExplanation({
    policy: payload.cancellationPolicy || "",
    refundPercentage: payload.refundPercentage ?? (paidAmount > 0 ? Math.round((refundAmount / paidAmount) * 100) : 0),
    refundAmount,
    paidAmount,
    cancellationFee,
    cancellationLeadHours: Number.isFinite(leadHours) ? leadHours : null,
    cancellationReason: payload.cancellationReason || "Client refund",
  });
};

const getLogoDataUri = async () => {
  if (!logoDataUriPromise) {
    logoDataUriPromise = (async () => {
      const logoPath = await getInvoiceLogoPath();
      if (!logoPath) return "";

      return fs
        .readFile(logoPath)
        .then((buffer) => `data:image/png;base64,${buffer.toString("base64")}`)
        .catch((error) => {
          console.warn("[InvoiceService] logo could not be loaded:", error.message);
          return "";
        });
    })();
  }

  return logoDataUriPromise;
};

const invoiceTypeMeta = {
  customer_payment_receipt: {
    prefix: "IYPAY",
    title: "Client Payment Receipt",
    subject: "Your InstaYaar payment receipt",
  },
  customer_balance_receipt: {
    prefix: "IYBAL",
    title: "Client Balance Payment Receipt",
    subject: "Your InstaYaar balance payment receipt",
  },
  customer_refund_credit_note: {
    prefix: "IYCRN",
    title: "Client Refund Credit Note",
    subject: "Your InstaYaar refund credit note",
  },
  freelancer_earning_statement: {
    prefix: "IYEARN",
    title: "Yaar Earning Statement",
    subject: "Your InstaYaar earning statement",
  },
  freelancer_payout_slip: {
    prefix: "IYPAYOUT",
    title: "Yaar Payout Slip",
    subject: "Your InstaYaar payout slip",
  },
  platform_commission_invoice: {
    prefix: "IYCOMM",
    title: "Platform Commission Invoice",
    subject: "Your InstaYaar platform commission invoice",
  },
};

const isPlatformCommissionTaxInvoiceEnabled = () =>
  String(process.env.ENABLE_PLATFORM_COMMISSION_TAX_INVOICE || "").toLowerCase() === "true";

export const ensureInvoiceSchema = async () => {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS tbl_invoices (
          _id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
          invoiceNumber VARCHAR(80) NOT NULL UNIQUE,
          invoiceType ENUM(
            'customer_payment_receipt',
            'customer_balance_receipt',
            'customer_refund_credit_note',
            'freelancer_earning_statement',
            'freelancer_payout_slip',
            'platform_commission_invoice'
          ) NOT NULL,
          recipientType ENUM('user', 'expert', 'admin', 'platform') NOT NULL,
          recipientId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL,
          recipientEmail VARCHAR(255) NULL,
          recipientName VARCHAR(255) NULL,
          transactionId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL,
          bookingId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL,
          jobApplicationId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL,
          amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
          taxableAmount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
          taxAmount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
          commission DECIMAL(12,2) NOT NULL DEFAULT 0.00,
          netAmount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
          currency VARCHAR(10) NOT NULL DEFAULT 'INR',
          status ENUM('draft', 'issued', 'void') NOT NULL DEFAULT 'issued',
          sendStatus ENUM('pending', 'sent', 'failed', 'skipped') NOT NULL DEFAULT 'pending',
          pdfPath VARCHAR(500) NULL,
          payload LONGTEXT NULL,
          errorMessage TEXT NULL,
          idempotencyKey VARCHAR(191) NOT NULL UNIQUE,
          issuedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          sentAt DATETIME NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_invoices_recipient (recipientType, recipientId),
          INDEX idx_invoices_transaction (transactionId),
          INDEX idx_invoices_booking (bookingId),
          INDEX idx_invoices_job_application (jobApplicationId),
          INDEX idx_invoices_send_status (sendStatus)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await fs.mkdir(invoiceDir, { recursive: true });
      await ensureInvoiceTemplateSettingsSchema();
    })();
  }

  return schemaReadyPromise;
};

const generateInvoiceNumber = (invoiceType) => {
  const meta = invoiceTypeMeta[invoiceType] || invoiceTypeMeta.customer_payment_receipt;
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${meta.prefix}-${stamp}-${suffix}`;
};

const getInvoicePayload = (invoice) => {
  if (!invoice?.payload) return {};
  if (typeof invoice.payload === "object") return invoice.payload;

  try {
    return JSON.parse(invoice.payload);
  } catch {
    return {};
  }
};

const hydrateInvoice = (invoice) => {
  const payload = getInvoicePayload(invoice);
  const bookingCode = invoice.bookingCode || payload.bookingCode;
  return {
    ...invoice,
    originalInvoiceNumber: invoice.invoiceNumber,
    invoiceNumber: normalizeInvoiceNumber(invoice.invoiceNumber),
    bookingCode: normalizeBookingCode(bookingCode),
    itemTitle: invoice.itemTitle || payload.itemTitle,
  };
};

const getInvoicePresentation = (invoice, payload = {}) => {
  const platformProfile = payload.platformProfile || defaultInvoiceTemplateSettings;
  const isYaarIssued = payload.issuerType === "expert";
  const isPlatformTaxInvoice = invoice.invoiceType === "platform_commission_invoice";
  const isReceipt = invoice.invoiceType === "customer_payment_receipt" || invoice.invoiceType === "customer_balance_receipt";
  const accent = isYaarIssued ? "#0d9488" : isPlatformTaxInvoice ? "#2563eb" : "#ea580c";
  const badgeBg = isYaarIssued ? "#ccfbf1" : isPlatformTaxInvoice ? "#dbeafe" : "#ffedd5";
  const badgeText = isYaarIssued ? "#0f766e" : isPlatformTaxInvoice ? "#1d4ed8" : "#c2410c";

  return {
    accent,
    badgeBg,
    badgeText,
    documentTitle: payload.documentTitle || invoiceTypeMeta[invoice.invoiceType]?.title || "Invoice",
    documentSubtitle: payload.documentSubtitle || "Generated by InstaYaar Marketplace",
    issuerHeading: payload.issuerHeading || (isYaarIssued ? "Issued By (Service Provider)" : "Issued By (Platform)"),
    issuerName: payload.issuerName || platformProfile.legalName,
    issuerSubtitle: payload.issuerSubtitle || (isYaarIssued ? "Independent Yaar Partner on InstaYaar" : `${platformProfile.brandName} Marketplace`),
    issuerAddress: payload.issuerAddress || `${platformProfile.addressLine1}, ${platformProfile.addressLine2}`,
    issuerGstin: payload.issuerGstin || platformProfile.gstin,
    issuerEmail: payload.issuerEmail || platformProfile.email,
    issuerPhone: payload.issuerPhone || platformProfile.phone,
    recipientHeading: payload.recipientHeading || (isReceipt ? "Client (Paid By)" : "Billed To"),
    recipientName: payload.recipientName || invoice.recipientName || "-",
    recipientEmail: payload.recipientEmail || invoice.recipientEmail || "-",
    recipientPhone: payload.recipientPhone || "-",
    recipientAddress: payload.recipientAddress || "-",
    statusStamp: payload.statusStamp || (isReceipt ? "Payment Received" : "Invoice Issued"),
    supportText: payload.supportText || `Need help? ${platformProfile.email} | ${platformProfile.phone}`,
  };
};

export const renderInvoiceHtml = async (rawInvoice) => {
  const invoice = hydrateInvoice(rawInvoice);
  const payload = getInvoicePayload(invoice);
  const platformProfile = (await getInvoiceTemplateSettings("published")).settings;
  payload.platformProfile = platformProfile;
  const presentation = getInvoicePresentation(invoice, payload);
  const isRefundInvoice = invoice.invoiceType === "customer_refund_credit_note";
  const isPayoutInvoice = invoice.invoiceType === "freelancer_payout_slip";
  const isClientInvoice = invoice.invoiceType === "customer_payment_receipt" || invoice.invoiceType === "customer_balance_receipt";
  const paidAmount = Number(payload.paidAmount || invoice.amount || 0);
  const refundAmount = Number(payload.refundAmount || invoice.netAmount || invoice.amount || 0);
  const cancellationFee = Number(payload.cancellationFee ?? Math.max(0, paidAmount - refundAmount));
  const qrDataUrl = await QRCode.toDataURL(JSON.stringify({
    invoiceNumber: invoice.invoiceNumber,
    invoiceType: invoice.invoiceType,
    amount: invoice.amount,
    transactionId: invoice.transactionId,
    issuedAt: invoice.issuedAt,
  }));

  const templateData = {
    title: presentation.documentTitle,
    presentation,
    platformProfile,
    invoiceNumber: invoice.invoiceNumber,
    issuedAtDisplay: new Date(invoice.issuedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    recipientName: presentation.recipientName,
    recipientEmail: presentation.recipientEmail,
    transactionId: invoice.transactionId,
    bookingId: invoice.bookingId,
    jobApplicationId: invoice.jobApplicationId,
    bookingCode: invoice.bookingCode,
    qrDataUrl,
    logoDataUri: await getLogoDataUri(),
    details: payload.customDetails || visibleDetails([
      { label: "Document Type", value: invoiceTypeMeta[invoice.invoiceType]?.title || invoice.invoiceType },
      { label: "Service / Job", value: invoice.itemTitle || "-" },
      { label: isRefundInvoice ? "Refund Type" : "Payment Type", value: isRefundInvoice ? "Client Refund" : paymentTypeLabel(payload.paymentType) },
      { label: "Transaction Type", value: transactionTypeLabel(invoice.invoiceType, payload) },
      { label: "UTR / Reference", value: payload.utrNumber || invoice.transactionId || "-" },
    ]),
    amounts: payload.customAmounts || (isRefundInvoice
      ? [
        { label: "Original Amount Paid", value: money(paidAmount) },
        { label: "Refund Amount Credited", value: money(refundAmount) },
        { label: "Cancellation / Deduction Fee", value: money(cancellationFee) },
      ]
      : isClientInvoice
        ? [
          { label: "Amount Paid", value: money(invoice.amount) },
          { label: "Tax Amount", value: money(invoice.taxAmount) },
          { label: "Recorded Amount", value: money(invoice.netAmount || invoice.amount) },
        ]
      : [
        { label: isPayoutInvoice ? "Gross Payout Request" : "Gross Amount", value: money(invoice.amount) },
          { label: "Platform Commission", value: money(invoice.commission) },
          { label: "Tax Amount", value: money(invoice.taxAmount) },
          { label: isPayoutInvoice ? "Net Payout Amount" : "Net Paid Amount", value: money(invoice.netAmount || invoice.amount) },
      ]),
    refundExplanation: isRefundInvoice ? getRefundDisplayExplanation(payload, invoice) : null,
    totalLabel: payload.totalLabel || (isRefundInvoice ? "Refund Credit Amount" : isPayoutInvoice ? "Net Payout Amount" : "Recorded Amount"),
    totalDisplay: payload.totalDisplay || money(invoice.netAmount || invoice.amount),
    note: payload.note || (isRefundInvoice
      ? "This credit note records a customer refund for a cancelled booking. It is not a new customer payment receipt. Keep this document for refund reconciliation and support records."
      : "This is a system-generated document. GST treatment, IRN/e-invoice applicability, input tax credit, and platform commission tax handling depend on the registered business profile and applicable law. Keep this document for your records."),
  };

  return ejs.renderFile(await getInvoiceTemplatePath(), templateData, { async: true });
};

export const renderPreviewBookingInvoiceHtml = async (data, docType) => {
  const now = new Date();
  const platformProfile = (await getInvoiceTemplateSettings("published")).settings;
  const common = {
    _id: `preview-${docType}`,
    transactionId: data.transactionId,
    bookingId: data.bookingCode,
    bookingCode: data.bookingCode,
    jobApplicationId: null,
    amount: Number(data.serviceAmount || 0),
    taxableAmount: Number(data.serviceAmount || 0),
    taxAmount: 0,
    commission: 0,
    netAmount: Number(data.serviceAmount || 0),
    currency: "INR",
    status: "issued",
    sendStatus: "skipped",
    issuedAt: now,
    itemTitle: data.serviceName,
  };

  if (docType === "expertInvoice") {
    return renderInvoiceHtml({
      ...common,
      invoiceNumber: data.invoiceNumber,
      invoiceType: "freelancer_earning_statement",
      recipientType: "user",
      recipientName: data.customerName,
      recipientEmail: data.customerEmail,
      payload: {
        documentTitle: "Yaar Service Invoice",
        documentSubtitle: "Full service invoice issued by the independent Yaar",
        issuerType: "expert",
        issuerHeading: "Issued By (Service Provider)",
        issuerName: data.expertName,
        issuerSubtitle: "Independent Yaar Partner on InstaYaar",
        issuerAddress: data.expertAddress,
        issuerGstin: data.expertGstin,
        issuerEmail: data.expertEmail,
        issuerPhone: data.expertPhone,
        recipientHeading: "Billed To (Client)",
        recipientName: data.customerName,
        recipientEmail: data.customerEmail,
        recipientPhone: data.customerPhone,
        recipientAddress: data.customerAddress,
        statusStamp: "Invoice Paid",
        customDetails: visibleDetails([
          { label: "Booking Reference", value: data.bookingCode },
          { label: "Service Date", value: data.serviceDate },
          { label: "Service / Job", value: data.serviceName },
          { label: "Platform Marketplace", value: platformProfile.brandName },
        ]),
        customAmounts: [
          { label: data.serviceName || "Service Amount", value: money(data.serviceAmount) },
          { label: "Taxes / GST", value: money(data.serviceTax) },
        ],
        totalLabel: "Total Invoice Value",
        totalDisplay: money(data.totalInvoice),
        note: platformProfile.expertInvoiceNote,
      },
    });
  }

  if (docType === "taxInvoice") {
    return renderInvoiceHtml({
      ...common,
      invoiceNumber: data.commissionInvoiceNumber,
      invoiceType: "platform_commission_invoice",
      recipientType: "expert",
      recipientName: data.expertName,
      recipientEmail: data.expertEmail,
      amount: Number(data.commissionFee || 0),
      taxableAmount: Number(data.commissionFee || 0),
      taxAmount: Number(data.commissionCgst || 0) + Number(data.commissionSgst || 0),
      commission: Number(data.commissionFee || 0),
      netAmount: Number(data.totalPlatformFee || 0),
      payload: {
        documentTitle: "Platform Tax Invoice",
        documentSubtitle: "Tax invoice for platform fee / commission",
        recipientHeading: "Billed To (Yaar)",
        recipientName: data.expertName,
        recipientEmail: data.expertEmail,
        recipientPhone: data.expertPhone,
        recipientAddress: data.expertAddress,
        statusStamp: "Tax Invoice",
        customDetails: visibleDetails([
          { label: "Booking Reference", value: data.bookingCode },
          { label: "Service / Job", value: data.serviceName },
          { label: "SAC Code", value: platformProfile.sacCode },
          { label: "Transaction Reference", value: data.transactionId },
        ]),
        customAmounts: [
          { label: "Platform Fee / Commission", value: money(data.commissionFee) },
          { label: "CGST @ 9%", value: money(data.commissionCgst) },
          { label: "SGST @ 9%", value: money(data.commissionSgst) },
        ],
        totalLabel: "Total Platform Fee",
        totalDisplay: money(data.totalPlatformFee),
        note: platformProfile.platformTaxInvoiceNote,
      },
    });
  }

  return renderInvoiceHtml({
    ...common,
    invoiceNumber: data.receiptNumber,
    invoiceType: "customer_payment_receipt",
    recipientType: "user",
    recipientName: data.customerName,
    recipientEmail: data.customerEmail,
    amount: Number(data.totalPaid || 0),
    taxableAmount: Number(data.convenienceFee || 0),
    taxAmount: Number(data.platformCgst || 0) + Number(data.platformSgst || 0),
    netAmount: Number(data.totalPaid || 0),
    payload: {
      documentTitle: "Client Payment Receipt",
      documentSubtitle: "Payment acknowledgment under aggregator model",
      recipientHeading: "Client (Paid By)",
      recipientName: data.customerName,
      recipientEmail: data.customerEmail,
      recipientPhone: data.customerPhone,
      recipientAddress: data.customerAddress,
      statusStamp: "Payment Received",
      customDetails: visibleDetails([
        { label: "Booking Reference", value: data.bookingCode },
        { label: "Service Yaar", value: data.expertName },
        { label: "Service / Job", value: data.serviceName },
        { label: "Payment Method", value: data.paymentMethod },
        { label: "Transaction Reference", value: data.transactionId },
      ]),
      customAmounts: [
        { label: "Service Fee Collected on Behalf of Yaar", value: money(data.serviceAmount) },
        { label: "Platform Convenience Fee", value: money(data.convenienceFee) },
        { label: "CGST @ 9% on Platform Fee", value: money(data.platformCgst) },
        { label: "SGST @ 9% on Platform Fee", value: money(data.platformSgst) },
      ],
      totalLabel: "Total Paid",
      totalDisplay: money(data.totalPaid),
      note: platformProfile.receiptNote,
    },
  });
};

const createPdf = async (invoice) => {
  const html = await renderInvoiceHtml(invoice);
  const fileName = `${safeName(invoice.invoiceNumber)}.pdf`;
  const pdfPath = path.join(invoiceDir, fileName);
  let buffer;
  try {
    buffer = await pdf.generatePdf({ content: html }, { format: "A4", printBackground: true });
  } catch (error) {
    console.error("[InvoiceService] Chromium PDF generation failed; using fallback PDF:", {
      invoiceId: invoice?._id,
      invoiceNumber: invoice?.invoiceNumber,
      message: error?.message,
    });
    buffer = buildFallbackInvoicePdf(invoice);
  }
  await fs.writeFile(pdfPath, buffer);
  return pdfPath;
};

const fileExists = async (filePath) => {
  if (!filePath) return false;
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
};

export const getInvoiceById = async (invoiceId) => {
  await ensureInvoiceSchema();
  const rows = await db.query("SELECT * FROM tbl_invoices WHERE _id = ? LIMIT 1", [invoiceId]);
  return rows?.length ? hydrateInvoice(rows[0]) : null;
};

export const ensureInvoicePdf = async (invoice) => {
  await ensureInvoiceSchema();
  const hydratedInvoice = hydrateInvoice(invoice);

  if (hydratedInvoice.pdfPath && await fileExists(hydratedInvoice.pdfPath)) {
    return hydratedInvoice.pdfPath;
  }

  try {
    const pdfPath = await createPdf(hydratedInvoice);
    await db.query("UPDATE tbl_invoices SET pdfPath = ?, errorMessage = NULL WHERE _id = ?", [pdfPath, hydratedInvoice._id]);
    return pdfPath;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invoice PDF generation failed";
    await db.query("UPDATE tbl_invoices SET errorMessage = ? WHERE _id = ?", [
      message,
      hydratedInvoice._id,
    ]);
    throw error;
  }
};

export const regenerateInvoicePdf = async (invoiceId) => {
  const invoice = await getInvoiceById(invoiceId);
  if (!invoice) return { found: false };

  if (invoice.pdfPath && await fileExists(invoice.pdfPath)) {
    await fs.unlink(invoice.pdfPath).catch(() => undefined);
  }

  const pdfPath = await createPdf(invoice);
  await db.query("UPDATE tbl_invoices SET pdfPath = ?, updated_at = CURRENT_TIMESTAMP WHERE _id = ?", [
    pdfPath,
    invoice._id,
  ]);

  return { found: true, invoice: hydrateInvoice({ ...invoice, pdfPath }), pdfPath };
};

const createInvoice = async (input) => {
  await ensureInvoiceSchema();

  if (input.invoiceType === "platform_commission_invoice" && !isPlatformCommissionTaxInvoiceEnabled()) {
    throw new Error("Platform commission tax invoice is disabled until GST/CA rules are finalized");
  }

  const existing = await db.query("SELECT * FROM tbl_invoices WHERE idempotencyKey = ? LIMIT 1", [input.idempotencyKey]);
  if (existing?.length) return hydrateInvoice(existing[0]);

  const _id = generateId();
  const invoiceNumber = generateInvoiceNumber(input.invoiceType);
  const issuedAt = new Date();
  const payload = JSON.stringify(input.payload || {});

  await db.query(
    `INSERT INTO tbl_invoices (
      _id, invoiceNumber, invoiceType, recipientType, recipientId, recipientEmail, recipientName,
      transactionId, bookingId, jobApplicationId, amount, taxableAmount, taxAmount, commission,
      netAmount, currency, sendStatus, payload, idempotencyKey, issuedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
    [
      _id,
      invoiceNumber,
      input.invoiceType,
      input.recipientType,
      input.recipientId || null,
      input.recipientEmail || null,
      input.recipientName || null,
      input.transactionId || null,
      input.bookingId || null,
      input.jobApplicationId || null,
      Number(input.amount || 0),
      Number(input.taxableAmount || input.amount || 0),
      Number(input.taxAmount || 0),
      Number(input.commission || 0),
      Number(input.netAmount ?? input.amount ?? 0),
      input.currency || "INR",
      payload,
      input.idempotencyKey,
      issuedAt,
    ]
  );

  return {
    _id,
    invoiceNumber,
    issuedAt,
    ...input,
  };
};

export const sendInvoice = async (invoice, options = {}) => {
  if (!options.force && ["sent", "skipped"].includes(invoice.sendStatus)) {
    return { sent: invoice.sendStatus === "sent", skipped: invoice.sendStatus === "skipped", alreadyProcessed: true };
  }

  if (!invoice.recipientEmail) {
    await db.query("UPDATE tbl_invoices SET sendStatus = 'skipped', errorMessage = ? WHERE _id = ?", [
      "Recipient email is missing",
      invoice._id,
    ]);
    return { sent: false, skipped: true };
  }

  try {
    const displayInvoiceNumber = normalizeInvoiceNumber(invoice.invoiceNumber);
    const pdfPath = await ensureInvoicePdf(invoice);
    await sendEmail({
      to: invoice.recipientEmail,
      subject: invoiceTypeMeta[invoice.invoiceType]?.subject || "Your InstaYaar invoice",
      html: `
        <p>Hello ${escapeHtml(invoice.recipientName || "there")},</p>
        <p>Your InstaYaar document <strong>${escapeHtml(displayInvoiceNumber)}</strong> is attached.</p>
        <p>Amount: <strong>${escapeHtml(money(invoice.netAmount || invoice.amount))}</strong></p>
      `,
      attachments: [{ filename: path.basename(pdfPath), path: pdfPath }],
    });

    await db.query("UPDATE tbl_invoices SET sendStatus = 'sent', sentAt = NOW(), pdfPath = ? WHERE _id = ?", [
      pdfPath,
      invoice._id,
    ]);
    return { sent: true, pdfPath };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invoice email could not be sent";
    await db.query("UPDATE tbl_invoices SET sendStatus = 'failed', errorMessage = ? WHERE _id = ?", [
      message,
      invoice._id,
    ]);
    console.error("[InvoiceService] invoice send failed:", {
      invoiceNumber: invoice.invoiceNumber,
      recipientEmail: invoice.recipientEmail,
      error: message,
    });
    return { sent: false, error: message };
  }
};

export const resendInvoiceById = async (invoiceId) => {
  const invoice = await getInvoiceById(invoiceId);
  if (!invoice) return { found: false };
  const result = await sendInvoice(invoice, { force: true });
  return { found: true, invoice, ...result };
};

const createAndSendInvoice = async (input) => {
  const invoice = await createInvoice(input);
  return sendInvoice(invoice);
};

const fullName = (...parts) => parts.filter(Boolean).join(" ").trim();

const createServicePaymentInvoices = async ({ bookingId, transactionId }) => {
  const rows = await db.query(
    `SELECT t.*, t.bookingId AS bookingCode,
            t._id AS transaction_id, t.amount AS transaction_amount, t.commission AS transaction_commission,
            t.freelancerAmount AS transaction_freelancer_amount, t.type AS transaction_type,
            COALESCE(t.description, 'InstaYaar Booking') AS service_title,
            u._id AS user_id, u.firstName AS user_firstName, u.lastName AS user_lastName, u.email AS user_email, u.phoneNumber AS user_phoneNumber,
            f._id AS freelancer_id, f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName, f.email AS freelancer_email, f.phoneNumber AS freelancer_phoneNumber, f.serviceLocation AS freelancer_address
     FROM tbl_transactions t
     LEFT JOIN tbl_clients u ON u._id = t.userId
     LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
     WHERE t._id = ?
     LIMIT 1`,
    [transactionId]
  );

  if (!rows?.length) {
    console.warn("[InvoiceService] service payment invoice skipped: source not found", { bookingId, transactionId });
    return;
  }

  const row = rows[0];
  const amount = Number(row.transaction_amount || 0);
  const commission = Number(row.transaction_commission || 0);
  const freelancerAmount = Number(row.transaction_freelancer_amount || Math.max(0, amount - commission));
  const common = {
    transactionId,
    bookingId,
    amount,
    commission,
    currency: "INR",
    payload: {
      bookingCode: row.bookingCode,
      itemTitle: row.service_title,
      paymentType: row.paymentType,
      transactionType: row.transaction_type,
    },
    bookingCode: row.bookingCode,
    itemTitle: row.service_title,
  };

  await Promise.all([
    createAndSendInvoice({
      ...common,
      invoiceType: "customer_payment_receipt",
      recipientType: "user",
      recipientId: row.user_id,
      recipientEmail: row.user_email,
      recipientName: fullName(row.user_firstName, row.user_lastName) || "Client",
      netAmount: amount,
      payload: {
        ...common.payload,
        recipientPhone: row.user_phoneNumber || "-",
        recipientAddress: "-",
      },
      idempotencyKey: `service:${transactionId}:customer_payment_receipt`,
    }),
    createAndSendInvoice({
      ...common,
      invoiceType: "freelancer_earning_statement",
      recipientType: "expert",
      recipientId: row.freelancer_id,
      recipientEmail: row.freelancer_email,
      recipientName: fullName(row.freelancer_firstName, row.freelancer_lastName) || "Yaar",
      netAmount: freelancerAmount,
      payload: {
        ...common.payload,
        recipientPhone: row.freelancer_phoneNumber || "-",
        recipientAddress: row.freelancer_address || "-",
      },
      idempotencyKey: `service:${transactionId}:freelancer_earning_statement`,
    }),
  ]);
};

const createJobPaymentInvoices = async ({ jobApplicationId, transactionId }) => {
  const rows = await db.query(
    `SELECT t.*, t.bookingId AS bookingCode,
            t._id AS transaction_id, t.amount AS transaction_amount, t.commission AS transaction_commission,
            t.freelancerAmount AS transaction_freelancer_amount, t.type AS transaction_type,
            COALESCE(t.description, 'InstaYaar Booking') AS job_title,
            u._id AS user_id, u.firstName AS user_firstName, u.lastName AS user_lastName, u.email AS user_email, u.phoneNumber AS user_phoneNumber,
            f._id AS freelancer_id, f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName, f.email AS freelancer_email, f.phoneNumber AS freelancer_phoneNumber, f.serviceLocation AS freelancer_address
     FROM tbl_transactions t
     LEFT JOIN tbl_clients u ON u._id = t.userId
     LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
     WHERE t._id = ?
     LIMIT 1`,
    [transactionId]
  );

  if (!rows?.length) {
    console.warn("[InvoiceService] job payment invoice skipped: source not found", { jobApplicationId, transactionId });
    return;
  }

  const row = rows[0];
  const amount = Number(row.transaction_amount || row.bidAmount || 0);
  const commission = Number(row.transaction_commission || 0);
  const freelancerAmount = Number(row.transaction_freelancer_amount || Math.max(0, amount - commission));
  const common = {
    transactionId,
    jobApplicationId,
    amount,
    commission,
    currency: "INR",
    payload: {
      bookingCode: row.bookingCode,
      itemTitle: row.job_title,
      paymentType: row.paymentType,
      transactionType: row.transaction_type,
    },
    bookingCode: row.bookingCode,
    itemTitle: row.job_title,
  };

  await Promise.all([
    createAndSendInvoice({
      ...common,
      invoiceType: "customer_payment_receipt",
      recipientType: "user",
      recipientId: row.user_id,
      recipientEmail: row.user_email,
      recipientName: fullName(row.user_firstName, row.user_lastName) || "Client",
      netAmount: amount,
      payload: {
        ...common.payload,
        recipientPhone: row.user_phoneNumber || "-",
        recipientAddress: row.location || "-",
      },
      idempotencyKey: `job:${transactionId}:customer_payment_receipt`,
    }),
    createAndSendInvoice({
      ...common,
      invoiceType: "freelancer_earning_statement",
      recipientType: "expert",
      recipientId: row.freelancer_id,
      recipientEmail: row.freelancer_email,
      recipientName: fullName(row.freelancer_firstName, row.freelancer_lastName) || "Yaar",
      netAmount: freelancerAmount,
      payload: {
        ...common.payload,
        recipientPhone: row.freelancer_phoneNumber || "-",
        recipientAddress: row.freelancer_address || "-",
      },
      idempotencyKey: `job:${transactionId}:freelancer_earning_statement`,
    }),
  ]);
};

const createFreelancerPayoutSlip = async ({ transactionId }) => {
  const rows = await db.query(
    `SELECT t.*,
            f._id AS freelancer_id, f.firstName AS freelancer_firstName, f.lastName AS freelancer_lastName,
            f.email AS freelancer_email, f.phoneNumber AS freelancer_phoneNumber, f.serviceLocation AS freelancer_address
     FROM tbl_transactions t
     LEFT JOIN tbl_yaars f ON f._id = t.freelancerId
     WHERE t._id = ?
     LIMIT 1`,
    [transactionId]
  );

  if (!rows?.length) {
    console.warn("[InvoiceService] payout slip skipped: transaction not found", { transactionId });
    return;
  }

  const row = rows[0];
  const grossAmount = Number(row.amount || 0);
  const commission = Number(row.commission || 0);
  const netAmount = Number(row.freelancerAmount || Math.max(0, grossAmount - commission));

  await createAndSendInvoice({
    invoiceType: "freelancer_payout_slip",
    recipientType: "expert",
    recipientId: row.freelancer_id,
    recipientEmail: row.freelancer_email,
    recipientName: fullName(row.freelancer_firstName, row.freelancer_lastName) || "Yaar",
    transactionId,
    amount: grossAmount,
    commission,
    netAmount,
    currency: "INR",
    payload: {
      payoutStatus: row.status,
      bookingStatus: row.bookingStatus,
      utrNumber: row.utrNumber,
      processDate: row.processDate,
      withdrawMethod: row.withdrawMethod,
      recipientPhone: row.freelancer_phoneNumber || "-",
      recipientAddress: row.freelancer_address || "-",
    },
    itemTitle: row.description || "Yaar payout",
    idempotencyKey: `payout:${transactionId}:freelancer_payout_slip`,
  });
};

const createServiceRefundCreditNote = async ({
  bookingId,
  transactionId,
  refundAmount,
  refundPercentage,
  amountPaid,
  cancellationFee,
  cancellationPolicy,
  cancellationLeadHours,
  cancellationReason,
}) => {
  const rows = await db.query(
    `SELECT t.*, t.bookingId AS bookingCode,
            t._id AS transaction_id, t.refundAmount AS transaction_refund_amount, t.amount AS transaction_amount,
            COALESCE(t.description, 'InstaYaar Service') AS service_title, '' AS service_cancellation_policy,
            u._id AS user_id, u.firstName AS user_firstName, u.lastName AS user_lastName, u.email AS user_email, u.phoneNumber AS user_phoneNumber
     FROM tbl_transactions t
     LEFT JOIN tbl_clients u ON u._id = t.userId
     WHERE t._id = ?
     LIMIT 1`,
    [transactionId]
  );

  if (!rows?.length) {
    console.warn("[InvoiceService] service refund credit note skipped: source not found", { bookingId, transactionId });
    return;
  }

  const row = rows[0];
  const amount = Number(refundAmount ?? row.transaction_refund_amount ?? row.userRefundAmount ?? 0);
  if (amount <= 0) return;
  const paidAmount = Number(amountPaid ?? row.price ?? row.transaction_amount ?? amount);
  const refundPercent = Number(refundPercentage ?? (paidAmount > 0 ? Math.round((amount / paidAmount) * 100) : 0));
  const policy = cancellationPolicy || row.service_cancellation_policy || row.cancellationPolicy || "";
  const leadHours = cancellationLeadHours === null || cancellationLeadHours === undefined || cancellationLeadHours === ""
    ? null
    : Number(cancellationLeadHours);
  const refundExplanation = buildRefundExplanation({
    policy,
    refundPercentage: refundPercent,
    refundAmount: amount,
    paidAmount,
    cancellationFee,
    cancellationLeadHours: Number.isFinite(leadHours) ? leadHours : null,
    cancellationReason: cancellationReason || "Client cancelled the service booking",
  });

  await createAndSendInvoice({
    invoiceType: "customer_refund_credit_note",
    recipientType: "user",
    recipientId: row.user_id,
    recipientEmail: row.user_email,
    recipientName: fullName(row.user_firstName, row.user_lastName) || "Client",
    transactionId,
    bookingId,
    amount,
    netAmount: amount,
    currency: "INR",
    payload: {
      bookingCode: row.bookingCode,
      itemTitle: row.service_title,
      refundAmount: amount,
      refundPercentage: refundPercent,
      paidAmount,
      cancellationFee: Number(cancellationFee ?? Math.max(0, paidAmount - amount)),
      cancellationPolicy: policy,
      cancellationLeadHours: Number.isFinite(leadHours) ? leadHours : null,
      cancellationReason: cancellationReason || "Client cancelled the service booking",
      refundExplanation,
      paymentStatus: row.paymentStatus,
      recipientPhone: row.user_phoneNumber || "-",
      recipientAddress: "-",
    },
    bookingCode: row.bookingCode,
    itemTitle: row.service_title,
    idempotencyKey: `service:${transactionId}:customer_refund_credit_note`,
  });
};

const createJobRefundCreditNote = async ({ jobApplicationId, transactionId, refundAmount }) => {
  const rows = await db.query(
    `SELECT t.*, t.bookingId AS bookingCode,
            t._id AS transaction_id, t.refundAmount AS transaction_refund_amount,
            COALESCE(t.description, 'InstaYaar Booking') AS job_title,
            u._id AS user_id, u.firstName AS user_firstName, u.lastName AS user_lastName, u.email AS user_email, u.phoneNumber AS user_phoneNumber
     FROM tbl_transactions t
     LEFT JOIN tbl_clients u ON u._id = t.userId
     WHERE t._id = ?
     LIMIT 1`,
    [transactionId]
  );

  if (!rows?.length) {
    console.warn("[InvoiceService] job refund credit note skipped: source not found", { jobApplicationId, transactionId });
    return;
  }

  const row = rows[0];
  const amount = Number(refundAmount ?? row.transaction_refund_amount ?? row.bidAmount ?? 0);
  if (amount <= 0) return;

  await createAndSendInvoice({
    invoiceType: "customer_refund_credit_note",
    recipientType: "user",
    recipientId: row.user_id,
    recipientEmail: row.user_email,
    recipientName: fullName(row.user_firstName, row.user_lastName) || "Client",
    transactionId,
    jobApplicationId,
    amount,
    netAmount: amount,
    currency: "INR",
    payload: {
      bookingCode: row.bookingCode,
      itemTitle: row.job_title,
      refundAmount: amount,
      paymentStatus: row.paymentStatus,
      recipientPhone: row.user_phoneNumber || "-",
      recipientAddress: row.location || "-",
    },
    bookingCode: row.bookingCode,
    itemTitle: row.job_title,
    idempotencyKey: `job:${transactionId}:customer_refund_credit_note`,
  });
};

export const queueInvoiceGeneration = (event) => {
  setImmediate(async () => {
    try {
      if (event.source === "service_payment") {
        await createServicePaymentInvoices(event);
      } else if (event.source === "job_payment") {
        await createJobPaymentInvoices(event);
      } else if (event.source === "freelancer_payout_paid") {
        await createFreelancerPayoutSlip(event);
      } else if (event.source === "service_refund") {
        await createServiceRefundCreditNote(event);
      } else if (event.source === "job_refund") {
        await createJobRefundCreditNote(event);
      }
    } catch (error) {
      console.error("[InvoiceService] async invoice generation failed:", {
        event,
        error: error.message,
      });
    }
  });
};
