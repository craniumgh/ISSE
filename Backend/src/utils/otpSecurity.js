import NodeCache from "node-cache";

const otpSecurityCache = new NodeCache({ stdTTL: 86400, checkperiod: 120 });

const OTP_TTL_SECONDS = Number(process.env.OTP_TTL_SECONDS || 600);
const OTP_RESEND_COOLDOWN_SECONDS = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60);
const OTP_PHONE_HOURLY_LIMIT = Number(process.env.OTP_PHONE_HOURLY_LIMIT || 5);
const OTP_PHONE_DAILY_LIMIT = Number(process.env.OTP_PHONE_DAILY_LIMIT || 10);
const OTP_IP_HOURLY_LIMIT = Number(process.env.OTP_IP_HOURLY_LIMIT || 30);
const OTP_VERIFY_ATTEMPT_LIMIT = Number(process.env.OTP_VERIFY_ATTEMPT_LIMIT || 5);
const OTP_VERIFY_LOCK_SECONDS = Number(process.env.OTP_VERIFY_LOCK_SECONDS || 900);
const TEST_LOGIN_OTP = String(process.env.TEST_LOGIN_OTP || "123456").trim();
const TEST_LOGIN_PHONE_NUMBERS = String(process.env.TEST_LOGIN_PHONE_NUMBERS || "9876543210")
  .split(",")
  .map((phoneNumber) => phoneNumber.trim())
  .filter(Boolean);

const nowMs = () => Date.now();

const pruneWindow = (timestamps, windowMs) => {
  const cutoff = nowMs() - windowMs;
  return (timestamps || []).filter((value) => Number(value) > cutoff);
};

const getRecord = (key) => otpSecurityCache.get(key) || { attempts: [] };

const setRecord = (key, record, ttlSeconds = 86400) => {
  otpSecurityCache.set(key, record, ttlSeconds);
};

