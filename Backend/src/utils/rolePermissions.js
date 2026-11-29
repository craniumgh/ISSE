import { PROVIDER_LABEL, PROVIDER_LABEL_PLURAL } from "./providerTerminology.js";

/**
 * @file rolePermissions.js
 * @description Central source of truth for all permission keys and default
 *              permission matrices per admin role.
 *
 * HOW IT WORKS:
 *   1. Each admin has a `role` (admin | manager | executive)
 *   2. On login, `getEffectivePermissions(role, overrides)` merges the role
 *      defaults with any per-user overrides stored in `tbl_admin.permissions`
 *   3. The result is embedded in the JWT payload and checked by `requirePermission`
 */

// ─── All Permission Keys (Single source of truth) ─────────────────────────────

export const PERMISSIONS = {
  // Dashboard
  VIEW_DASHBOARD: 'view_dashboard',

  // User Management
  VIEW_USERS: 'view_users',
  VIEW_EMPLOYERS: 'view_employers',
  MANAGE_EMPLOYERS: 'manage_employers',
  VIEW_FREELANCERS: 'view_freelancers',
  MANAGE_FREELANCERS: 'manage_freelancers',
  APPROVE_USERS: 'approve_users',
  REJECT_USERS: 'reject_users',
  SUSPEND_USERS: 'suspend_users',
  BLOCK_USERS: 'block_users',
  EDIT_USERS: 'edit_users',
  DELETE_USERS: 'delete_users',
  RESTORE_USERS: 'restore_users',
  VIEW_DELETED_USERS: 'view_deleted_users',

  // Photo Management
  APPROVE_PHOTOS: 'approve_photos',
  REJECT_PHOTOS: 'reject_photos',
  DELETE_PHOTOS: 'delete_photos',

  // Profile Change Requests
  VIEW_PROFILE_REQUESTS: 'view_profile_requests',
  MANAGE_PROFILE_REQUESTS: 'manage_profile_requests',

  // Reports & Documents
  VIEW_REPORTS: 'view_reports',
  MANAGE_REPORTS: 'manage_reports',
  VERIFY_DOCUMENTS: 'verify_documents',

  // Marketplace Sessions
  VIEW_CATEGORIES: 'view_categories',
  MANAGE_CATEGORIES: 'manage_categories',
  VIEW_FREELANCE_SERVICES: 'view_freelance_services',
  MANAGE_FREELANCE_SERVICES: 'manage_freelance_services',
  VIEW_EMPLOYER_JOBS: 'view_employer_jobs',
  MANAGE_EMPLOYER_JOBS: 'manage_employer_jobs',

  // Gigs & Bookings
  VIEW_SERVICE_BOOKINGS: 'view_service_bookings',
  MANAGE_SERVICE_BOOKINGS: 'manage_service_bookings',
  VIEW_DISPUTES: 'view_disputes',
  MANAGE_DISPUTES: 'manage_disputes',
  VIEW_JOB_APPLICATIONS: 'view_job_applications',
  MANAGE_JOB_APPLICATIONS: 'manage_job_applications',
  VIEW_INSTANT_BOOKINGS: 'view_instant_bookings',
  MANAGE_INSTANT_BOOKINGS: 'manage_instant_bookings',

  // Financials
  VIEW_WITHDRAWALS: 'view_withdrawals',
  MANAGE_WITHDRAWALS: 'manage_withdrawals',
  VIEW_INVOICES: 'view_invoices',
  MANAGE_INVOICES: 'manage_invoices',

  VIEW_PAYMENTS: 'view_payments',

  // Notifications
  SEND_BROADCASTS: 'send_broadcasts',
  VIEW_ADMIN_NOTIFICATIONS: 'view_admin_notifications',

  // System
  VIEW_SYSTEM_SETTINGS: 'view_system_settings',
  MANAGE_SYSTEM_SETTINGS: 'manage_system_settings',
  VIEW_SYSTEM_LOGS: 'view_system_logs',

  // Audit & Reports
  VIEW_AUDIT_LOGS: 'view_audit_logs',
  EXPORT_AUDIT_LOGS: 'export_audit_logs',
  VIEW_PLATFORM_REPORTS: 'view_platform_reports',

  // Admin User Management (Only top-level admin)
  MANAGE_ADMINS: 'manage_admins',

  // Chat Support
  VIEW_CHAT_SUPPORT: 'view_chat_support',
  MANAGE_CHAT_SUPPORT: 'manage_chat_support',

};

