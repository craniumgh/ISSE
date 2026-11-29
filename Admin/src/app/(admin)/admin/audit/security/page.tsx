/**
 * @file page.tsx (Security Events)
 * @description Central interface for security event monitoring, resolve workflows,
 *              and risk analysis.
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import SecurityEventTable from '@/components/Audit/SecurityEventTable';
import { auditService } from '@/services/api/audit.service';
import { SecurityEvent } from '@/types/audit';
import { Pagination } from '@/components/ui/Pagination';

const SecurityPage = () => {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({
    risk_level: '',
    resolved: '',
    event_type: '',
  });

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await auditService.getSecurityEvents({
        page,
        limit: 50,
        ...filters
      });
      if (response.success && response.data) {
        setEvents(response.data.events);
        setTotalPages(Math.ceil(response.data.pagination.total / 50));
      }
    } catch (error) {
      console.error("Failed to fetch events:", error);
    } finally {
      setIsLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex items-center justify-between mb-6">
        <Breadcrumb pageName="Security & Threat Monitoring" />
        <div className="flex gap-2">
          <button 
            onClick={fetchEvents}
            className="rounded-lg border border-stroke bg-white px-4 py-2 text-sm font-medium text-dark hover:bg-gray-50 dark:border-dark-3 dark:bg-gray-dark dark:text-white"
          >
            Refresh Logs
          </button>
        </div>
      </div>

      {/* Warning Alert for High Risk */}
      {events.some(e => !e.resolved && (e.risk_level === 'high' || e.risk_level === 'critical')) && (
        <div className="mb-6 rounded-[10px] bg-danger/5 border border-danger/20 p-4 flex items-center gap-4 animate-flash">
          <div className="size-10 rounded-full bg-danger/10 flex items-center justify-center text-danger shrink-0 ring-4 ring-danger/10">
            <svg className="size-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <h4 className="text-sm font-black text-danger uppercase tracking-wider">Critical Threats Detected</h4>
            <p className="text-xs text-danger/80 font-medium">There are unresolved high-risk security events that require immediate attention from the system administrator.</p>
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="mb-6 rounded-[10px] bg-white p-4 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3 flex flex-wrap gap-4">
        <div className="w-[200px]">
          <label className="mb-2 block text-[10px] font-black text-gray-400 uppercase tracking-widest">Risk Potential</label>
          <select
            name="risk_level"
            value={filters.risk_level}
            onChange={handleFilterChange}
            className="w-full rounded-lg border border-stroke bg-transparent py-2 px-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
          >
            <option value="">All Levels</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>

        <div className="w-[150px]">
          <label className="mb-2 block text-[10px] font-black text-gray-400 uppercase tracking-widest">Resolution Status</label>
          <select
            name="resolved"
            value={filters.resolved}
            onChange={handleFilterChange}
            className="w-full rounded-lg border border-stroke bg-transparent py-2 px-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
          >
            <option value="">All Events</option>
            <option value="1">Resolved</option>
            <option value="0">Unresolved</option>
          </select>
        </div>

        <div className="w-[200px]">
          <label className="mb-2 block text-[10px] font-black text-gray-400 uppercase tracking-widest">Event Nature</label>
          <select
            name="event_type"
            value={filters.event_type}
            onChange={handleFilterChange}
            className="w-full rounded-lg border border-stroke bg-transparent py-2 px-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2"
          >
            <option value="">All Events</option>
            <option value="login_failure">Login Failures</option>
            <option value="brute_force">Possible Brute Force</option>
            <option value="suspicious_activity">Suspicious Activity</option>
            <option value="unauthorized_access">Unauthorized Access</option>
          </select>
        </div>
      </div>

      {/* Results Table */}
      <SecurityEventTable 
        events={events} 
        isLoading={isLoading} 
        onRefresh={fetchEvents}
      />

      {/* Pagination */}
      <div className="mt-6 flex justify-end">
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};

export default SecurityPage;
