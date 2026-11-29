import { hasTranslation, normalizeLocale, t } from "./localization.js";

const getResponseLocale = (res) => {
  const req = res?.req;
  const requestedLocale =
    req?.user?.language ||
    req?.query?.lang ||
    req?.query?.language ||
    req?.body?.language ||
    req?.headers?.language ||
    req?.headers?.["accept-language"];

  if (typeof requestedLocale === "string" && requestedLocale.includes(",")) {
    return normalizeLocale(requestedLocale.split(",")[0]);
  }

  return normalizeLocale(requestedLocale || "en");
};

const localizeMessage = (res, message, placeholders = {}, statusCode = 200) => {
  if (typeof message !== "string") return message;
  const locale = getResponseLocale(res);
  const messageKey = statusCode >= 500 && !hasTranslation(message, locale) ? "internal_server_error" : message;
  return t(messageKey, locale, placeholders);
};

export const handleError = (res, statusCode, message, data = {}) => {
  const messageKey = data?.messageKey || message;
  return res.status(200).send({
    success: false,
    status: statusCode,
    messageKey,
    message: localizeMessage(res, messageKey, data, statusCode),
    ...data
  });
};

export const handleSuccess = (res, statusCode, message, ...data) => {
  const responseData = data.length > 0 ? data[0] : undefined;
  const messageKey = responseData?.messageKey || message;

  return res.status(200).json({
    success: true,
    status: statusCode,
    messageKey,
    message: localizeMessage(res, messageKey, responseData, statusCode),
    data: responseData,
  });
};

export const joiErrorHandle = (res, error) => {
  return res.status(200).send({
    success: false,
    status: 400,
    message: localizeMessage(res, "invalid_input"),
    details: error.details?.[0]?.message
  });
};
