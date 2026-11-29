import { hasTranslation, t } from "../utils/localization.js";
import { getRequestLanguage } from "../utils/languagePreference.js";

const localizeText = (value, locale, placeholders = {}) => {
  if (typeof value !== "string" || value.length === 0) return value;
  return t(value, locale, placeholders);
};

const localizePayload = (payload, locale, statusCode = 200) => {
  if (!payload || typeof payload !== "object" || Buffer.isBuffer(payload)) return payload;
  if (Array.isArray(payload)) return payload.map((item) => localizePayload(item, locale, statusCode));

  const nextPayload = { ...payload };
  const placeholders = typeof nextPayload.data === "object" && nextPayload.data ? nextPayload.data : nextPayload;

  if (typeof nextPayload.messageKey === "string") {
    nextPayload.message = localizeText(nextPayload.messageKey, locale, placeholders);
    return nextPayload;
  }

  if (typeof nextPayload.message === "string") {
    const messageKey = statusCode >= 500 && !hasTranslation(nextPayload.message, locale)
      ? "internal_server_error"
      : nextPayload.message;
    nextPayload.message = localizeText(messageKey, locale, placeholders);
  }

  return nextPayload;
};

export const localizedResponseMiddleware = (req, res, next) => {
  const originalJson = res.json.bind(res);
  const originalSend = res.send.bind(res);

  res.json = (body) => originalJson(localizePayload(body, getRequestLanguage(req), res.statusCode));

  res.send = (body) => {
    if (body && typeof body === "object" && !Buffer.isBuffer(body)) {
      return originalSend(localizePayload(body, getRequestLanguage(req), res.statusCode));
    }
    return originalSend(body);
  };

  next();
};
