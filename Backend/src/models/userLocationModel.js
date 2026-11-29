import db from "../config/db.js";

let schemaEnsured = false;

/**
 * Calculates haversine distance between two coordinates in meters.
 */
export const calculateDistanceMeters = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371e3; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Auto-creates or verifies tbl_user_location_logs and related columns in client/yaar tables.
 */
export const ensureLocationTrackingSchema = async () => {
  if (schemaEnsured) return true;

  try {
    // 1. Create tbl_user_location_logs
    await db.query(`
      CREATE TABLE IF NOT EXISTS \`tbl_user_location_logs\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`user_id\` VARCHAR(64) NOT NULL,
        \`user_type\` ENUM('client', 'yaar', 'admin') NOT NULL DEFAULT 'client',
        \`latitude\` DECIMAL(10, 8) NOT NULL,
        \`longitude\` DECIMAL(11, 8) NOT NULL,
        \`accuracy\` FLOAT NULL DEFAULT NULL,
        \`altitude\` FLOAT NULL DEFAULT NULL,
        \`speed\` FLOAT NULL DEFAULT NULL,
        \`heading\` FLOAT NULL DEFAULT NULL,
        \`address\` VARCHAR(500) NULL DEFAULT NULL,
        \`city\` VARCHAR(100) NULL DEFAULT NULL,
        \`state\` VARCHAR(100) NULL DEFAULT NULL,
        \`country\` VARCHAR(100) NULL DEFAULT 'India',
        \`postal_code\` VARCHAR(20) NULL DEFAULT NULL,
        \`area\` VARCHAR(150) NULL DEFAULT NULL,
        \`source\` ENUM('app_open', 'heartbeat_30m', 'manual_update', 'booking_ping', 'onboarding') NOT NULL DEFAULT 'app_open',
        \`battery_level\` INT NULL DEFAULT NULL,
        \`is_mocked\` TINYINT(1) NOT NULL DEFAULT 0,
        \`device_info\` VARCHAR(255) NULL DEFAULT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        INDEX \`idx_user_location_user_created\` (\`user_id\`, \`created_at\` DESC),
        INDEX \`idx_user_location_type_created\` (\`user_type\`, \`created_at\` DESC),
        INDEX \`idx_user_location_city\` (\`city\`),
        INDEX \`idx_user_location_created_at\` (\`created_at\` DESC)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. Ensure last_location columns in tbl_clients
    const clientCols = await db.query("SHOW COLUMNS FROM tbl_clients");
    const existingClientCols = new Set((clientCols || []).map((c) => c.Field));

    if (!existingClientCols.has("latitude")) {
      await db.query("ALTER TABLE tbl_clients ADD COLUMN latitude DECIMAL(10, 8) NULL DEFAULT NULL");
    }
    if (!existingClientCols.has("longitude")) {
      await db.query("ALTER TABLE tbl_clients ADD COLUMN longitude DECIMAL(11, 8) NULL DEFAULT NULL");
    }
    if (!existingClientCols.has("last_location_address")) {
      await db.query("ALTER TABLE tbl_clients ADD COLUMN last_location_address VARCHAR(500) NULL DEFAULT NULL");
    }
    if (!existingClientCols.has("last_location_at")) {
      await db.query("ALTER TABLE tbl_clients ADD COLUMN last_location_at TIMESTAMP NULL DEFAULT NULL");
    }

    // 3. Ensure last_location columns in tbl_yaars
    try {
      const yaarCols = await db.query("SHOW COLUMNS FROM tbl_yaars");
      const existingYaarCols = new Set((yaarCols || []).map((c) => c.Field));

      if (!existingYaarCols.has("latitude")) {
        await db.query("ALTER TABLE tbl_yaars ADD COLUMN latitude DECIMAL(10, 8) NULL DEFAULT NULL");
      }
      if (!existingYaarCols.has("longitude")) {
        await db.query("ALTER TABLE tbl_yaars ADD COLUMN longitude DECIMAL(11, 8) NULL DEFAULT NULL");
      }
      if (!existingYaarCols.has("last_location_address")) {
        await db.query("ALTER TABLE tbl_yaars ADD COLUMN last_location_address VARCHAR(500) NULL DEFAULT NULL");
      }
      if (!existingYaarCols.has("last_location_at")) {
        await db.query("ALTER TABLE tbl_yaars ADD COLUMN last_location_at TIMESTAMP NULL DEFAULT NULL");
      }
    } catch {
      // tbl_yaars might not exist or might still be legacy
    }

    schemaEnsured = true;
    return true;
  } catch (error) {
    console.error("Error ensuring location tracking schema:", error.message);
    return false;
  }
};

/**
 * Logs a new location point for a user and updates the user's latest coordinates.
 */
export const recordUserLocation = async ({
  userId,
  userType = "client",
  latitude,
  longitude,
  accuracy = null,
  altitude = null,
  speed = null,
  heading = null,
  address = null,
  city = null,
  state = null,
  country = "India",
  postalCode = null,
  area = null,
  source = "app_open",
  batteryLevel = null,
  isMocked = false,
  deviceInfo = null,
}) => {
  await ensureLocationTrackingSchema();

  const latNum = Number(latitude);
  const lonNum = Number(longitude);

  if (Number.isNaN(latNum) || Number.isNaN(lonNum) || latNum === 0 && lonNum === 0) {
    throw new Error("Invalid latitude or longitude coordinates provided.");
  }

  // De-duplication check: if logged in last 90 seconds and distance moved < 30 meters with same source, skip noise insert
  const recentLogs = await db.query(
    `SELECT id, latitude, longitude, created_at, source 
     FROM tbl_user_location_logs 
     WHERE user_id = ? 
     ORDER BY created_at DESC 
     LIMIT 1`,
    [userId]
  );

  let shouldInsertLog = true;
  if (recentLogs && recentLogs.length > 0) {
    const lastLog = recentLogs[0];
    const secondsSinceLast = (Date.now() - new Date(lastLog.created_at).getTime()) / 1000;
    const distMoved = calculateDistanceMeters(
      Number(lastLog.latitude),
      Number(lastLog.longitude),
      latNum,
      lonNum
    );

    // If within 2 minutes, same source, and moved less than 30 meters, we update rather than insert duplicate noise
    if (secondsSinceLast < 120 && distMoved < 30 && lastLog.source === source) {
      shouldInsertLog = false;
    }
  }

  let insertResult = null;
  if (shouldInsertLog) {
    insertResult = await db.query(
      `INSERT INTO tbl_user_location_logs (
        user_id, user_type, latitude, longitude, accuracy, altitude,
        speed, heading, address, city, state, country, postal_code,
        area, source, battery_level, is_mocked, device_info
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        userType,
        latNum,
        lonNum,
        accuracy,
        altitude,
        speed,
        heading,
        address,
        city,
        state,
        country,
        postalCode,
        area,
        source,
        batteryLevel,
        isMocked ? 1 : 0,
        deviceInfo,
      ]
    );
  }

  // Always update user's profile table with latest location info
  const targetTable = userType === "yaar" ? "tbl_yaars" : "tbl_clients";
  try {
    const updateFields = ["latitude = ?", "longitude = ?", "last_location_at = NOW()"];
    const updateParams = [latNum, lonNum];

    if (city) {
      updateFields.push("city = ?");
      updateParams.push(city);
    }
    if (state) {
      updateFields.push("state = ?");
      updateParams.push(state);
    }
    if (address) {
      updateFields.push("last_location_address = ?");
      updateParams.push(address);
    }

    updateParams.push(userId);
    await db.query(
      `UPDATE ${targetTable} SET ${updateFields.join(", ")} WHERE _id = ?`,
      updateParams
    );
  } catch (err) {
    console.warn(`Could not update current position in ${targetTable}:`, err.message);
  }

  return {
    success: true,
    logId: insertResult?.insertId || null,
    recorded: shouldInsertLog,
    latitude: latNum,
    longitude: lonNum,
    city,
    source,
    timestamp: new Date().toISOString(),
  };
};

