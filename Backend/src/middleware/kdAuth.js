import jwt from "jsonwebtoken";
import db from "../config/db.js";

const JWT_SECRET = process.env.JWT_SECRET_USER || "javaScriptIsFundkyldkdladkladjfljalsdjf";

export const getCurrentClient = async (req, res, next) => {
  try {
    let token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ message: "No token provided, authorization denied" });
    }

    token = token.replace("Bearer ", "");
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.id) {
      return res.status(401).json({ message: "Invalid token" });
    }

    if (!["employer", "user", "client"].includes(decoded.type)) {
      return res.status(401).json({ message: "Access denied" });
    }

    // Verify active status in database. Inactive means soft-deleted and must not keep using old tokens.
    const users = await db.query(
      "SELECT * FROM tbl_clients WHERE _id = ? AND status NOT IN ('suspended', 'deleted', 'inActive', 'inactive')",
      [decoded.id]
    );

    if (!users || users.length === 0) {
      return res.status(401).json({ message: "User not found, inactive, or suspended" });
    }

    req.userId = decoded.id;
    req.user = users[0];
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

export const getCurrentClientIncludingSuspended = async (req, res, next) => {
  try {
    let token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ message: "No token provided, authorization denied" });
    }

    token = token.replace("Bearer ", "");
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.id) {
      return res.status(401).json({ message: "Invalid token" });
    }

    if (!["employer", "user", "client"].includes(decoded.type)) {
      return res.status(401).json({ message: "Access denied" });
    }

    const users = await db.query(
      "SELECT * FROM tbl_clients WHERE _id = ? AND status != 'deleted'",
      [decoded.id]
    );

    if (!users || users.length === 0) {
      return res.status(401).json({ message: "User not found" });
    }

    req.userId = decoded.id;
    req.user = users[0];
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

export const getCurrentFreelancer = async (req, res, next) => {
  try {
    let token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ message: "No token provided, authorization denied" });
    }

    token = token.replace("Bearer ", "");
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.id) {
      return res.status(401).json({ message: "Invalid token" });
    }

    if (!["expert", "freelancer", "yaar"].includes(decoded.type)) {
      return res.status(401).json({ message: "Access denied" });
    }

    // Verify active status in database
    const experts = await db.query(
      "SELECT * FROM tbl_yaars WHERE _id = ? AND status NOT IN ('suspended', 'deleted', 'inActive', 'inactive')",
      [decoded.id]
    );

    if (!experts || experts.length === 0) {
      return res.status(401).json({ message: "Yaar not found, inactive, or suspended" });
    }

    req.userId = decoded.id;
    req.freelancer = experts[0];
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

export const getCurrentFreelancerIncludingSuspended = async (req, res, next) => {
  try {
    let token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ message: "No token provided, authorization denied" });
    }

    token = token.replace("Bearer ", "");
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.id) {
      return res.status(401).json({ message: "Invalid token" });
    }

    if (!["expert", "freelancer", "yaar"].includes(decoded.type)) {
      return res.status(401).json({ message: "Access denied" });
    }

    const experts = await db.query(
      "SELECT * FROM tbl_yaars WHERE _id = ? AND status != 'deleted'",
      [decoded.id]
    );

    if (!experts || experts.length === 0) {
      return res.status(401).json({ message: "Yaar not found" });
    }

    req.userId = decoded.id;
    req.freelancer = experts[0];
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

const truthy = (value) => value === true || value === 1 || value === "1" || value === "true";

export const requireActiveFreelancer = async (req, res, next) => {
  const expert = req.freelancer;
  if (!expert || expert.status !== "active") {
    return res.status(403).json({
      message: "Complete Yaar onboarding and admin verification before using marketplace features",
      code: "YAAR_ONBOARDING_REQUIRED",
    });
  }

  if (!(truthy(expert.isAadharVerified) || truthy(expert.isVerified))) {
    return res.status(403).json({
      message: "Aadhaar verification is required before using marketplace features",
      code: "YAAR_VERIFICATION_REQUIRED",
    });
  }

  next();
};

export const isUserId = async (req, res, next) => {
  try {
    let token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ message: "No token provided, authorization denied" });
    }

    token = token.replace("Bearer ", "");
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.id) {
      return res.status(401).json({ message: "Invalid token" });
    }

    req.userId = decoded.id;
    req.userType = ["employer", "user", "client"].includes(decoded.type) ? "Client" : "Yaar";

    if (["employer", "user", "client"].includes(decoded.type)) {
      const employers = await db.query("SELECT * FROM tbl_clients WHERE _id = ? AND status != 'deleted'", [decoded.id]);
      if (!employers || employers.length === 0) {
        return res.status(401).json({ message: "Client not found" });
      }
      req.user = employers[0];
    } else {
      const experts = await db.query("SELECT * FROM tbl_yaars WHERE _id = ? AND status != 'deleted'", [decoded.id]);
      if (!experts || experts.length === 0) {
        return res.status(401).json({ message: "Yaar not found" });
      }
      req.freelancer = experts[0];
    }

    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};
