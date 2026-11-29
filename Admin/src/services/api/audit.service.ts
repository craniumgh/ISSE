/**
 * @file audit.service.ts
 * @description API service for the Audit & Reports system.
 */

import { apiClient } from "./client";
import {
  AuditLog,
  SecurityEvent,
  AuditSummary,
  PlatformReport
} from "../../types/audit";
import { ApiResponse } from "./config";

class AuditService {
  /**
   * Fetch audit logs with pagination and filters
   */
  async getAuditLogs(params: {
    page?: number;
    limit?: number;
    actor_id?: number;
    actor_type?: string;
    action_category?: string;
    action_type?: string;
    status?: string;
    start_date?: string;
    end_date?: string;
    search?: string;
  }): Promise<ApiResponse<{
    logs: AuditLog[];
    pagination: { total: number; page: number; limit: number; total_pages: number };
  }>> {
    return apiClient.get("/admin/audit/logs", params);
  }

  /**
   * Fetch summary KPIs for audit logs
   */
  async getAuditSummary(params?: {
    start_date?: string;
    end_date?: string;
  }): Promise<ApiResponse<AuditSummary>> {
    return apiClient.get("/admin/audit/summary", params);
  }

  /**
   * Fetch actions performed by a specific admin
   */
  async getAdminActions(admin_id: number, params?: {
    start_date?: string;
    end_date?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<{ logs: AuditLog[]; summary: any }>> {
    return apiClient.get(`/admin/audit/admin/${admin_id}`, params);
  }

  /**
   * Fetch complete event timeline for a user
   */
  async getUserTimeline(user_id: number): Promise<ApiResponse<any[]>> {
    return apiClient.get(`/admin/audit/user-timeline/${user_id}`);
  }

  /**
   * Fetch security events
   */
  async getSecurityEvents(params: {
    page?: number;
    limit?: number;
    event_type?: string;
    risk_level?: string;
    resolved?: string;
    start_date?: string;
    end_date?: string;
  }): Promise<ApiResponse<{
    events: SecurityEvent[];
    pagination: { total: number; page: number; limit: number };
  }>> {
    return apiClient.get("/admin/audit/security", params);
  }

  /**
   * Mark a security event as resolved
   */
  async resolveSecurityEvent(event_id: number): Promise<ApiResponse<any>> {
    return apiClient.post(`/admin/audit/security/${event_id}/resolve`);
  }

  /**
   * Fetch platform analytics report
   */
  async getPlatformReport(params?: {
    range?: string;
    start_date?: string;
    end_date?: string;
  }): Promise<ApiResponse<PlatformReport>> {
    return apiClient.get("/admin/reports/platform", params);
  }

  /**
   * Trigger CSV download of audit logs
   */
  async downloadAuditLogsCsv(params: {
    start_date?: string;
    end_date?: string;
    action_category?: string;
  }): Promise<void> {
    const queryString = new URLSearchParams(
      Object.entries(params).reduce((acc, [key, value]) => {
        if (value) acc[key] = String(value);
        return acc;
      }, {} as Record<string, string>)
    ).toString();

    const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000/api";
    const token = localStorage.getItem("admin_token") || localStorage.getItem("token");

    // Using window.open or a temporary link for download with auth token in query if needed,
    // but better is to fetch as blob if security is high.
    // However, for simplicity and since the API supports it, we'll try a blob fetch.

    try {
      const response = await fetch(`${baseUrl}/admin/audit/export?${queryString}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) throw new Error('Download failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (error) {
      console.error("Export failed:", error);
      throw error;
    }
  }
}

export const auditService = new AuditService();
