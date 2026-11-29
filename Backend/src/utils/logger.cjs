const LEVELS = ["debug", "info", "warn", "error"];

const isProd = process.env.NODE_ENV === "production";

const baseLog =
  (level) =>
  (message, meta) => {
    if (!LEVELS.includes(level)) return;

    // In production, keep only warn/error to reduce noise and cost.
    if (isProd && (level === "debug" || level === "info")) {
      return;
    }

    const fn =
      level === "info"
        ? console.info
        : level === "warn"
        ? console.warn
        : console.error;

    if (meta !== undefined) {
      fn(message, sanitizeMeta(meta));
    } else {
      fn(message);
    }
  };

const sanitizeMeta = (meta) => {
  if (meta == null) return meta;

  if (typeof meta === "string") {
    return redactString(meta);
  }

  if (Array.isArray(meta)) {
    return meta.map((item) =>
      typeof item === "string" ? redactString(item) : item,
    );
  }

  if (typeof meta === "object") {
    const cloned = {};
    for (const [key, value] of Object.entries(meta)) {
      if (value == null) {
        cloned[key] = value;
        continue;
      }

      const lowerKey = key.toLowerCase();
      const shouldRedactKey =
        lowerKey.includes("password") ||
        lowerKey.includes("token") ||
        lowerKey.includes("otp") ||
        lowerKey.includes("secret") ||
        lowerKey.includes("authorization");

      if (shouldRedactKey) {
        cloned[key] = "***redacted***";
      } else if (typeof value === "string") {
        cloned[key] = redactString(value);
      } else {
        cloned[key] = value;
      }
    }
    return cloned;
  }

  return meta;
};

const redactString = (value) => {
  const emailRegex =
    /([a-zA-Z0-9._%+-])([a-zA-Z0-9._%+-]*)(@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
  let redacted = value.replace(emailRegex, (_, first, middle, domain) => {
    const visible = middle && middle.length > 0 ? "*" : "";
    return `${first}${visible}${domain}`;
  });

  if (redacted.length > 120) {
    redacted = `${redacted.slice(0, 60)}…[redacted]…${redacted.slice(-4)}`;
  }

  return redacted;
};

const formatPrefix = (module, level) => {
  const normalizedModule = String(module || "APP").trim().toUpperCase();
  const levelTag = String(level || "INFO").toUpperCase();
  return `[${normalizedModule}] [${levelTag}]`;
};

const createLogger = (module) => {
  const debug = (message, meta) =>
    baseLog("debug")(`${formatPrefix(module, "debug")} ${message}`, meta);

  const info = (message, meta) =>
    baseLog("info")(`${formatPrefix(module, "info")} ${message}`, meta);

  const warn = (message, meta) =>
    baseLog("warn")(`${formatPrefix(module, "warn")} ${message}`, meta);

  const error = (message, meta) =>
    baseLog("error")(`${formatPrefix(module, "error")} ${message}`, meta);

  return {
    debug,
    info,
    warn,
    error,
  };
};

module.exports = {
  createLogger,
};

