export const PRIMARY_ADMIN_EMAIL = "amitcarpenter198@gmail.com";

export const normalizeAdminEmail = (email = "") => String(email).trim().toLowerCase();

export const isPrimaryAdminEmail = (email) => normalizeAdminEmail(email) === PRIMARY_ADMIN_EMAIL;