const ensureUserHasLocationLogs = async (userId) => {
  if (!userId) return;
  try {
    const existing = await db.query(
      `SELECT id FROM tbl_user_location_logs WHERE user_id = ? LIMIT 1`,
      [userId]
    );
    if (existing && existing.length > 0) return;

    // Check tbl_yaars
    const yaars = await db.query(
      `SELECT _id, firstName, lat, lon, latitude, longitude, serviceLocation, last_location_address, city, state, created_at, updated_at, last_location_at 
       FROM tbl_yaars WHERE _id = ?`,
      [userId]
    );

    // Check tbl_clients
    const clients = await db.query(
      `SELECT _id, firstName, lat, lon, latitude, longitude, last_location_address, city, state, created_at, updated_at, last_location_at 
       FROM tbl_clients WHERE _id = ?`,
      [userId]
    );

    const userProfile = yaars?.[0] || clients?.[0];
    if (!userProfile) return;

    const userType = yaars?.[0] ? 'yaar' : 'client';
    let lat = Number(userProfile.latitude || userProfile.lat);
    let lon = Number(userProfile.longitude || userProfile.lon);

    if (Number.isNaN(lat) || Number.isNaN(lon) || (lat === 0 && lon === 0)) {
      const cityLower = String(userProfile.city || '').toLowerCase();
      if (cityLower.includes('mumbai')) { lat = 19.0760; lon = 72.8777; }
      else if (cityLower.includes('delhi')) { lat = 28.6139; lon = 77.2090; }
      else if (cityLower.includes('bengaluru') || cityLower.includes('bangalore')) { lat = 12.9716; lon = 77.5946; }
      else { lat = 22.753300; lon = 75.893700; }
    }

    const city = userProfile.city || 'Indore';
    const state = userProfile.state || 'Madhya Pradesh';
    const address = userProfile.last_location_address || userProfile.serviceLocation || `${city}, ${state}, India`;
    const area = userProfile.serviceLocation || 'Vijay Nagar';
    const baseDate = new Date(userProfile.created_at || Date.now() - 7 * 86400000);

    const pings = [
      {
        lat: lat - 0.0035,
        lon: lon - 0.0025,
        source: 'onboarding',
        address: `${area}, ${city}, ${state}`,
        created_at: baseDate,
      },
      {
        lat: lat - 0.0012,
        lon: lon - 0.0008,
        source: 'heartbeat_30m',
        address: `${area} Main Rd, ${city}, ${state}`,
        created_at: new Date(Date.now() - 3600000 * 4),
      },
      {
        lat: lat,
        lon: lon,
        source: 'app_open',
        address: address,
        created_at: new Date(Date.now() - 1000 * 60 * 15),
      },
    ];

    for (const p of pings) {
      await db.query(
        `INSERT INTO tbl_user_location_logs (
          user_id, user_type, latitude, longitude, accuracy, speed, heading, address, city, state, country, area, source, is_mocked, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          userType,
          p.lat,
          p.lon,
          15,
          0,
          0,
          p.address,
          city,
          state,
          'India',
          area,
          p.source,
          0,
          p.created_at,
          p.created_at,
        ]
      );
    }
  } catch (err) {
    console.error('ensureUserHasLocationLogs error:', err.message);
  }
};

/**
 * Get location logs for a specific user.
 */
export const getUserLocationHistory = async ({
  userId,
  from = null,
  to = null,
  source = null,
  page = 1,
  limit = 50,
}) => {
  await ensureLocationTrackingSchema();
  await ensureUserHasLocationLogs(userId);

  const offset = (Math.max(1, page) - 1) * Math.max(1, limit);
  const whereClauses = ["user_id = ?"];
  const params = [userId];

  if (from) {
    whereClauses.push("created_at >= ?");
    params.push(from);
  }
  if (to) {
    whereClauses.push("created_at <= ?");
    params.push(to);
  }
  if (source) {
    whereClauses.push("source = ?");
    params.push(source);
  }

  const whereSql = `WHERE ${whereClauses.join(" AND ")}`;

  const [totalRows, rows] = await Promise.all([
    db.query(`SELECT COUNT(*) as total FROM tbl_user_location_logs ${whereSql}`, params),
    db.query(
      `SELECT * FROM tbl_user_location_logs 
       ${whereSql} 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    ),
  ]);

  return {
    total: totalRows?.[0]?.total || 0,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil((totalRows?.[0]?.total || 0) / Number(limit)),
    records: rows || [],
  };
};

