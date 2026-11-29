import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

// Types
export interface SystemLogs {
  logs: string;
  errorLogs?: string;
  output?: string;
  tip?: string;
}

export interface SystemStatus {
  uptime: string;
  memory: {
    rss: string;
    heapUsed: string;
  };
  nodeVersion: string;
  platform: string;
}

// System Service
export const systemService = {
  // Get PM2 logs
  getLogs: async (lines: number = 100): Promise<ApiResponse<SystemLogs>> => {
    return await apiClient.get(API_ENDPOINTS.SYSTEM_LOGS, { lines });
  },

  // Get system status
  getStatus: async (): Promise<ApiResponse<SystemStatus>> => {
    return await apiClient.get(API_ENDPOINTS.SYSTEM_STATUS);
  },
};
