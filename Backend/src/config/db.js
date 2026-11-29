import "dotenv/config";
import mysql from "mysql2/promise";

const dbConfig = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 1),
  queueLimit: 0,
  connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT || 10000),
  charset: "utf8mb4",
  timezone: "+05:30",
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
};

let pool = createPool();
let lastHealthStatus = "unknown";

function createPool() {
  const nextPool = mysql.createPool(dbConfig);

  nextPool.on("connection", (connection) => {
    connection.query("SET time_zone = '+05:30'", (error) => {
      if (error) {
        console.error("Error setting database timezone:", error.message);
        return;
      }

      console.log("MySQL pool connection ready with IST timezone");
    });
  });

  return nextPool;
}

async function recreatePool() {
  try {
    await pool.end();
  } catch (error) {
    console.warn("Error closing old database pool:", error.message);
  }

  pool = createPool();
}

async function runQuery(sql, args) {
  const [rows] = await pool.query(sql, args);
  return rows;
}

function isConnectionError(error) {
  return [
    "PROTOCOL_CONNECTION_LOST",
    "ECONNRESET",
    "EPIPE",
    "ETIMEDOUT",
    "EHOSTUNREACH",
    "ECONNREFUSED",
    "ERR_STREAM_WRITE_AFTER_END",
  ].includes(error?.code);
}

const db = {
  async query(sql, args) {
    try {
      return await runQuery(sql, args);
    } catch (error) {
      console.error("Database query failed:", error.message);

      if (!isConnectionError(error)) {
        throw error;
      }

      console.warn("Recreating database pool after connection failure");
      await recreatePool();
      return await runQuery(sql, args);
    }
  },

  async close() {
    console.log("Closing database pool...");
    await pool.end();
  },

  async transaction(callback) {
    const connection = await pool.getConnection();
    const tx = {
      query: async (sql, args) => {
        const [rows] = await connection.query(sql, args);
        return rows;
      },
    };

    try {
      await connection.beginTransaction();
      const result = await callback(tx);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async healthCheck() {
    try {
      await runQuery("SELECT 1 as health_check");
      lastHealthStatus = "connected";
      return { status: "connected", message: "Database connection is healthy" };
    } catch (error) {
      lastHealthStatus = "error";
      return { status: "error", message: `Database health check failed: ${error.message}` };
    }
  },

  getConnectionStatus() {
    return lastHealthStatus;
  },

  async forceReconnect() {
    console.log("Force database pool recreation requested");
    await recreatePool();
    lastHealthStatus = "unknown";
  },
};

setInterval(async () => {
  const health = await db.healthCheck();
  if (health.status !== "connected") {
    console.warn(`Database health check: ${health.status} - ${health.message}`);
  }
}, 5 * 60 * 1000);

process.on("SIGINT", async () => {
  await db.close();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await db.close();
  process.exit(0);
});

export const dbUtils = {
  getStatus: () => ({
    connectionState: db.getConnectionStatus(),
  }),

  reconnect: () => db.forceReconnect(),

  healthCheck: () => db.healthCheck(),

  testConnection: async () => {
    try {
      const result = await db.query("SELECT NOW() as current_time, CONNECTION_ID() as connection_id");
      return {
        success: true,
        data: result[0],
        message: "Connection test successful",
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: "Connection test failed",
      };
    }
  },
};

export default db;

export async function getDatabaseStructure() {
  try {
    const tables = await db.query("SHOW TABLES");
    const structure = {};

    for (const tableRow of tables) {
      const tableName = Object.values(tableRow)[0];
      const columns = await db.query(`DESCRIBE ${tableName}`);

      structure[tableName] = columns.map((col) => ({
        Field: col.Field,
        Type: col.Type,
        Null: col.Null,
        Key: col.Key,
        Default: col.Default,
        Extra: col.Extra,
      }));
    }

    return structure;
  } catch (error) {
    console.error("Error getting database structure:", error);
    throw error;
  }
}

export async function generateCreateTableCommands() {
  try {
    const structure = await getDatabaseStructure();
    const createCommands = {};

    for (const [tableName, columns] of Object.entries(structure)) {
      let createTableSQL = `CREATE TABLE ${tableName} (\n`;

      const columnDefinitions = columns.map((col) => {
        let definition = `  ${col.Field} ${col.Type}`;

        definition += col.Null === "YES" ? " NULL" : " NOT NULL";

        if (col.Default !== null) {
          if (col.Default === "uuid()") {
            definition += " DEFAULT uuid()";
          } else if (col.Default === "CURRENT_TIMESTAMP") {
            definition += " DEFAULT CURRENT_TIMESTAMP";
          } else if (!Number.isNaN(Number(col.Default))) {
            definition += ` DEFAULT ${col.Default}`;
          } else {
            definition += ` DEFAULT '${col.Default}'`;
          }
        }

        if (col.Extra && col.Extra.includes("auto_increment")) {
          definition += " AUTO_INCREMENT";
        }

        if (col.Key === "PRI") {
          definition += " PRIMARY KEY";
        }

        if (col.Key === "UNI") {
          definition += " UNIQUE";
        }

        return definition;
      });

      createTableSQL += columnDefinitions.join(",\n");
      createTableSQL += "\n);";

      createCommands[tableName] = createTableSQL;
    }

    return createCommands;
  } catch (error) {
    console.error("Error generating CREATE TABLE commands:", error);
    throw error;
  }
}
