import db from '../../config/db.js';
import auditLogger from '../../utils/auditLogger.js';

/**
 * Controller to handle in-app user and yaar activity logging (telemetry).
 * Allows client apps and web clients to log user actions such as:
 * - Screen views (e.g. SCREEN_VIEW: YaarProfileScreen)
 * - Button clicks (e.g. CLICK_EVENT: BookNowButton)
 * - Search queries (e.g. SEARCH_QUERY: 'Photography in Mumbai')
 * - Filter changes (e.g. FILTER_APPLIED: category=Explore, price<500)
 * - Navigation & in-app feature interactions
 */
export const logUserActivityController = async (req, res) => {
  try {
    const user = req.user || req.freelancer || req.client;
    const actorId = user?._id || req.body.userId || req.body.freelancerId || null;
    const actorName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() || user?.displayName || user?.phoneNumber || 'User';
    const isYaar = Boolean(req.freelancer || req.body.userType === 'expert' || req.body.userType === 'yaar');
    const actorType = isYaar ? 'expert' : 'client';

    const {
      action = 'USER_ACTIVITY',
      category = 'in_app_activity',
      screen = null,
      element = null,
      description = null,
      metadata = null,
    } = req.body;

    const actionType = String(action || 'USER_ACTIVITY').toUpperCase().replace(/\s+/g, '_');
    const humanDescription = description || (screen ? `Viewed ${screen}${element ? ` and interacted with ${element}` : ''}` : `Performed ${action}`);

    auditLogger.log({
      actor: {
        actor_type: actorType,
        actor_id: actorId,
        actor_name: actorName,
        actor_role: isYaar ? 'expert' : 'client',
      },
      category: 'user_management',
      actionType,
      targetEntity: actorType,
      targetId: actorId ? String(actorId) : null,
      targetName: actorName,
      description: humanDescription,
      req,
      status: 'success',
      metadata: {
        screen,
        element,
        category,
        ...(typeof metadata === 'object' && metadata !== null ? metadata : {}),
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Activity logged successfully',
    });
  } catch (error) {
    console.error('Failed to log user activity:', error);
    // Non-blocking response
    return res.status(200).json({
      success: true,
      message: 'Activity log processed',
    });
  }
};

/**
 * GET /api/v1/user/activity-logs/:id
 * Retrieve activity logs for a specific user / yaar
 */
export const getUserActivityLogsController = async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const [user] = await db.query(
      "SELECT _id, userId, phoneNumber FROM tbl_clients WHERE _id = ? OR userId = ? UNION SELECT _id, userId, phoneNumber FROM tbl_yaars WHERE _id = ? OR userId = ? LIMIT 1",
      [id, id, id, id]
    );

    const ids = [id];
    if (user) {
      if (user._id) ids.push(String(user._id));
      if (user.userId) ids.push(String(user.userId));
      if (user.phoneNumber) ids.push(String(user.phoneNumber));
    }
    const uniqueIds = [...new Set(ids.filter(Boolean))];
    const placeholders = uniqueIds.map(() => '?').join(', ');

    const logs = await db.query(
      `SELECT * FROM tbl_audit_logs
       WHERE target_id IN (${placeholders}) OR actor_id IN (${placeholders})
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...uniqueIds, ...uniqueIds, Number(limit) || 50, Number(offset) || 0]
    );

    return res.status(200).json({
      success: true,
      data: logs || [],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
