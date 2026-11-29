import crypto from "crypto";
import fs from "fs";
import db from "../../config/db.js";
import { uploadToBunny, deletefromBunny } from "../../utils/bunnyUploader.js";
import { AdminNotificationService } from "../../utils/notificationService.js";

const generateId = () => crypto.randomBytes(12).toString("hex");
let portfolioSchemaReady = null;

const ensurePortfolioSchema = async () => {
  if (!portfolioSchemaReady) {
    portfolioSchemaReady = (async () => {
      const categoryColumn = await db.query("SHOW COLUMNS FROM tbl_portfolios LIKE 'categoryId'");
      if (!categoryColumn || categoryColumn.length === 0) {
        await db.query(
          `ALTER TABLE tbl_portfolios
           ADD COLUMN categoryId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER freelancerId,
           ADD INDEX idx_portfolio_category (categoryId)`
        );
      }

      const imageColumn = await db.query("SHOW COLUMNS FROM tbl_portfolios LIKE 'image'");
      if (!imageColumn || imageColumn.length === 0) {
        await db.query("ALTER TABLE tbl_portfolios ADD COLUMN image VARCHAR(500) NULL AFTER images");
      }

      const imageFileIdColumn = await db.query("SHOW COLUMNS FROM tbl_portfolios LIKE 'imageFileId'");
      if (!imageFileIdColumn || imageFileIdColumn.length === 0) {
        await db.query("ALTER TABLE tbl_portfolios ADD COLUMN imageFileId VARCHAR(255) NULL AFTER image");
      }

      const statusColumn = await db.query("SHOW COLUMNS FROM tbl_portfolios LIKE 'status'");
      if (!statusColumn || statusColumn.length === 0) {
        await db.query("ALTER TABLE tbl_portfolios ADD COLUMN status ENUM('pending','approved','active','rejected') DEFAULT 'pending' AFTER description");
      } else if (!String(statusColumn[0]?.Type || "").includes("approved")) {
        await db.query("ALTER TABLE tbl_portfolios MODIFY COLUMN status ENUM('pending','approved','active','rejected') DEFAULT 'pending'");
      }
    })().catch((error) => {
      portfolioSchemaReady = null;
      throw error;
    });
  }

  return portfolioSchemaReady;
};

const safeJsonParse = (val) => {
  if (!val) return [];
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return [];
    }
  }
  return val;
};

const ensureArray = (value) => (Array.isArray(value) ? value : []);

export const getMyPortfoliosController = async (req, res) => {
  const freelancerId = req.userId;

  try {
    await ensurePortfolioSchema();
    const result = await db.query(
      `SELECT p.*, c.name as categoryName 
      FROM tbl_portfolios p
      LEFT JOIN tbl_categories c ON p.categoryId = c._id
      WHERE p.freelancerId = ? 
      ORDER BY p.created_at DESC`,
      [freelancerId]
    );

    result.forEach((p) => {
      p.images = safeJsonParse(p.images);
      p.videos = safeJsonParse(p.videos);
      if (p.categoryId) {
        p.categoryId = {
          _id: p.categoryId,
          name: p.categoryName,
        };
      }
      delete p.categoryName;
    });

    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const createPortfolioController = async (req, res) => {
  const freelancerId = req.userId;
  const { categoryId, title, description } = req.body;

  if (!title) {
    return res.status(400).json({ message: "Portfolio title is required" });
  }

  try {
    await ensurePortfolioSchema();
    const _id = generateId();
    await db.query(
      `INSERT INTO tbl_portfolios (_id, freelancerId, categoryId, title, description, images, videos) 
      VALUES (?, ?, ?, ?, ?, '[]', '[]')`,
      [_id, freelancerId, categoryId || null, title, description || ""]
    );

    const created = (await db.query("SELECT * FROM tbl_portfolios WHERE _id = ?", [_id]))[0];
    return res.status(201).json(created);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const uploadPortfolioImageController = async (req, res) => {
  const freelancerId = req.userId;
  const { id } = req.params;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ message: "No file uploaded" });
  }

  try {
    await ensurePortfolioSchema();
    const portfolios = await db.query("SELECT * FROM tbl_portfolios WHERE _id = ? AND freelancerId = ?", [id, freelancerId]);
    if (!portfolios || portfolios.length === 0) {
      return res.status(404).json({ message: "Portfolio not found" });
    }

    const { url, fileName } = await uploadToBunny(file.path, file.originalname, "portfolio");

    // Append image to images list in JSON array
    const portfolio = portfolios[0];
    const currentImages = ensureArray(safeJsonParse(portfolio.images));
    currentImages.push(url);

    // Keep single image fields compatible and set portfolio status
    await db.query(
      "UPDATE tbl_portfolios SET images = ?, image = ?, imageFileId = ?, status = 'pending' WHERE _id = ?",
      [JSON.stringify(currentImages), url, fileName, id]
    );

    // Updating gallery photos triggers Yaar account pending verification
    await db.query(
      "UPDATE tbl_yaars SET status = 'pending', adminRejectionReason = NULL, adminRejectedAt = NULL WHERE _id = ?",
      [freelancerId]
    );

    const [expert] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
    const expertName = [expert?.firstName, expert?.lastName].filter(Boolean).join(" ").trim() || expert?.displayName || "Yaar";

    try {
      await AdminNotificationService.sendToAdmins("expert", {
        title: "Yaar Portfolio Photos Updated",
        body: `${expertName} has updated their gallery / portfolio photos for admin review.`,
        data: {
          freelancerId,
          reviewType: "portfolio_photos",
          portfolioId: id,
        },
      });
    } catch (notifErr) {
      console.warn("Portfolio notification error (ignored):", notifErr.message);
    }

    const updated = (await db.query("SELECT * FROM tbl_portfolios WHERE _id = ?", [id]))[0];
    updated.images = safeJsonParse(updated.images);

    return res.status(200).json(updated);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  } finally {
    if (file?.path) {
      fs.promises.unlink(file.path).catch((cleanupError) => {
        console.warn("Failed to remove temporary portfolio upload:", cleanupError.message);
      });
    }
  }
};

export const deletePortfolioController = async (req, res) => {
  const freelancerId = req.userId;
  const { id } = req.params;

  try {
    await ensurePortfolioSchema();
    const portfolios = await db.query("SELECT * FROM tbl_portfolios WHERE _id = ? AND freelancerId = ?", [id, freelancerId]);
    if (!portfolios || portfolios.length === 0) {
      return res.status(404).json({ message: "Portfolio not found" });
    }

    const portfolio = portfolios[0];
    if (portfolio.imageFileId) {
      try {
        await deletefromBunny(portfolio.imageFileId, "portfolio");
      } catch (err) {
        console.warn("Error deleting portfolio file:", err);
      }
    }

    await db.query("DELETE FROM tbl_portfolios WHERE _id = ? AND freelancerId = ?", [id, freelancerId]);
    return res.status(200).json({ message: "Portfolio deleted successfully" });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
