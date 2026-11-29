// Route constants

export const ADMIN_ROUTES = {
  DASHBOARD: '/admin/dashboard',
  CATEGORIES: '/admin/categories',
  CATEGORIES_CREATE: '/admin/categories/create',
  CATEGORIES_EDIT: (id: string) => `/admin/categories/${id}/edit`,
  BUSINESSES: '/admin/businesses',
  BUSINESSES_PENDING: '/admin/businesses/pending',
  BUSINESSES_DETAIL: (id: string) => `/admin/businesses/${id}`,
  USERS: '/admin/users',
  USERS_DETAIL: (id: string) => `/admin/users/${id}`,
  PAYMENTS: '/admin/payments',
  PAYMENTS_REFUNDS: '/admin/payments/refunds',
  PAYMENTS_SETTLEMENTS: '/admin/payments/settlements',
  WALLETS_MERCHANTS: '/admin/wallets/merchants',
  WALLETS_USERS: '/admin/wallets/users',
  REPORTS_TRANSACTIONS: '/admin/reports/transactions',
  REPORTS_BUSINESSES: '/admin/reports/businesses',
  REPORTS_FINANCIAL: '/admin/reports/financial',
  SUPPORT_TICKETS: '/admin/support/tickets',
  SUPPORT_DISPUTES: '/admin/support/disputes',
  SETTINGS_PAYMENT: '/admin/settings/payment',
  SETTINGS_PLATFORM: '/admin/settings/platform',
  SETTINGS_SECURITY: '/admin/settings/security',
  NOTIFICATIONS_SEND: '/admin/notifications/send',
  NOTIFICATIONS_HISTORY: '/admin/notifications/history',
  LOGIN: '/auth/admin/login',
} as const;

export const SUPER_ADMIN_ROUTES = {
  DASHBOARD: '/super-admin/dashboard',
  ADMINS: '/super-admin/admins',
  ADMINS_CREATE: '/super-admin/admins/create',
  ADMINS_EDIT: (id: string) => `/super-admin/admins/${id}/edit`,
  ROLES: '/super-admin/roles',
  ROLES_CREATE: '/super-admin/roles/create',
  ROLES_EDIT: (id: string) => `/super-admin/roles/${id}/edit`,
  ACTIVITY_LOGS: '/super-admin/activity-logs',
  SYSTEM_SETTINGS: '/super-admin/system/settings',
  SYSTEM_HEALTH: '/super-admin/system/health',
  LOGIN: '/auth/super-admin/login',
} as const;

export const PUBLIC_ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  FEATURES: '/features',
  PRICING: '/pricing',
  CONTACT: '/contact',
  STORES: '/stores',
  STORE_DETAIL: (id: string) => `/stores/${id}`,
} as const;

