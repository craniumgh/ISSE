import userLocationModel from "../../models/userLocationModel.js";
import { handleError, handleSuccess } from "../../utils/responseHandler.js";

/**
 * Admin: Get paginated location activity feed across all users with user metadata.
 * Endpoint: GET /admin/locations/tracking
 */
export const getAdminLocationFeedController = async (req, res) => {
  try {
    const {
      user_type,
      userType,
      city,
      from,
      to,
      source,
      search,
      page = 1,
      limit = 25,
    } = req.query;

    const data = await userLocationModel.getAdminLocationFeed({
      userType: user_type || userType || null,
      city: city || null,
      from: from || null,
      to: to || null,
      source: source || null,
      search: search || null,
      page: Number(page) || 1,
      limit: Number(limit) || 25,
    });

    return handleSuccess(res, 200, "Location tracking feed fetched successfully", data);
  } catch (error) {
    console.error("Error in getAdminLocationFeedController:", error);
    return handleError(res, 500, error.message || "Failed to fetch location feed");
  }
};

/**
 * Admin: Get full journey path & travel metrics for a specific user.
 * Endpoint: GET /admin/locations/users/:user_id/journey
 */
export const getAdminUserJourneyController = async (req, res) => {
  try {
    const { user_id } = req.params;
    const { from, to } = req.query;

    if (!user_id) {
      return handleError(res, 400, "User ID is required");
    }

    const journey = await userLocationModel.getUserJourneySummary({
      userId: user_id,
      from: from || null,
      to: to || null,
    });

    return handleSuccess(res, 200, "User journey fetched successfully", journey);
  } catch (error) {
    console.error("Error in getAdminUserJourneyController:", error);
    return handleError(res, 500, error.message || "Failed to fetch user journey");
  }
};

/**
 * Admin: Get live active users with their most recent location.
 * Endpoint: GET /admin/locations/live-map
 */
export const getAdminLiveLocationMapController = async (req, res) => {
  try {
    const { user_type, userType, hours = 24 } = req.query;

    const users = await userLocationModel.getAdminLiveLocations({
      userType: user_type || userType || null,
      hours: Number(hours) || 24,
    });

    return handleSuccess(res, 200, "Live user locations fetched successfully", { users });
  } catch (error) {
    console.error("Error in getAdminLiveLocationMapController:", error);
    return handleError(res, 500, error.message || "Failed to fetch live locations");
  }
};

/**
 * Admin: Get location summary metrics.
 * Endpoint: GET /admin/locations/statistics
 */
export const getAdminLocationStatsController = async (req, res) => {
  try {
    const stats = await userLocationModel.getAdminLocationStats();
    return handleSuccess(res, 200, "Location statistics fetched successfully", stats);
  } catch (error) {
    console.error("Error in getAdminLocationStatsController:", error);
    return handleError(res, 500, error.message || "Failed to fetch location statistics");
  }
};

/**
 * Admin: Get paginated location history for a specific user.
 * Endpoint: GET /admin/locations/users/:user_id/history
 */
export const getAdminUserLocationHistoryController = async (req, res) => {
  try {
    const { user_id } = req.params;
    const { from, to, source, page = 1, limit = 30 } = req.query;

    if (!user_id) {
      return handleError(res, 400, "User ID is required");
    }

    const history = await userLocationModel.getUserLocationHistory({
      userId: user_id,
      from: from || null,
      to: to || null,
      source: source || null,
      page: Number(page) || 1,
      limit: Number(limit) || 30,
    });

    return handleSuccess(res, 200, "User location history fetched successfully", history);
  } catch (error) {
    console.error("Error in getAdminUserLocationHistoryController:", error);
    return handleError(res, 500, error.message || "Failed to fetch user location history");
  }
};

export default {
  getAdminLocationFeedController,
  getAdminUserJourneyController,
  getAdminLiveLocationMapController,
  getAdminLocationStatsController,
  getAdminUserLocationHistoryController,
};
