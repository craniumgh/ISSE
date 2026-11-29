/**
 * @file page.tsx (Audit Logs)
 * @description Main UI for viewing and filtering audit logs. Supports CSV export
 *              and paginated results.
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import AuditLogTable from '@/components/Audit/AuditLogTable';
import { auditService } from '@/services/api/audit.service';
import { AuditLog, AuditSummary } from '@/types/audit';
import { Pagination } from '@/components/ui/Pagination';
import { DownloadIcon } from '@/components/Tables/icons';
import { PermissionGate } from '@/components/Auth/PermissionGate';

const AuditPage = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({
    action_category: '',
    status: '',
    search: '',
    start_date: '',
    end_date: '',
  });

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await auditService.getAuditLogs({
        page,
        limit: 50,
        ...filters
      });
      if (response.success && response.data) {
        setLogs(response.data.logs);
        setTotalPages(response.data.pagination.total_pages);
      }
    } catch (error) {
      console.error("Failed to fetch logs:", error);
    } finally {
      setIsLoading(false);
    }
  }, [page, filters]);

  const fetchSummary = useCallback(async () => {
    try {
      const response = await auditService.getAuditSummary({
        start_date: filters.start_date,
        end_date: filters.end_date
      });
      if (response.success && response.data) {
        setSummary(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch summary:", error);
    }
  }, [filters.start_date, filters.end_date]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
    setPage(1); // Reset to first page on filter change
  };



  return (
    <PermissionGate permission="view_audit_logs">
      <div className="mx-auto max-w-7xl">
      <Breadcrumb pageName="Audit Logs" />

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3">
          <p className="text-sm font-medium text-gray-500">Total Activities</p>
          <h3 className="text-2xl font-bold text-dark dark:text-white mt-1">
            {summary?.totals?.total_logs?.toLocaleString() || '0'}
          </h3>
        </div>
        <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3 border-l-4 border-l-success">
          <p className="text-sm font-medium text-gray-500">Success Rate</p>
          <h3 className="text-2xl font-bold text-success mt-1">
            {summary?.totals?.total_logs ? Math.round(((summary.totals.success_count || 0) / summary.totals.total_logs) * 100) : 0}%
          </h3>
        </div>
        <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3 border-l-4 border-l-danger">
          <p className="text-sm font-medium text-gray-500">Failed Actions</p>
          <h3 className="text-2xl font-bold text-danger mt-1">
            {summary?.totals?.failure_count?.toLocaleString() || '0'}
          </h3>
        </div>
        <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3">
          <p className="text-sm font-medium text-gray-500">Unique Actors</p>
          <h3 className="text-2xl font-bold text-dark dark:text-white mt-1">
            {summary?.totals?.unique_actors?.toLocaleString() || '0'}
          </h3>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mb-6 rounded-[10px] bg-white p-4 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="mb-2 block text-sm font-medium text-dark dark:text-white">Search</label>
            <input
              type="text"
              name="search"
              placeholder="Search actions, actors..."
              value={filters.search}
              onChange={handleFilterChange}
              className="w-full rounded-lg border border-stroke bg-transparent py-2 px-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
            />
          </div>

          <div className="w-[150px]">
            <label className="mb-2 block text-sm font-medium text-dark dark:text-white">Category</label>
            <select
              name="action_category"
              value={filters.action_category}
              onChange={handleFilterChange}
              className="w-full rounded-lg border border-stroke bg-transparent py-2 px-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
            >
              <option value="">All Categories</option>
              <option value="auth">Auth</option>
              <option value="user_management">User Management</option>
              <option value="subscription">Subscription</option>
              <option value="settings">Settings</option>
              <option value="system">System</option>
            </select>
          </div>

          <div className="w-[150px]">
            <label className="mb-2 block text-sm font-medium text-dark dark:text-white">Status</label>
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
              className="w-full rounded-lg border border-stroke bg-transparent py-2 px-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
            >
              <option value="">All Status</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
            </select>
          </div>

          <div className="w-[150px]">
            <label className="mb-2 block text-sm font-medium text-dark dark:text-white">Start Date</label>
            <input
              type="date"
              name="start_date"
              value={filters.start_date}
              onChange={handleFilterChange}
              className="w-full rounded-lg border border-stroke bg-transparent py-2 px-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
            />
          </div>

          <div className="w-[150px]">
            <label className="mb-2 block text-sm font-medium text-dark dark:text-white">End Date</label>
            <input
              type="date"
              name="end_date"
              value={filters.end_date}
              onChange={handleFilterChange}
              className="w-full rounded-lg border border-stroke bg-transparent py-2 px-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
            />
          </div>

        </div>
      </div>

      {/* Log Table */}
      <AuditLogTable logs={logs} isLoading={isLoading} />

      {/* Pagination */}
      <div className="mt-6 flex justify-end">
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>
      </div>
    </PermissionGate>
  );
};

export default AuditPage;