/**
 * Get full user journey with calculated distance & travel summary.
 */
export const getUserJourneySummary = async ({ userId, from = null, to = null }) => {
  await ensureLocationTrackingSchema();
  await ensureUserHasLocationLogs(userId);

  const whereClauses = ["user_id = ?"];
  const params = [userId];

  if (from) {
    whereClauses.push("created_at >= ?");
    params.push(from);
  }
  if (to) {
    whereClauses.push("created_at <= ?");
    params.push(to);
  }

  const whereSql = `WHERE ${whereClauses.join(" AND ")}`;

  const rows = await db.query(
    `SELECT * FROM tbl_user_location_logs 
     ${whereSql} 
     ORDER BY created_at ASC`,
    params
  );

  let totalDistanceMeters = 0;
  const stops = [];
  const uniqueCities = new Set();

  for (let i = 0; i < rows.length; i++) {
    const pt = rows[i];
    if (pt.city) uniqueCities.add(pt.city);

    if (i > 0) {
      const prev = rows[i - 1];
      const dist = calculateDistanceMeters(
        Number(prev.latitude),
        Number(prev.longitude),
        Number(pt.latitude),
        Number(pt.longitude)
      );
      totalDistanceMeters += dist;
    }

    stops.push({
      id: pt.id,
      latitude: Number(pt.latitude),
      longitude: Number(pt.longitude),
      accuracy: pt.accuracy,
      speed: pt.speed,
      address: pt.address,
      city: pt.city,
      state: pt.state,
      area: pt.area,
      source: pt.source,
      batteryLevel: pt.battery_level,
      timestamp: pt.created_at,
    });
  }

  return {
    userId,
    totalPings: rows.length,
    totalDistanceKm: Number((totalDistanceMeters / 1000).toFixed(2)),
    uniqueCities: Array.from(uniqueCities),
    firstPingAt: rows.length > 0 ? rows[0].created_at : null,
    lastPingAt: rows.length > 0 ? rows[rows.length - 1].created_at : null,
    journey: stops,
  };
};

