/**
 * @file page.tsx (Platform Reports)
 * @description Comprehensive business analytics dashboard featuring user growth,
 *              revenue trends, and operational performance KPIs.
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import { auditService } from '@/services/api/audit.service';
import { PlatformReport } from '@/types/audit';
import { cn } from '@/lib/utils';

const PlatformReportsPage = () => {
  const [report, setReport] = useState<PlatformReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [range, setRange] = useState('30d');
  const [isExporting, setIsExporting] = useState(false);

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await auditService.getPlatformReport({ range });
      if (response.success && response.data) {
        setReport(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch platform report:", error);
    } finally {
      setIsLoading(false);
    }
  }, [range]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const StatCard = ({ title, value, detail, color = 'primary' }: any) => (
    <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3 flex flex-col justify-between">
      <div>
        <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{title}</p>
        <h3 className={cn("text-3xl font-bold mt-2", {
          'text-primary': color === 'primary',
          'text-success': color === 'success',
          'text-danger': color === 'danger',
          'text-warning': color === 'warning',
          'text-dark dark:text-white': color === 'dark'
        })}>
          {value}
        </h3>
      </div>
      {detail && <div className="mt-4 text-xs font-medium text-gray-400 bg-gray-50 dark:bg-dark-3 p-2 rounded">{detail}</div>}
    </div>
  );

  if (isLoading && !report) {
    return (
      <div className="flex justify-center items-center h-96">
        <div className="text-center">
          <p className="text-lg font-medium text-gray-500 animate-pulse">Generating platform analysis...</p>
          <p className="text-sm text-gray-400 mt-2">Aggregating real-time data from all modules</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex items-center justify-between mb-6">
        <Breadcrumb pageName="Platform Analytics" />
        <div className="flex gap-2 bg-white dark:bg-gray-dark p-1 rounded-lg border border-stroke dark:border-dark-3 shadow-1">
          {['7d', '30d', '90d', 'all'].map(r => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={cn("px-4 py-1.5 text-xs font-bold rounded-md transition-all", 
                range === r ? "bg-primary text-white shadow-lg" : "text-gray-500 hover:text-dark dark:hover:text-white"
              )}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Section */}
      <h2 className="text-lg font-bold text-dark dark:text-white mb-4 flex items-center gap-2">
        <span className="w-2 h-6 bg-primary rounded-full"></span>
        User & Engagement Overview
      </h2>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <StatCard 
          title="Total Users" 
          value={report?.user_stats.total_users?.toLocaleString()} 
          detail={`Active: ${report?.user_stats.active_users} | Blocked: ${report?.user_stats.blocked_users}`}
          color="dark"
        />
        <StatCard 
          title="Approved Profiles" 
          value={report?.user_stats.approved_profiles?.toLocaleString()} 
          detail={`Approval Rate: ${Math.round((report?.user_stats.approved_profiles / report?.user_stats.total_users) * 100)}%`}
          color="success"
        />
        <StatCard 
          title="Premium Users" 
          value={report?.revenue_stats.active_premium_users?.toLocaleString()} 
          detail={`${Math.round((report?.revenue_stats.active_premium_users / report?.user_stats.total_users) * 100)}% Conversion`}
          color="primary"
        />
        <StatCard 
          title="Match Engagement" 
          value={report?.match_stats.total_accepted_matches?.toLocaleString()} 
          detail={`Success Rate: ${Math.round((report?.match_stats.total_accepted_matches / report?.match_stats.total_matches) * 100)}%`}
          color="warning"
        />
      </div>

      {/* Revenue & Growth Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Revenue Breakdown */}
        <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3">
          <h3 className="text-base font-bold text-dark dark:text-white mb-6 border-b border-stroke dark:border-dark-3 pb-4">Financial Performance</h3>
          <div className="space-y-6">
            <div className="flex justify-between items-end">
              <div>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">Total Transaction Volume</p>
                <p className="text-3xl font-black text-dark dark:text-white mt-1">₹{report?.revenue_stats.total_revenue?.toLocaleString()}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">Growth</p>
                <div className="flex items-center text-success font-bold mt-1">
                  <svg className="w-4 h-4 fill-current mr-1" viewBox="0 0 20 20"><path d="M10 1l6 8h-4v10H8V9H4l6-8z"/></svg>
                  <span>+12.5%</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-6 border-t border-stroke dark:border-dark-3">
              <div className="p-4 bg-gray-50 dark:bg-dark-2 rounded-lg">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Successful Trx</p>
                <p className="text-xl font-bold text-success mt-1">{report?.revenue_stats.successful_transactions}</p>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-dark-2 rounded-lg">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Failed Trx</p>
                <p className="text-xl font-bold text-danger mt-1">{report?.revenue_stats.failed_transactions}</p>
              </div>
            </div>

            <div className="pt-4">
              <div className="flex justify-between mb-2">
                <span className="text-sm font-medium text-dark dark:text-white italic">Avg Order Value (AOV)</span>
                <span className="text-sm font-bold text-primary italic">₹{Math.round(report?.revenue_stats.total_revenue / report?.revenue_stats.successful_transactions) || 0}</span>
              </div>
              <div className="w-full h-1 bg-gray-100 dark:bg-dark-3 rounded-full overflow-hidden">
                <div className="h-full bg-primary" style={{ width: '70%' }}></div>
              </div>
            </div>
          </div>
        </div>

        {/* Verification & Risk */}
        <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3">
          <h3 className="text-base font-bold text-dark dark:text-white mb-6 border-b border-stroke dark:border-dark-3 pb-4">Verification & Security Health</h3>
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Document Status</p>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-500 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-success"></span> Verified
                    </span>
                    <span className="text-sm font-bold text-dark dark:text-white">{report?.verification_stats.verified_documents}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-500 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-warning"></span> Pending
                    </span>
                    <span className="text-sm font-bold text-dark dark:text-white">{report?.verification_stats.pending_documents}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-500 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-danger"></span> Rejected
                    </span>
                    <span className="text-sm font-bold text-dark dark:text-white">{report?.verification_stats.rejected_documents}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4 border-l border-stroke dark:border-dark-3 pl-6">
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">User Reports</p>
                <div className="mt-4 flex flex-col items-center">
                  <div className="text-4xl font-black text-danger">{report?.report_stats.total_user_reports}</div>
                  <p className="text-[10px] text-gray-400 font-bold uppercase mt-1">Pending Action</p>
                  <div className="mt-6 w-full text-center">
                    <button className="text-xs text-primary font-bold underline hover:bg-primary/5 px-2 py-1 rounded transition">View All Reports</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Registration Trend (Represented as a list since we don't have chart lib context fully verified) */}
      <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-base font-bold text-dark dark:text-white">Recent Registration Trend</h3>
          <button className="text-xs text-primary font-bold hover:underline">View Detailed Chart</button>
        </div>
        <div className="flex items-end gap-2 h-40">
          {report?.registration_trend.map((day, idx) => {
            const max = Math.max(...report.registration_trend.map(d => d.count), 1);
            const height = (day.count / max) * 100;
            return (
              <div key={idx} className="flex-1 flex flex-col items-center group">
                <div className="w-full relative">
                   <div 
                    className="w-full bg-primary bg-opacity-20 group-hover:bg-opacity-40 transition-all rounded-t-sm" 
                    style={{ height: `${height}%` }}
                  >
                    <div className="opacity-0 group-hover:opacity-100 absolute -top-8 left-1/2 -translate-x-1/2 bg-dark text-white text-[10px] px-2 py-1 rounded whitespace-nowrap z-10 transition">
                      {day.count} Users
                    </div>
                  </div>
                </div>
                <span className="text-[8px] text-gray-400 mt-2 rotate-45 origin-left whitespace-nowrap">{day.date}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default PlatformReportsPage;