// ─── Default Permission Matrix Per Role ───────────────────────────────────────

/**
 * @type {Record<string, Record<string, boolean>>}
 */
const ROLE_DEFAULTS = {
  admin: {
    // Admin gets everything
    ...Object.fromEntries(Object.values(PERMISSIONS).map(k => [k, true])),
  },

  manager: {
    [PERMISSIONS.VIEW_DASHBOARD]: true,

    [PERMISSIONS.VIEW_USERS]: true,
    [PERMISSIONS.VIEW_EMPLOYERS]: true,
    [PERMISSIONS.MANAGE_EMPLOYERS]: true,
    [PERMISSIONS.VIEW_FREELANCERS]: true,
    [PERMISSIONS.MANAGE_FREELANCERS]: true,
    [PERMISSIONS.APPROVE_USERS]: true,
    [PERMISSIONS.REJECT_USERS]: true,
    [PERMISSIONS.SUSPEND_USERS]: true,
    [PERMISSIONS.BLOCK_USERS]: true,
    [PERMISSIONS.EDIT_USERS]: true,
    [PERMISSIONS.DELETE_USERS]: false,
    [PERMISSIONS.RESTORE_USERS]: false,
    [PERMISSIONS.VIEW_DELETED_USERS]: true,

    [PERMISSIONS.APPROVE_PHOTOS]: true,
    [PERMISSIONS.REJECT_PHOTOS]: true,
    [PERMISSIONS.DELETE_PHOTOS]: false,

    [PERMISSIONS.VIEW_PROFILE_REQUESTS]: true,
    [PERMISSIONS.MANAGE_PROFILE_REQUESTS]: true,

    [PERMISSIONS.VERIFY_DOCUMENTS]: true,

    [PERMISSIONS.VIEW_CATEGORIES]: true,
    [PERMISSIONS.MANAGE_CATEGORIES]: true,
    [PERMISSIONS.VIEW_FREELANCE_SERVICES]: true,
    [PERMISSIONS.MANAGE_FREELANCE_SERVICES]: true,
    [PERMISSIONS.VIEW_EMPLOYER_JOBS]: true,
    [PERMISSIONS.MANAGE_EMPLOYER_JOBS]: true,

    [PERMISSIONS.VIEW_SERVICE_BOOKINGS]: true,
    [PERMISSIONS.MANAGE_SERVICE_BOOKINGS]: true,
    [PERMISSIONS.VIEW_DISPUTES]: true,
    [PERMISSIONS.MANAGE_DISPUTES]: true,
    [PERMISSIONS.VIEW_JOB_APPLICATIONS]: true,
    [PERMISSIONS.MANAGE_JOB_APPLICATIONS]: true,
    [PERMISSIONS.VIEW_INSTANT_BOOKINGS]: true,
    [PERMISSIONS.MANAGE_INSTANT_BOOKINGS]: true,

    [PERMISSIONS.VIEW_WITHDRAWALS]: true,
    [PERMISSIONS.MANAGE_WITHDRAWALS]: true,
    [PERMISSIONS.VIEW_INVOICES]: true,
    [PERMISSIONS.MANAGE_INVOICES]: true,

    [PERMISSIONS.VIEW_PAYMENTS]: true,

    [PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS]: true,

    [PERMISSIONS.VIEW_CHAT_SUPPORT]: true,
    [PERMISSIONS.MANAGE_CHAT_SUPPORT]: true,

    [PERMISSIONS.VIEW_SYSTEM_SETTINGS]: false,
    [PERMISSIONS.MANAGE_SYSTEM_SETTINGS]: false,
    [PERMISSIONS.VIEW_SYSTEM_LOGS]: false,

    [PERMISSIONS.VIEW_AUDIT_LOGS]: true,
    [PERMISSIONS.EXPORT_AUDIT_LOGS]: true,
    [PERMISSIONS.VIEW_PLATFORM_REPORTS]: true,

    [PERMISSIONS.MANAGE_ADMINS]: false,
  },

  executive: {
    [PERMISSIONS.VIEW_DASHBOARD]: true,

    [PERMISSIONS.VIEW_USERS]: true,
    [PERMISSIONS.VIEW_EMPLOYERS]: true,
    [PERMISSIONS.MANAGE_EMPLOYERS]: false,
    [PERMISSIONS.VIEW_FREELANCERS]: true,
    [PERMISSIONS.MANAGE_FREELANCERS]: false,
    [PERMISSIONS.APPROVE_USERS]: false,
    [PERMISSIONS.REJECT_USERS]: false,
    [PERMISSIONS.SUSPEND_USERS]: false,
    [PERMISSIONS.BLOCK_USERS]: false,
    [PERMISSIONS.EDIT_USERS]: false,
    [PERMISSIONS.DELETE_USERS]: false,
    [PERMISSIONS.RESTORE_USERS]: false,
    [PERMISSIONS.VIEW_DELETED_USERS]: true,

    [PERMISSIONS.APPROVE_PHOTOS]: false,
    [PERMISSIONS.REJECT_PHOTOS]: false,
    [PERMISSIONS.DELETE_PHOTOS]: false,

    [PERMISSIONS.VIEW_PROFILE_REQUESTS]: true,
    [PERMISSIONS.MANAGE_PROFILE_REQUESTS]: false,

    [PERMISSIONS.VERIFY_DOCUMENTS]: false,

    [PERMISSIONS.VIEW_CATEGORIES]: true,
    [PERMISSIONS.MANAGE_CATEGORIES]: false,
    [PERMISSIONS.VIEW_FREELANCE_SERVICES]: true,
    [PERMISSIONS.MANAGE_FREELANCE_SERVICES]: false,
    [PERMISSIONS.VIEW_EMPLOYER_JOBS]: true,
    [PERMISSIONS.MANAGE_EMPLOYER_JOBS]: false,

    [PERMISSIONS.VIEW_SERVICE_BOOKINGS]: true,
    [PERMISSIONS.MANAGE_SERVICE_BOOKINGS]: false,
    [PERMISSIONS.VIEW_DISPUTES]: true,
    [PERMISSIONS.MANAGE_DISPUTES]: false,
    [PERMISSIONS.VIEW_JOB_APPLICATIONS]: true,
    [PERMISSIONS.MANAGE_JOB_APPLICATIONS]: false,
    [PERMISSIONS.VIEW_INSTANT_BOOKINGS]: true,
    [PERMISSIONS.MANAGE_INSTANT_BOOKINGS]: false,

    [PERMISSIONS.VIEW_WITHDRAWALS]: true,
    [PERMISSIONS.MANAGE_WITHDRAWALS]: false,
    [PERMISSIONS.VIEW_INVOICES]: true,
    [PERMISSIONS.MANAGE_INVOICES]: false,

    [PERMISSIONS.VIEW_PAYMENTS]: true,

    [PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS]: true,

    [PERMISSIONS.VIEW_CHAT_SUPPORT]: true,
    [PERMISSIONS.MANAGE_CHAT_SUPPORT]: false,

    [PERMISSIONS.VIEW_SYSTEM_SETTINGS]: false,
    [PERMISSIONS.MANAGE_SYSTEM_SETTINGS]: false,
    [PERMISSIONS.VIEW_SYSTEM_LOGS]: false,

    [PERMISSIONS.VIEW_AUDIT_LOGS]: false,
    [PERMISSIONS.EXPORT_AUDIT_LOGS]: false,
    [PERMISSIONS.VIEW_PLATFORM_REPORTS]: true,

    [PERMISSIONS.MANAGE_ADMINS]: false,
  },
};

