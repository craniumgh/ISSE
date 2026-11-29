import db from "../../config/db.js";
import { uploadToBunny } from "../../utils/bunnyUploader.js";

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

// Build a synthetic service object from a Yaar row for backward compatibility
const buildServiceFromYaar = (yaar) => {
  if (!yaar) return null;
  return {
    _id: yaar._id,
    id: yaar._id,
    title: yaar.title || "",
    description: yaar.offeringDescription || "",
    offeringTitle: yaar.title || "",
    offeringDescription: yaar.offeringDescription || "",
    requirements: yaar.expectations || "",
    expectations: yaar.expectations || "",
    bio: yaar.bio || "",
    price: Number(yaar.price || 0),
    duration: "1 Hour",
    experience: yaar.experience || "",
    freelancerId: {
      _id: yaar._id,
      firstName: yaar.firstName || "",
      lastName: yaar.lastName || "",
      displayName: yaar.displayName || "",
      profile: yaar.profile || "",
      bio: yaar.bio || "",
      averageRating: Number(yaar.averageRating || 0),
      totalReview: Number(yaar.totalReview || 0),
      city: yaar.city || "",
      state: yaar.state || "",
      serviceLocation: yaar.serviceLocation || "",
      serviceRadius: Number(yaar.serviceRadius || 20),
      lat: yaar.lat ? Number(yaar.lat) : null,
      lon: yaar.lon ? Number(yaar.lon) : null,
      phoneNumber: yaar.phoneNumber || "",
      status: yaar.status || "active",
    },
    images: yaar.profile ? [yaar.profile] : [],
    skills: safeJsonParse(yaar.skills),
    activityServices: safeJsonParse(yaar.activityServices),
    location: yaar.serviceLocation || yaar.city || "",
    lat: yaar.lat ? Number(yaar.lat) : null,
    lon: yaar.lon ? Number(yaar.lon) : null,
    radius: Number(yaar.serviceRadius || 20),
    status: yaar.status || "active",
    averageRating: Number(yaar.averageRating || 0),
    totalReview: Number(yaar.totalReview || 0),
    totalBookings: Number(yaar.jobsCompleted || 0),
    schedules: safeJsonParse(yaar.schedules),
    blackoutDates: safeJsonParse(yaar.blackoutDates),
    isAvailableNow: Boolean(yaar.isAvailableNow),
    instantBooking: Boolean(yaar.instantBooking),
    created_at: yaar.created_at,
    updated_at: yaar.updated_at,
  };
};