export const normalizeOtpPhoneNumber = (phoneNumber) => {
  const digits = String(phoneNumber || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
};

const normalizedTestLoginPhoneNumbers = new Set(
  TEST_LOGIN_PHONE_NUMBERS.map((phoneNumber) => normalizeOtpPhoneNumber(phoneNumber)).filter(Boolean)
);

export const isTestLoginPhoneNumber = (phoneNumber) => {
  const normalizedPhoneNumber = normalizeOtpPhoneNumber(phoneNumber);
  return normalizedTestLoginPhoneNumbers.has(normalizedPhoneNumber);
};

export const getTestLoginOtp = (phoneNumber) => (
  isTestLoginPhoneNumber(phoneNumber) ? TEST_LOGIN_OTP : null
);

export const validateOtpPhoneNumber = (phoneNumber) => {
  const normalizedPhoneNumber = normalizeOtpPhoneNumber(phoneNumber);
  const isValid = /^[6-9]\d{9}$/.test(normalizedPhoneNumber);
  return {
    isValid,
    normalizedPhoneNumber,
    message: isValid ? "" : "Enter a valid 10-digit Indian mobile number",
  };
};

export const getClientIp = (req) => {
  const forwardedFor = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwardedFor || req.ip || req.socket?.remoteAddress || "unknown";
};

const rateLimitResponse = (message, retryAfterSeconds) => ({
  allowed: false,
  statusCode: 429,
  message,
  retryAfterSeconds: Math.max(1, Math.ceil(retryAfterSeconds)),
});

export const clearOtpLimitForPhone = (phoneNumber) => {
  const normalized = normalizeOtpPhoneNumber(phoneNumber);
  const channels = ["login", "sms", "voice", "whatsapp", "email-verification"];
  for (const channel of channels) {
    otpSecurityCache.del(`otp:${channel}:phone:${normalized}`);
    otpSecurityCache.del(`otp:${channel}:phone:${phoneNumber}`);
  }
  otpSecurityCache.del(`otp:verify:${normalized}`);
  otpSecurityCache.del(`otp:verify:${phoneNumber}`);
};

export const assertOtpSendAllowed = ({ phoneNumber, ip, channel = "sms" }) => {
  if (process.env.NODE_ENV !== "production" || isTestLoginPhoneNumber(phoneNumber)) {
    return { allowed: true };
  }
  const normalized = normalizeOtpPhoneNumber(phoneNumber);
  const now = nowMs();
  const phoneKey = `otp:${channel}:phone:${normalized}`;
  const ipKey = `otp:${channel}:ip:${ip}`;
  const phoneRecord = getRecord(phoneKey);
  const ipRecord = getRecord(ipKey);
  const hourlyPhoneAttempts = pruneWindow(phoneRecord.attempts, 60 * 60 * 1000);
  const dailyPhoneAttempts = pruneWindow(phoneRecord.attempts, 24 * 60 * 60 * 1000);
  const hourlyIpAttempts = pruneWindow(ipRecord.attempts, 60 * 60 * 1000);
  const lastAttemptAt = Math.max(...dailyPhoneAttempts, 0);
  const cooldownRemaining = OTP_RESEND_COOLDOWN_SECONDS - ((now - lastAttemptAt) / 1000);

  if (cooldownRemaining > 0) {
    return rateLimitResponse(`Please wait ${Math.ceil(cooldownRemaining)} seconds before requesting another OTP.`, cooldownRemaining);
  }

  if (hourlyPhoneAttempts.length >= OTP_PHONE_HOURLY_LIMIT) {
    const retryAfter = 3600 - ((now - hourlyPhoneAttempts[0]) / 1000);
    return rateLimitResponse("Too many OTP requests for this number. Please try again later.", retryAfter);
  }

  if (dailyPhoneAttempts.length >= OTP_PHONE_DAILY_LIMIT) {
    const retryAfter = 86400 - ((now - dailyPhoneAttempts[0]) / 1000);
    return rateLimitResponse("Daily OTP limit reached for this number. Please try again tomorrow.", retryAfter);
  }

  if (hourlyIpAttempts.length >= OTP_IP_HOURLY_LIMIT) {
    const retryAfter = 3600 - ((now - hourlyIpAttempts[0]) / 1000);
    return rateLimitResponse("Too many OTP requests from this network. Please try again later.", retryAfter);
  }

  return { allowed: true };
};

export const recordOtpSendAttempt = ({ phoneNumber, ip, channel = "sms" }) => {
  const now = nowMs();
  const phoneKey = `otp:${channel}:phone:${phoneNumber}`;
  const ipKey = `otp:${channel}:ip:${ip}`;
  const phoneRecord = getRecord(phoneKey);
  const ipRecord = getRecord(ipKey);

  setRecord(phoneKey, {
    attempts: [...pruneWindow(phoneRecord.attempts, 24 * 60 * 60 * 1000), now],
  });

  setRecord(ipKey, {
    attempts: [...pruneWindow(ipRecord.attempts, 60 * 60 * 1000), now],
  });
};

export const registerOtpChallenge = (phoneNumber) => {
  otpSecurityCache.set(`otp:verify:${phoneNumber}`, { attempts: 0, lockedUntil: 0 }, OTP_TTL_SECONDS);
};

export const assertOtpVerifyAllowed = (phoneNumber) => {
  if (process.env.NODE_ENV !== "production") {
    return { allowed: true };
  }
  const key = `otp:verify:${phoneNumber}`;
  const record = otpSecurityCache.get(key);
  if (!record?.lockedUntil || record.lockedUntil <= nowMs()) {
    return { allowed: true };
  }

  const retryAfter = (record.lockedUntil - nowMs()) / 1000;
  return rateLimitResponse("Too many invalid OTP attempts. Please request a new OTP after the cooldown.", retryAfter);
};

export const recordOtpVerifyFailure = (phoneNumber) => {
  const key = `otp:verify:${phoneNumber}`;
  const record = otpSecurityCache.get(key) || { attempts: 0, lockedUntil: 0 };
  const attempts = Number(record.attempts || 0) + 1;
  const lockedUntil = attempts >= OTP_VERIFY_ATTEMPT_LIMIT ? nowMs() + (OTP_VERIFY_LOCK_SECONDS * 1000) : 0;

  otpSecurityCache.set(key, { attempts, lockedUntil }, OTP_VERIFY_LOCK_SECONDS);

  return {
    attempts,
    remainingAttempts: Math.max(0, OTP_VERIFY_ATTEMPT_LIMIT - attempts),
    locked: Boolean(lockedUntil),
    retryAfterSeconds: lockedUntil ? OTP_VERIFY_LOCK_SECONDS : 0,
  };
};

export const clearOtpChallenge = (phoneNumber) => {
  otpSecurityCache.del(`otp:verify:${phoneNumber}`);
};

export const OTP_SECURITY_CONFIG = {
  otpTtlSeconds: OTP_TTL_SECONDS,
  resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  phoneHourlyLimit: OTP_PHONE_HOURLY_LIMIT,
  phoneDailyLimit: OTP_PHONE_DAILY_LIMIT,
  ipHourlyLimit: OTP_IP_HOURLY_LIMIT,
  verifyAttemptLimit: OTP_VERIFY_ATTEMPT_LIMIT,
  verifyLockSeconds: OTP_VERIFY_LOCK_SECONDS,
  testLoginPhoneNumbers: [...normalizedTestLoginPhoneNumbers],
};