const KNOWN_PERMISSION_KEYS = Object.values(PERMISSIONS);

const normalizePermissionMap = (permissions = {}) => {
  const source = permissions && typeof permissions === 'object' ? permissions : {};

  return Object.fromEntries(
    KNOWN_PERMISSION_KEYS.map((key) => [key, Boolean(source[key])])
  );
};

const parsePermissionOverrides = (overrides) => {
  if (!overrides) return {};

  let parsedOverrides = overrides;
  if (typeof overrides === 'string') {
    try {
      parsedOverrides = JSON.parse(overrides);
    } catch {
      return {};
    }
  }

  if (Array.isArray(parsedOverrides)) {
    return parsedOverrides.reduce((acc, permission) => {
      if (typeof permission === 'string') {
        acc[permission] = true;
        return acc;
      }
      if (permission?.module) {
        acc[permission.module] = permission.canWrite !== false;
      }
      return acc;
    }, {});
  }

  if (!parsedOverrides || typeof parsedOverrides !== 'object') {
    return {};
  }

  return parsedOverrides;
};

const sanitizePermissionOverrides = (overrides = {}) => {
  const cleanOverrides = {};

  for (const key of KNOWN_PERMISSION_KEYS) {
    if (Object.prototype.hasOwnProperty.call(overrides, key)) {
      cleanOverrides[key] = Boolean(overrides[key]);
    }
  }

  return cleanOverrides;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Computes the effective permission map for an admin.
 * Role defaults are used as the base; per-user JSON overrides are applied on top.
 *
 * @param {string} role - 'admin' | 'manager' | 'executive'
 * @param {Record<string, boolean> | null | string} overrides - JSON overrides from DB
 * @returns {Record<string, boolean>} Flat permission map
 */
export const getEffectivePermissions = (role, overrides = null) => {
  const base = normalizePermissionMap(ROLE_DEFAULTS[role] ?? ROLE_DEFAULTS['executive']);
  const cleanOverrides = sanitizePermissionOverrides(parsePermissionOverrides(overrides));

  return normalizePermissionMap({ ...base, ...cleanOverrides });
};

/**
 * Returns the raw default matrix for a given role (used in UI).
 * @param {string} role
 */
export const getRoleDefaults = (role) => {
  return normalizePermissionMap(ROLE_DEFAULTS[role] ?? ROLE_DEFAULTS['executive']);
};

/**
 * Returns all permission keys grouped by module for checkbox UI.
 */
export const getPermissionsGrouped = () => [
  {
    module: 'Dashboard',
    permissions: [
      { key: PERMISSIONS.VIEW_DASHBOARD, label: 'View Platform Dashboard' },
    ],
  },
  {
    module: 'Client Management',
    permissions: [
      { key: PERMISSIONS.VIEW_USERS, label: 'View Legacy Users' },
      { key: PERMISSIONS.APPROVE_USERS, label: 'Approve Legacy Users' },
      { key: PERMISSIONS.REJECT_USERS, label: 'Reject Legacy Users' },
      { key: PERMISSIONS.SUSPEND_USERS, label: 'Suspend Legacy Users' },
      { key: PERMISSIONS.BLOCK_USERS, label: 'Block / Unblock Legacy Users' },
      { key: PERMISSIONS.EDIT_USERS, label: 'Edit Legacy Users' },
      { key: PERMISSIONS.DELETE_USERS, label: 'Delete Legacy Users' },
      { key: PERMISSIONS.RESTORE_USERS, label: 'Restore Deleted Legacy Users' },
      { key: PERMISSIONS.VIEW_DELETED_USERS, label: 'View Deleted Legacy Users' },
      { key: PERMISSIONS.APPROVE_PHOTOS, label: 'Approve User Photos' },
      { key: PERMISSIONS.REJECT_PHOTOS, label: 'Reject User Photos' },
      { key: PERMISSIONS.DELETE_PHOTOS, label: 'Delete User Photos' },
      { key: PERMISSIONS.VIEW_EMPLOYERS, label: 'View Clients' },
      { key: PERMISSIONS.MANAGE_EMPLOYERS, label: 'Edit / Suspend Clients' },
    ],
  },
  {
    module: 'Profile Requests',
    permissions: [
      { key: PERMISSIONS.VIEW_PROFILE_REQUESTS, label: 'View Profile Change Requests' },
      { key: PERMISSIONS.MANAGE_PROFILE_REQUESTS, label: 'Approve / Reject Profile Change Requests' },
    ],
  },
  {
    module: `${PROVIDER_LABEL} Management`,
    permissions: [
      { key: PERMISSIONS.VIEW_FREELANCERS, label: `View ${PROVIDER_LABEL_PLURAL}` },
      { key: PERMISSIONS.MANAGE_FREELANCERS, label: `Approve / Reject / Suspend ${PROVIDER_LABEL_PLURAL}` },
      { key: PERMISSIONS.VERIFY_DOCUMENTS, label: `Review ${PROVIDER_LABEL} Documents & KYC` },
    ],
  },
  {
    module: 'Marketplace Sessions',
    permissions: [
      { key: PERMISSIONS.VIEW_CATEGORIES, label: 'View Categories' },
      { key: PERMISSIONS.MANAGE_CATEGORIES, label: 'Create / Edit / Delete Categories' },
      { key: PERMISSIONS.VIEW_FREELANCE_SERVICES, label: 'View Yaar Sessions' },
      { key: PERMISSIONS.MANAGE_FREELANCE_SERVICES, label: 'Activate / Suspend / Delete Yaar Sessions' },
      { key: PERMISSIONS.VIEW_EMPLOYER_JOBS, label: 'View Client Posts' },
      { key: PERMISSIONS.MANAGE_EMPLOYER_JOBS, label: 'Activate / Suspend / Delete Posts' },
    ],
  },
  {
    module: 'Gigs & Bookings',
    permissions: [
      { key: PERMISSIONS.VIEW_SERVICE_BOOKINGS, label: 'View Session Bookings' },
      { key: PERMISSIONS.MANAGE_SERVICE_BOOKINGS, label: 'Cancel / Void Session Bookings' },
      { key: PERMISSIONS.VIEW_DISPUTES, label: 'View Booking Disputes' },
      { key: PERMISSIONS.MANAGE_DISPUTES, label: 'Resolve / Refund / Release Disputes' },
      { key: PERMISSIONS.VIEW_JOB_APPLICATIONS, label: 'View Job Applications' },
      { key: PERMISSIONS.MANAGE_JOB_APPLICATIONS, label: 'Cancel Job Application Contracts' },
      { key: PERMISSIONS.VIEW_INSTANT_BOOKINGS, label: 'View Instant Bookings' },
      { key: PERMISSIONS.MANAGE_INSTANT_BOOKINGS, label: 'Approve / Reject Instant Posts' },
    ],
  },
  {
    module: 'Financials',
    permissions: [
      { key: PERMISSIONS.VIEW_WITHDRAWALS, label: 'View Withdrawals' },
      { key: PERMISSIONS.MANAGE_WITHDRAWALS, label: 'Approve / Reject / Mark Payout Paid' },
      { key: PERMISSIONS.VIEW_PAYMENTS, label: 'View Payment Transactions' },
      { key: PERMISSIONS.VIEW_INVOICES, label: 'View Invoices' },
      { key: PERMISSIONS.MANAGE_INVOICES, label: 'Resend / Manage Invoices' },
    ],
  },
  {
    module: 'Communication',
    permissions: [
      { key: PERMISSIONS.VIEW_CHAT_SUPPORT, label: 'View Support Chat' },
      { key: PERMISSIONS.MANAGE_CHAT_SUPPORT, label: 'Reply / Edit / Delete Support Messages' },
    ],
  },
  {
    module: 'Admin Notifications',
    permissions: [
      { key: PERMISSIONS.VIEW_ADMIN_NOTIFICATIONS, label: 'View Admin Notifications' },
    ],
  },
  {
    module: 'System Settings',
    permissions: [
      { key: PERMISSIONS.VIEW_SYSTEM_SETTINGS, label: 'View Platform Settings' },
      { key: PERMISSIONS.MANAGE_SYSTEM_SETTINGS, label: 'Update Platform Settings & Commission' },
    ],
  },
  {
    module: 'Audit & Monitoring',
    permissions: [
      { key: PERMISSIONS.VIEW_AUDIT_LOGS, label: 'View Audit Logs' },
      { key: PERMISSIONS.EXPORT_AUDIT_LOGS, label: 'Export Audit Logs' },
      { key: PERMISSIONS.VIEW_SYSTEM_LOGS, label: 'View Server Logs' },
      { key: PERMISSIONS.VIEW_PLATFORM_REPORTS, label: 'View Platform Reports' },
    ],
  },
  {
    module: 'Role Management',
    permissions: [
      { key: PERMISSIONS.MANAGE_ADMINS, label: 'Create / Edit / Delete Admins & Roles' },
    ],
  },
];

export default ROLE_DEFAULTS;
