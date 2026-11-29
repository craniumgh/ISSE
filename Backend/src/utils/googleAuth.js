const GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";

const getAllowedClientIds = () =>
  String(process.env.GOOGLE_CLIENT_IDS || process.env.GOOGLE_CLIENT_ID || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

export const verifyGoogleIdToken = async (credential) => {
  const token = String(credential || "").trim();
  if (!token) {
    return { error: "Google credential is required" };
  }

  const allowedClientIds = getAllowedClientIds();
  if (allowedClientIds.length === 0) {
    return { error: "Google login is not configured" };
  }

  const response = await fetch(`${GOOGLE_TOKENINFO_URL}?id_token=${encodeURIComponent(token)}`);
  if (!response.ok) {
    return { error: "Invalid Google credential" };
  }

  const payload = await response.json();
  if (!allowedClientIds.includes(payload.aud)) {
    return { error: "Google credential audience is not allowed" };
  }

  if (!["accounts.google.com", "https://accounts.google.com"].includes(payload.iss)) {
    return { error: "Google credential issuer is invalid" };
  }

  if (payload.email_verified !== "true" && payload.email_verified !== true) {
    return { error: "Google email is not verified" };
  }

  return {
    payload: {
      sub: String(payload.sub || ""),
      email: String(payload.email || "").trim().toLowerCase(),
      name: String(payload.name || "").trim(),
      givenName: String(payload.given_name || "").trim(),
      familyName: String(payload.family_name || "").trim(),
      picture: String(payload.picture || "").trim(),
    },
  };
};

export const splitGoogleName = (profile) => {
  const name = String(profile?.name || "").trim().replace(/\s+/g, " ");
  let givenName = String(profile?.givenName || "").trim();
  let familyName = String(profile?.familyName || "").trim();

  // If givenName already ends with familyName, strip familyName from givenName
  if (givenName && familyName && givenName.toLowerCase().endsWith(familyName.toLowerCase())) {
    givenName = givenName.slice(0, givenName.length - familyName.length).trim();
  }

  if (givenName || familyName) {
    return { firstName: givenName || name.split(" ")[0] || "", lastName: familyName };
  }

  const [firstName, ...rest] = name.split(" ").filter(Boolean);
  return { firstName: firstName || "", lastName: rest.join(" ") };
};

export const googlePseudoPhone = (sub) => {
  return `G${String(sub || "").replace(/\D/g, "").slice(-14).padStart(14, "0")}`;
};
