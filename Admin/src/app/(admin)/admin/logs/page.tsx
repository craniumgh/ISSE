'use client';

import { useEffect, useState, useRef } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { systemService, SystemLogs, SystemStatus } from '@/services/api/system.service';
import { usePermission } from '@/hooks/usePermission';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

export default function ServerLogsPage() {
  const router = useRouter();
  const { isLoading: isAuthLoading } = useAuth();
  const canViewLogs = usePermission('view_system_logs');

  const [logs, setLogs] = useState<string>('');
  const [errorLogs, setErrorLogs] = useState<string>('');
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lines, setLines] = useState(200);
  const [error, setError] = useState<string | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  // Fetch logs and status
  const fetchData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      
      setError(null);
      
      // Parallel fetch
      const [logsRes, statusRes] = await Promise.all([
        systemService.getLogs(lines),
        systemService.getStatus()
      ]);

      if (logsRes.success && logsRes.data) {
        setLogs(logsRes.data.logs || logsRes.data.output || '');
        setErrorLogs(logsRes.data.errorLogs || '');
        if (logsRes.data.tip) {
           setError(logsRes.data.tip);
        }
      } else {
        setError(logsRes.message || 'Failed to fetch logs');
      }

      if (statusRes.success && statusRes.data) {
        setStatus(statusRes.data);
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching server data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAuthLoading) return;
    if (!canViewLogs) {
      router.push('/admin/dashboard');
      return;
    }
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canViewLogs, isAuthLoading, router]);

  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  if (!canViewLogs) return null;

  return (
    <div className="mx-auto max-w-7xl">
      <Breadcrumb pageName="🖥️ Server Logs & System" />

      {/* System Status Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[10px] bg-white p-4 shadow-1 dark:bg-gray-dark dark:shadow-card">
          <p className="text-xs font-medium text-dark-4 dark:text-dark-6 uppercase">Uptime</p>
          <h4 className="mt-1 text-lg font-bold text-dark dark:text-white">
            {status?.uptime || '---'}
          </h4>
        </div>
        <div className="rounded-[10px] bg-white p-4 shadow-1 dark:bg-gray-dark dark:shadow-card">
          <p className="text-xs font-medium text-dark-4 dark:text-dark-6 uppercase">Memory (RSS)</p>
          <h4 className="mt-1 text-lg font-bold text-blue">
            {status?.memory.rss || '---'}
          </h4>
        </div>
        <div className="rounded-[10px] bg-white p-4 shadow-1 dark:bg-gray-dark dark:shadow-card">
          <p className="text-xs font-medium text-dark-4 dark:text-dark-6 uppercase">Node Version</p>
          <h4 className="mt-1 text-lg font-bold text-green">
            {status?.nodeVersion || '---'}
          </h4>
        </div>
        <div className="rounded-[10px] bg-white p-4 shadow-1 dark:bg-gray-dark dark:shadow-card">
          <p className="text-xs font-medium text-dark-4 dark:text-dark-6 uppercase">Platform</p>
          <h4 className="mt-1 text-lg font-bold text-purple-600">
            {status?.platform || '---'}
          </h4>
        </div>
      </div>

      {/* Logs Section */}
      <div className="rounded-[10px] bg-white shadow-1 dark:bg-gray-dark dark:shadow-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-stroke px-6 py-4 dark:border-strokedark">
          <h3 className="font-bold text-dark dark:text-white flex items-center gap-2">
            <span>📜 PM2 Console Logs</span>
            {refreshing && <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary border-r-transparent"></span>}
          </h3>
          <div className="flex items-center gap-4">
            <select 
              value={lines} 
              onChange={(e) => setLines(Number(e.target.value))}
              className="text-sm bg-gray-2 dark:bg-dark-2 border border-stroke dark:border-strokedark rounded px-2 py-1 outline-none"
            >
              <option value={100}>100 lines</option>
              <option value={200}>200 lines</option>
              <option value={500}>500 lines</option>
              <option value={1000}>1000 lines</option>
            </select>
            <button
              onClick={() => fetchData(true)}
              className="rounded bg-primary px-4 py-1.5 text-sm font-medium text-white hover:bg-opacity-90 disabled:opacity-50"
              disabled={loading || refreshing}
            >
              {refreshing ? 'Refreshing...' : '🔄 Refresh'}
            </button>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 p-4 border border-yellow-200 dark:border-yellow-800">
              <p className="text-sm text-yellow-700 dark:text-yellow-400 font-medium flex items-center gap-2">
                <span>⚠️</span> {error}
              </p>
            </div>
          )}

          {loading ? (
            <div className="flex h-96 items-center justify-center">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-r-transparent"></div>
            </div>
          ) : (
            <div className="relative">
              <div className="h-[600px] overflow-auto rounded bg-[#0d1117] p-4 font-mono text-sm leading-relaxed text-gray-300 shadow-inner custom-scrollbar">
                {logs ? (
                  <pre className="whitespace-pre-wrap break-all">
                    {logs.split('\n').map((line, i) => {
                      // Basic highlighting
                      const isError = line.toLowerCase().includes('error') || line.toLowerCase().includes('fail');
                      const isWarn = line.toLowerCase().includes('warn');
                      const isSuccess = line.toLowerCase().includes('success') || line.toLowerCase().includes('done');
                      
                      return (
                        <div key={i} className={isError ? 'text-red-400' : isWarn ? 'text-yellow-400' : isSuccess ? 'text-green-400' : ''}>
                          <span className="opacity-30 mr-4 select-none">{i + 1}</span>
                          {line}
                        </div>
                      );
                    })}
                  </pre>
                ) : (
                  <div className="flex h-full items-center justify-center text-gray-500 italic">
                    No logs found or captured yet.
                  </div>
                )}
                <div ref={logEndRef} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
