import db from "../../config/db.js";
import { normalizeCategoryImage, normalizeCategoryImages } from "../../utils/defaultImages.js";
import { getCacheValue, setCacheValue } from "../../utils/cacheService.js";

const asBooleanQuery = (value) => String(value || "").toLowerCase() === "true";
const CATEGORY_CACHE_TTL_SECONDS = Number(process.env.CATEGORY_CACHE_TTL_SECONDS || 300);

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

export const userGetAllController = async (req, res) => {
  try {
    const includeChildren = asBooleanQuery(req.query.includeChildren);
    const cacheKey = `category:active:${includeChildren ? "tree" : "root"}`;
    const cached = getCacheValue(cacheKey);

    if (cached) {
      return res.status(200).json(cached);
    }

    const result = includeChildren
      ? await db.query(
          `SELECT p._id,
                  p.name,
                  p.slug,
                  p.description,
                  p.image,
                  p.parentId,
                  p.priority,
                  COALESCE(
                    JSON_ARRAYAGG(
                      CASE
                        WHEN c._id IS NULL THEN NULL
                        ELSE JSON_OBJECT(
                          '_id', c._id,
                          'name', c.name,
                          'slug', c.slug,
                          'description', c.description,
                          'image', c.image,
                          'parentId', c.parentId,
                          'priority', c.priority
                        )
                      END
                    ),
                    JSON_ARRAY()
                  ) AS children
           FROM tbl_categories p
           LEFT JOIN tbl_categories c
             ON c.parentId = p._id AND c.status = 'active'
           WHERE p.status = 'active' AND p.parentId IS NULL
           GROUP BY p._id, p.name, p.slug, p.description, p.image, p.parentId, p.priority
           ORDER BY p.priority ASC`
        )
      : await db.query(
          "SELECT _id, name, slug, description, image, parentId, priority FROM tbl_categories WHERE status = 'active' AND parentId IS NULL ORDER BY priority ASC"
        );

    const categories = includeChildren
      ? result.map((category) => ({
          ...category,
          children: safeJsonParse(category.children)
            .filter(Boolean)
            .sort((a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0))
            .map(normalizeCategoryImage),
        }))
      : result;

    const countResult = await db.query("SELECT COUNT(*) as total FROM tbl_categories WHERE status = 'active' AND parentId IS NULL");
    const total = countResult[0]?.total || 0;
    const payload = { result: normalizeCategoryImages(categories), total };

    setCacheValue(cacheKey, payload, CATEGORY_CACHE_TTL_SECONDS);
    return res.status(200).json(payload);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getPopularCategoriesWithServicesController = async (req, res) => {
  try {
    const cacheKey = "category:popular-services";
    const cached = getCacheValue(cacheKey);

    if (cached) {
      return res.status(200).json(cached);
    }

    // Fetch top 12 active categories ordered by priority
    const categories = await db.query(
      "SELECT _id, name, slug, description, image, parentId FROM tbl_categories WHERE status = 'active' AND parentId IS NULL ORDER BY priority ASC LIMIT 12"
    );

    const data = await Promise.all(
      categories.map(async (category) => {
        // Fetch active yaars for this category
        const yaars = await db.query(
          `SELECT 
            f._id, f.title, f.bio AS description, f.price, f.experience, f.skills,
            f.serviceLocation AS location, f.lat, f.lon, f.status, f.created_at, f.updated_at,
            f.firstName, f.lastName, f.averageRating as freelancerRating, f.totalReview as freelancerReview, f.profile as freelancerProfile
          FROM tbl_yaar_categories fc
          JOIN tbl_yaars f ON fc.freelancerId = f._id
          WHERE fc.categoryId = ? AND f.status = 'active'
          ORDER BY f.created_at DESC
          LIMIT 15`,
          [category._id]
        );

        const structuredServices = yaars.map((s) => {
          s.skills = safeJsonParse(s.skills);
          
          return {
            _id: s._id,
            title: s.title || `${s.firstName} ${s.lastName}`,
            description: s.description || "",
            price: Number(s.price || 0),
            duration: 60,
            experience: s.experience,
            images: [],
            skills: s.skills,
            highlights: [],
            lat: s.lat,
            lon: s.lon,
            location: s.location,
            equipments: "",
            requirements: "",
            totalBookings: 0,
            averageRating: Number(s.freelancerRating || 0),
            totalReview: Number(s.freelancerReview || 0),
            radius: 10,
            outstationPolicy: "",
            cancellationPolicy: "",
            bufferTime: 0,
            status: s.status,
            created_at: s.created_at,
            updated_at: s.updated_at,
            freelancerId: {
              _id: s._id,
              firstName: s.firstName,
              lastName: s.lastName,
              averageRating: Number(s.freelancerRating || 0),
              totalReview: Number(s.freelancerReview || 0),
              profile: s.freelancerProfile,
            },
            categoryId: {
              _id: category._id,
              name: category.name,
            },
          };
        });

        return {
          category: normalizeCategoryImage(category),
          services: structuredServices,
        };
      })
    );

    // Filter out categories that have no active services
    const filteredData = data.filter((item) => item.services.length > 0);

    setCacheValue(cacheKey, filteredData, CATEGORY_CACHE_TTL_SECONDS);
    return res.status(200).json(filteredData);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