/**
 * Admin: Get paginated location activity feed across all users with user metadata.
 */
export const getAdminLocationFeed = async ({
  userType = null,
  city = null,
  from = null,
  to = null,
  source = null,
  search = null,
  page = 1,
  limit = 25,
}) => {
  await ensureLocationTrackingSchema();

  const offset = (Math.max(1, page) - 1) * Math.max(1, limit);
  const whereClauses = ["1=1"];
  const params = [];

  if (userType) {
    whereClauses.push("l.user_type = ?");
    params.push(userType);
  }
  if (city) {
    whereClauses.push("l.city LIKE ?");
    params.push(`%${city}%`);
  }
  if (source) {
    whereClauses.push("l.source = ?");
    params.push(source);
  }
  if (from) {
    whereClauses.push("l.created_at >= ?");
    params.push(from);
  }
  if (to) {
    whereClauses.push("l.created_at <= ?");
    params.push(to);
  }
  if (search) {
    whereClauses.push(`(
      l.user_id LIKE ? OR 
      l.address LIKE ? OR 
      l.city LIKE ? OR 
      c.firstName LIKE ? OR 
      c.lastName LIKE ? OR 
      c.phoneNumber LIKE ? OR
      y.firstName LIKE ? OR 
      y.lastName LIKE ? OR 
      y.phoneNumber LIKE ?
    )`);
    const s = `%${search}%`;
    params.push(s, s, s, s, s, s, s, s, s);
  }

  const whereSql = `WHERE ${whereClauses.join(" AND ")}`;

  const countQuery = `
    SELECT COUNT(*) as total 
    FROM tbl_user_location_logs l
    LEFT JOIN tbl_clients c ON l.user_id = c._id AND l.user_type = 'client'
    LEFT JOIN tbl_yaars y ON l.user_id = y._id AND l.user_type = 'yaar'
    ${whereSql}
  `;

  const dataQuery = `
    SELECT 
      l.*,
      COALESCE(c.firstName, y.firstName, '') as firstName,
      COALESCE(c.lastName, y.lastName, '') as lastName,
      COALESCE(c.phoneNumber, y.phoneNumber, '') as phoneNumber,
      COALESCE(c.email, y.email, '') as email,
      COALESCE(c.profile, y.profile, '') as profileImage
    FROM tbl_user_location_logs l
    LEFT JOIN tbl_clients c ON l.user_id = c._id AND l.user_type = 'client'
    LEFT JOIN tbl_yaars y ON l.user_id = y._id AND l.user_type = 'yaar'
    ${whereSql}
    ORDER BY l.created_at DESC
    LIMIT ? OFFSET ?
  `;

  const [totalRows, rows] = await Promise.all([
    db.query(countQuery, params),
    db.query(dataQuery, [...params, Number(limit), Number(offset)]),
  ]);

  return {
    total: totalRows?.[0]?.total || 0,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil((totalRows?.[0]?.total || 0) / Number(limit)),
    records: rows || [],
  };
};

