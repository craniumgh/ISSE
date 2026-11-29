import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

// Types
export interface AdminLoginData {
  email: string;
  password: string;
}

export interface AdminRegisterData {
  full_name: string;
  email: string;
  password: string;
  role: "admin" | "manager" | "executive";
  permissions?: Record<string, boolean>;
}

export interface AdminProfile {
  admin_id: number;
  full_name: string;
  email: string;
  role: "admin" | "manager" | "executive";
  permissions: Record<string, boolean> | null;
  is_active: number;
  created_at: string;
  updated_at: string;
  last_login: string | null;
}

export interface ChangePasswordData {
  current_password: string;
  new_password: string;
}

// Admin Authentication Service
export const adminAuthService = {
  // Login
  login: async (credentials: AdminLoginData): Promise<ApiResponse<{
    token: string;
    admin: AdminProfile;
  }>> => {
    const response = await apiClient.post(API_ENDPOINTS.ADMIN_LOGIN, credentials);
    
    // Save token to localStorage
    if (response.data?.token) {
      localStorage.setItem("admin_token", response.data.token);
      localStorage.setItem("admin_data", JSON.stringify(response.data.admin));
    }
    
    return response;
  },

  // Register
  register: async (data: AdminRegisterData): Promise<ApiResponse<AdminProfile>> => {
    return await apiClient.post(API_ENDPOINTS.ADMIN_REGISTER, data);
  },

  // Logout
  logout: () => {
    localStorage.removeItem("admin_token");
    localStorage.removeItem("token");
    localStorage.removeItem("admin_data");
    localStorage.removeItem("user");
    
    // Clear cookies
    if (typeof document !== 'undefined') {
      document.cookie = "token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      document.cookie = "admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    }
    
    apiClient.removeAuthToken();
  },

  // Get current admin
  getCurrentAdmin: (): AdminProfile | null => {
    const adminData = localStorage.getItem("admin_data");
    return adminData ? JSON.parse(adminData) : null;
  },

  // Check if authenticated
  isAuthenticated: (): boolean => {
    return !!localStorage.getItem("admin_token");
  },
};

// Admin Profile Service
export const adminProfileService = {
  // Get profile
  getProfile: async (): Promise<ApiResponse<AdminProfile>> => {
    return await apiClient.get(API_ENDPOINTS.ADMIN_PROFILE);
  },

  // Update profile
  updateProfile: async (data: { full_name: string }): Promise<ApiResponse<AdminProfile>> => {
    return await apiClient.put(API_ENDPOINTS.ADMIN_UPDATE_PROFILE, data);
  },

  // Change password
  changePassword: async (data: ChangePasswordData): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.ADMIN_CHANGE_PASSWORD, data);
  },
};

// Admin Management Service
export const adminManagementService = {
  // Get all admins
  getAdmins: async (): Promise<ApiResponse<AdminProfile[]>> => {
    return await apiClient.get(API_ENDPOINTS.ADMINS_LIST);
  },

  // Update admin status
  updateStatus: async (adminId: number, isActive: boolean): Promise<ApiResponse> => {
    return await apiClient.put(API_ENDPOINTS.ADMIN_UPDATE_STATUS, {
      admin_id: adminId,
      is_active: isActive,
    });
  },

  // RBAC Methods
  getPermissionConfig: async (): Promise<ApiResponse> => {
    return await apiClient.get(API_ENDPOINTS.RBAC_CONFIG);
  },

  getRoleDefaults: async (role: string): Promise<ApiResponse<Record<string, boolean>>> => {
    return await apiClient.get(API_ENDPOINTS.RBAC_DEFAULTS, { role });
  },

  updateAdminRBAC: async (data: { admin_id: number; role: string; permissions: Record<string, boolean> | null }): Promise<ApiResponse> => {
    return await apiClient.put(API_ENDPOINTS.RBAC_UPDATE, data);
  },

  deleteAdmin: async (adminId: number): Promise<ApiResponse> => {
    return await apiClient.delete(API_ENDPOINTS.RBAC_DELETE_ADMIN(adminId));
  },

  createAdmin: async (data: AdminRegisterData): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.RBAC_CREATE_ADMIN, data);
  },

  updateAdmin: async (
    adminId: number,
    data: { full_name?: string; email?: string; password?: string }
  ): Promise<ApiResponse> => {
    return await apiClient.put(API_ENDPOINTS.RBAC_UPDATE_ADMIN(adminId), data);
  },
};

