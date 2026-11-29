import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

// Types
export interface DashboardStats {
  total_products: number;
  pending_orders: number;
  paid_orders: number;
  total_revenue: number;
  total_revenue_inr?: number;
  total_revenue_usd?: number;
  total_subscribers: number;
  total_inquiries: number;
}

export interface RecentActivity {
  id: number;
  action_type: string;
  description: string;
  timestamp: string;
  user_name?: string;
  user_id?: number;
}

// Dashboard Service
export const dashboardService = {
  // Get dashboard statistics
  getStats: async (): Promise<ApiResponse<DashboardStats>> => {
    return await apiClient.get(API_ENDPOINTS.DASHBOARD_STATS);
  },

  // Get recent activities (if separate endpoint exists)
  getRecentActivities: async (limit: number = 10): Promise<ApiResponse<RecentActivity[]>> => {
    return await apiClient.get(`${API_ENDPOINTS.DASHBOARD_STATS}/activities`, { limit });
  },
};