export const createServiceController = async (req, res) => {
  const freelancerId = req.userId;
  const { title, description, offeringDescription, requirements, expectations, price, skills, activityServices, location, lat, lon } = req.body;

  try {
    const updates = [];
    const params = [];

    if (activityServices !== undefined) {
      const actJson = typeof activityServices === "string" ? activityServices : JSON.stringify(activityServices);
      updates.push("activityServices = ?");
      params.push(actJson);

      if (Array.isArray(activityServices) && activityServices.length > 0) {
        const first = activityServices[0];
        if (!title && (first.title || first.serviceTitle)) {
          updates.push("title = ?");
          params.push(first.title || first.serviceTitle);
        }
        if (!offeringDescription && !description && (first.description || first.serviceDescription)) {
          updates.push("offeringDescription = ?");
          params.push(first.description || first.serviceDescription);
        }
        if (!expectations && !requirements && (first.expectations || first.clientExpectations || first.requirements)) {
          updates.push("expectations = ?");
          params.push(first.expectations || first.clientExpectations || first.requirements);
        }
        if (price === undefined && (first.price !== undefined || first.hourlyPrice !== undefined)) {
          updates.push("price = ?");
          params.push(Number(first.price || first.hourlyPrice));
        }
      }
    }

    if (title !== undefined) {
      updates.push("title = ?");
      params.push(title);
    }
    const offerDesc = offeringDescription !== undefined ? offeringDescription : description;
    if (offerDesc !== undefined) {
      updates.push("offeringDescription = ?");
      params.push(offerDesc);
    }
    const exp = expectations !== undefined ? expectations : requirements;
    if (exp !== undefined) {
      updates.push("expectations = ?");
      params.push(exp);
    }
    if (price !== undefined && !Number.isNaN(Number(price))) {
      updates.push("price = ?");
      params.push(Number(price));
    }
    if (skills !== undefined) {
      const parsedSkills = Array.isArray(skills) ? skills : [skills];
      updates.push("skills = ?");
      params.push(JSON.stringify(parsedSkills));
    }
    if (location !== undefined) {
      updates.push("serviceLocation = ?");
      params.push(location);
    }
    if (lat !== undefined && Number.isFinite(Number(lat))) {
      updates.push("lat = ?");
      params.push(Number(lat));
    }
    if (lon !== undefined && Number.isFinite(Number(lon))) {
      updates.push("lon = ?");
      params.push(Number(lon));
    }

    if (updates.length > 0) {
      params.push(freelancerId);
      await db.query(`UPDATE tbl_yaars SET ${updates.join(", ")}, updated_at = NOW() WHERE _id = ?`, params);
    }

    const [yaar] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
    return res.status(201).json({ message: "Offering saved successfully", result: buildServiceFromYaar(yaar) });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getMyServiceController = async (req, res) => {
  const freelancerId = req.userId;
  try {
    const [yaar] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
    if (!yaar) {
      return res.status(200).json({ result: [] });
    }
    const service = buildServiceFromYaar(yaar);
    return res.status(200).json({ result: service ? [service] : [] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getMyServiceByIdController = async (req, res) => {
  const freelancerId = req.userId;
  try {
    const [yaar] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
    if (!yaar) {
      return res.status(404).json({ message: "Service not found" });
    }
    return res.status(200).json({ result: buildServiceFromYaar(yaar) });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const addServiceImagesController = async (req, res) => {
  const freelancerId = req.userId;
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No image file provided" });
    }
    const fileResult = await uploadToBunny(req.file);
    const imageUrl = fileResult?.url || fileResult;

    await db.query("UPDATE tbl_yaars SET profile = ?, updated_at = NOW() WHERE _id = ?", [imageUrl, freelancerId]);
    const [yaar] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);

    return res.status(200).json({ message: "Image uploaded successfully", result: buildServiceFromYaar(yaar) });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const editServiceController = async (req, res) => {
  const freelancerId = req.userId;
  const { title, description, offeringDescription, requirements, expectations, price, skills, activityServices, location, lat, lon, radius } = req.body;

  try {
    const updates = [];
    const params = [];

    if (activityServices !== undefined) {
      const actJson = typeof activityServices === "string" ? activityServices : JSON.stringify(activityServices);
      updates.push("activityServices = ?");
      params.push(actJson);

      if (Array.isArray(activityServices) && activityServices.length > 0) {
        const first = activityServices[0];
        if (!title && (first.title || first.serviceTitle)) {
          updates.push("title = ?");
          params.push(first.title || first.serviceTitle);
        }
        if (!offeringDescription && !description && (first.description || first.serviceDescription)) {
          updates.push("offeringDescription = ?");
          params.push(first.description || first.serviceDescription);
        }
        if (!expectations && !requirements && (first.expectations || first.clientExpectations || first.requirements)) {
          updates.push("expectations = ?");
          params.push(first.expectations || first.clientExpectations || first.requirements);
        }
        if (price === undefined && (first.price !== undefined || first.hourlyPrice !== undefined)) {
          updates.push("price = ?");
          params.push(Number(first.price || first.hourlyPrice));
        }
      }
    }

    if (title !== undefined) {
      updates.push("title = ?");
      params.push(title);
    }
    const offerDesc = offeringDescription !== undefined ? offeringDescription : description;
    if (offerDesc !== undefined) {
      updates.push("offeringDescription = ?");
      params.push(offerDesc);
    }
    const exp = expectations !== undefined ? expectations : requirements;
    if (exp !== undefined) {
      updates.push("expectations = ?");
      params.push(exp);
    }
    if (price !== undefined && !Number.isNaN(Number(price))) {
      updates.push("price = ?");
      params.push(Number(price));
    }
    if (skills !== undefined) {
      const parsedSkills = Array.isArray(skills) ? skills : String(skills).split(",").map((s) => s.trim()).filter(Boolean);
      updates.push("skills = ?");
      params.push(JSON.stringify(parsedSkills));
    }
    if (location !== undefined) {
      updates.push("serviceLocation = ?");
      params.push(location);
    }
    if (radius !== undefined && Number.isFinite(Number(radius))) {
      updates.push("serviceRadius = ?");
      params.push(Number(radius));
    }
    if (lat !== undefined && Number.isFinite(Number(lat))) {
      updates.push("lat = ?");
      params.push(Number(lat));
    }
    if (lon !== undefined && Number.isFinite(Number(lon))) {
      updates.push("lon = ?");
      params.push(Number(lon));
    }
    if (req.body.schedules !== undefined) {
      const schJson = typeof req.body.schedules === "string" ? req.body.schedules : JSON.stringify(req.body.schedules);
      updates.push("schedules = ?");
      params.push(schJson);
    }
    if (req.body.blackoutDates !== undefined) {
      const bJson = typeof req.body.blackoutDates === "string" ? req.body.blackoutDates : JSON.stringify(req.body.blackoutDates);
      updates.push("blackoutDates = ?");
      params.push(bJson);
    }
    if (req.body.isAvailableNow !== undefined) {
      const boolVal = req.body.isAvailableNow === true || req.body.isAvailableNow === 1 || String(req.body.isAvailableNow).toLowerCase() === "true" || String(req.body.isAvailableNow) === "1";
      updates.push("isAvailableNow = ?");
      params.push(boolVal ? 1 : 0);
    }
    if (req.body.instantBooking !== undefined) {
      const boolVal = req.body.instantBooking === true || req.body.instantBooking === 1 || String(req.body.instantBooking).toLowerCase() === "true" || String(req.body.instantBooking) === "1";
      updates.push("instantBooking = ?");
      params.push(boolVal ? 1 : 0);
    }

    if (updates.length > 0) {
      params.push(freelancerId);
      await db.query(`UPDATE tbl_yaars SET ${updates.join(", ")}, updated_at = NOW() WHERE _id = ?`, params);
    }

    const [yaar] = await db.query("SELECT * FROM tbl_yaars WHERE _id = ?", [freelancerId]);
    return res.status(200).json({ message: "Service updated successfully", result: buildServiceFromYaar(yaar) });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getServiceByIdController = async (req, res) => {
  const { id } = req.params;
  try {
    const [yaar] = await db.query(
      "SELECT * FROM tbl_yaars WHERE (_id = ? OR freelancerId = ?) AND status != 'deleted' LIMIT 1",
      [id, id]
    );
    if (!yaar) {
      return res.status(404).json({ message: "Service not found" });
    }
    return res.status(200).json({ result: buildServiceFromYaar(yaar) });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const deleteServiceController = async (req, res) => {
  return res.status(200).json({ message: "Service deleted successfully" });
};

export const getServiceByCategoryIdController = async (req, res) => {
  const { categoryId } = req.query;
  try {
    let query = `
      SELECT y.* FROM tbl_yaars y
      JOIN tbl_yaar_categories yc ON y._id = yc.freelancerId
      WHERE y.status = 'active'
    `;
    const params = [];
    if (categoryId) {
      query += " AND yc.categoryId = ?";
      params.push(categoryId);
    }
    query += " LIMIT 50";

    const yaars = await db.query(query, params);
    const result = yaars.map(buildServiceFromYaar).filter(Boolean);

    return res.status(200).json({ result, total: result.length });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getServicesByFreelancerController = async (req, res) => {
  const { freelancerId } = req.params;
  try {
    const [yaar] = await db.query(
      "SELECT * FROM tbl_yaars WHERE (_id = ? OR freelancerId = ?) AND status != 'deleted'",
      [freelancerId, freelancerId]
    );
    if (!yaar) {
      return res.status(200).json({ result: [] });
    }
    const service = buildServiceFromYaar(yaar);
    return res.status(200).json({ result: service ? [service] : [] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const searchServicesController = async (req, res) => {
  const { keyword } = req.query;
  if (!keyword || !keyword.trim()) {
    return res.status(200).json([]);
  }

  try {
    const pattern = `%${keyword.trim()}%`;
    const yaars = await db.query(
      `SELECT * FROM tbl_yaars
       WHERE status = 'active' AND (
         title LIKE ? OR
         displayName LIKE ? OR
         bio LIKE ? OR
         serviceLocation LIKE ? OR
         city LIKE ?
       ) LIMIT 50`,
      [pattern, pattern, pattern, pattern, pattern]
    );

    const result = yaars.map(buildServiceFromYaar).filter(Boolean);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