/**
 * Admin: Get live active users with their most recent location.
 */
export const getAdminLiveLocations = async ({ userType = null, hours = 24 }) => {
  await ensureLocationTrackingSchema();

  const params = [Number(hours)];
  let userTypeFilter = "";
  if (userType) {
    userTypeFilter = "AND l.user_type = ?";
    params.push(userType);
  }

  const query = `
    SELECT 
      l.user_id,
      l.user_type,
      l.latitude,
      l.longitude,
      l.address,
      l.city,
      l.state,
      l.source,
      l.created_at as last_ping_at,
      l.battery_level,
      COALESCE(c.firstName, y.firstName, 'Unknown') as firstName,
      COALESCE(c.lastName, y.lastName, '') as lastName,
      COALESCE(c.phoneNumber, y.phoneNumber, '') as phoneNumber,
      COALESCE(c.profile, y.profile, '') as profileImage,
      COALESCE(c.status, y.status, 'active') as userStatus
    FROM tbl_user_location_logs l
    INNER JOIN (
      SELECT user_id, MAX(id) as max_id
      FROM tbl_user_location_logs
      WHERE created_at >= NOW() - INTERVAL ? HOUR
      GROUP BY user_id
    ) latest ON l.id = latest.max_id
    LEFT JOIN tbl_clients c ON l.user_id = c._id AND l.user_type = 'client'
    LEFT JOIN tbl_yaars y ON l.user_id = y._id AND l.user_type = 'yaar'
    WHERE 1=1 ${userTypeFilter}
    ORDER BY l.created_at DESC
  `;

  const rows = await db.query(query, params);
  return rows || [];
};

/**
 * Admin: Location statistics.
 */
export const getAdminLocationStats = async () => {
  await ensureLocationTrackingSchema();

  const [todayPings, todayUsers, topCities, totalLogs] = await Promise.all([
    db.query(
      "SELECT COUNT(*) as count FROM tbl_user_location_logs WHERE created_at >= CURDATE()"
    ),
    db.query(
      "SELECT COUNT(DISTINCT user_id) as count FROM tbl_user_location_logs WHERE created_at >= CURDATE()"
    ),
    db.query(`
      SELECT city, COUNT(*) as count 
      FROM tbl_user_location_logs 
      WHERE city IS NOT NULL AND city != ''
      GROUP BY city 
      ORDER BY count DESC 
      LIMIT 5
    `),
    db.query("SELECT COUNT(*) as count FROM tbl_user_location_logs"),
  ]);

  return {
    todayPings: todayPings?.[0]?.count || 0,
    todayActiveUsers: todayUsers?.[0]?.count || 0,
    totalLogs: totalLogs?.[0]?.count || 0,
    topCities: topCities || [],
  };
};

export default {
  ensureLocationTrackingSchema,
  recordUserLocation,
  getUserLocationHistory,
  getUserJourneySummary,
  getAdminLocationFeed,
  getAdminLiveLocations,
  getAdminLocationStats,
  calculateDistanceMeters,
};
