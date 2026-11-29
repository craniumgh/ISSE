'use client';

import { useEffect, useState } from "react";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import Link from "next/link";
import { reportService, Report } from "@/services/api/report.service";

export default function PendingReports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        setLoading(true);
        const response = await reportService.getReports({ report_status: "pending" });
        if (response.success && response.data) {
          setReports(response.data);
        } else {
          setError(response.message || "Failed to fetch reports");
        }
      } catch (err: any) {
        setError(err.message || "An error occurred while fetching reports");
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, []);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  return (
    <>
      <Breadcrumb pageName="🚨 Pending Reports" />

      <div className="mb-6 flex items-center justify-end gap-3">
        {!loading && (
          <button 
            onClick={() => window.location.reload()}
            className="text-body-sm text-primary hover:underline"
          >
            🔄 Refresh
          </button>
        )}
        <Link
          href="/admin/reports"
          className="rounded-lg border border-stroke bg-white px-4 py-2.5 text-body-sm font-medium hover:bg-gray-2 dark:border-strokedark dark:bg-gray-dark"
        >
          ← All Reports
        </Link>
      </div>

      <div className="rounded-[10px] bg-white p-7.5 shadow-1 dark:bg-gray-dark dark:shadow-card">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          </div>
        ) : error ? (
          <div className="p-4 text-center text-red">
            {error}
          </div>
        ) : reports.length === 0 ? (
          <div className="p-10 text-center text-dark-5 dark:text-dark-6">
            No pending reports found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-auto">
              <thead>
                <tr className="border-b border-stroke dark:border-strokedark">
                  <th className="px-4 py-4 text-left text-body-sm font-medium text-dark-4 dark:text-dark-6">
                    Report ID
                  </th>
                  <th className="px-4 py-4 text-left text-body-sm font-medium text-dark-4 dark:text-dark-6">
                    Reporter
                  </th>
                  <th className="px-4 py-4 text-left text-body-sm font-medium text-dark-4 dark:text-dark-6">
                    Reported User
                  </th>
                  <th className="px-4 py-4 text-left text-body-sm font-medium text-dark-4 dark:text-dark-6">
                    Type
                  </th>
                  <th className="px-4 py-4 text-left text-body-sm font-medium text-dark-4 dark:text-dark-6">
                    Date
                  </th>
                  <th className="px-4 py-4 text-left text-body-sm font-medium text-dark-4 dark:text-dark-6">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.report_id} className="border-b border-stroke dark:border-strokedark">
                    <td className="px-4 py-4 font-medium text-primary">
                      #{report.report_id}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-dark dark:text-white">
                          {report.reporter_name || report.reporter_fullname || report.reporter_full_name || 'N/A'}
                        </span>
                        <span className="text-xs text-dark-5">User ID: {report.reporter_user_id}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-dark dark:text-white">
                          {report.reported_name || report.reported_fullname || report.reported_full_name || 'N/A'}
                        </span>
                        <span className="text-xs text-dark-5">User ID: {report.reported_user_id}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-body-sm">{report.report_type}</td>
                    <td className="px-4 py-4 text-body-sm">{formatDate(report.reported_at)}</td>
                    <td className="px-4 py-4">
                      <Link
                        href={`/admin/reports/${report.report_id}`}
                        className="rounded bg-primary px-3 py-1 text-xs font-medium text-white hover:bg-opacity-90 shadow-sm"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}


