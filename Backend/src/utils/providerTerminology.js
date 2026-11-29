export const PROVIDER_ROLE_KEY = "expert";
export const PROVIDER_USER_TYPE = "Yaar";
export const PROVIDER_LABEL = "Yaar";
export const PROVIDER_LABEL_PLURAL = "Yaars";

export const EMPLOYER_ROLE_KEY = "employer";
export const EMPLOYER_USER_TYPE = "Employer";
export const CLIENT_LABEL = "Client";
export const CLIENT_LABEL_PLURAL = "Clients";

const PROVIDER_ALIASES = new Set([
  PROVIDER_ROLE_KEY,
  PROVIDER_USER_TYPE,
  "Expert",
  "yaar",
  "freelancer",
  "Freelancer",
]);

export const isProviderRole = (value) => PROVIDER_ALIASES.has(String(value || "").trim());

export const normalizeUserType = (userType) => {
  const value = String(userType || "").trim();
  if (value === "User" || value === "user" || value === EMPLOYER_ROLE_KEY || value === EMPLOYER_USER_TYPE) {
    return EMPLOYER_USER_TYPE;
  }
  if (isProviderRole(value)) return PROVIDER_USER_TYPE;
  return EMPLOYER_USER_TYPE;
};
