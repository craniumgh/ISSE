import Joi from "joi";
import userLocationModel from "../../models/userLocationModel.js";
import { handleError, handleSuccess, joiErrorHandle } from "../../utils/responseHandler.js";

/**
 * Validates and records a user location ping (app open, 30m heartbeat, or manual update).
 * Endpoint: POST /api/v1/location/ping
 */
export const pingLocationController = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return handleError(res, 401, "unauthorized_access");
    }

    const schema = Joi.object({
      latitude: Joi.number().min(-90).max(90).required(),
      longitude: Joi.number().min(-180).max(180).required(),
      accuracy: Joi.number().allow(null).optional(),
      altitude: Joi.number().allow(null).optional(),
      speed: Joi.number().allow(null).optional(),
      heading: Joi.number().allow(null).optional(),
      address: Joi.string().allow("", null).max(500).optional(),
      city: Joi.string().allow("", null).max(100).optional(),
      state: Joi.string().allow("", null).max(100).optional(),
      country: Joi.string().allow("", null).max(100).default("India"),
      postal_code: Joi.string().allow("", null).max(20).optional(),
      postalCode: Joi.string().allow("", null).max(20).optional(),
      area: Joi.string().allow("", null).max(150).optional(),
      source: Joi.string()
        .valid("app_open", "heartbeat_30m", "manual_update", "booking_ping", "onboarding")
        .default("app_open"),
      battery_level: Joi.number().integer().min(0).max(100).allow(null).optional(),
      batteryLevel: Joi.number().integer().min(0).max(100).allow(null).optional(),
      is_mocked: Joi.boolean().default(false),
      isMocked: Joi.boolean().default(false),
      device_info: Joi.string().allow("", null).max(255).optional(),
      deviceInfo: Joi.string().allow("", null).max(255).optional(),
    });

    const { error, value } = schema.validate(req.body, { stripUnknown: true });
    if (error) {
      return joiErrorHandle(res, error);
    }

    const userType = String(req.userType || "Client").toLowerCase() === "yaar" ? "yaar" : "client";

    const result = await userLocationModel.recordUserLocation({
      userId,
      userType,
      latitude: value.latitude,
      longitude: value.longitude,
      accuracy: value.accuracy ?? null,
      altitude: value.altitude ?? null,
      speed: value.speed ?? null,
      heading: value.heading ?? null,
      address: value.address || null,
      city: value.city || null,
      state: value.state || null,
      country: value.country || "India",
      postalCode: value.postal_code || value.postalCode || null,
      area: value.area || null,
      source: value.source || "app_open",
      batteryLevel: value.battery_level ?? value.batteryLevel ?? null,
      isMocked: Boolean(value.is_mocked || value.isMocked),
      deviceInfo: value.device_info || value.deviceInfo || null,
    });

    return handleSuccess(res, 200, "location_recorded_successfully", result);
  } catch (error) {
    console.error("Error in pingLocationController:", error);
    return handleError(res, 500, error.message || "failed_to_record_location");
  }
};

/**
 * Gets location history for the authenticated user.
 * Endpoint: GET /api/v1/location/my-history
 */
export const getMyLocationHistoryController = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return handleError(res, 401, "unauthorized_access");
    }

    const { from, to, source, page = 1, limit = 50 } = req.query;

    const history = await userLocationModel.getUserLocationHistory({
      userId,
      from: from || null,
      to: to || null,
      source: source || null,
      page: Number(page) || 1,
      limit: Number(limit) || 50,
    });

    return handleSuccess(res, 200, "location_history_fetched", history);
  } catch (error) {
    console.error("Error in getMyLocationHistoryController:", error);
    return handleError(res, 500, error.message || "failed_to_fetch_history");
  }
};

export default {
  pingLocationController,
  getMyLocationHistoryController,
};
