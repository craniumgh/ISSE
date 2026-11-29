'use client';

import { useEffect, useState } from 'react';
import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { isseService, DashboardStats, Application, Partnership } from '@/services/api/isse.service';
import { FiUsers, FiBriefcase, FiMail, FiSend, FiCheckCircle, FiClock, FiXCircle, FiArrowRight, FiRefreshCw, FiEye } from 'react-icons/fi';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await isseService.getDashboardStats();
      if (res.success && res.data) {
        setStats(res.data);
      } else {
        setError(res.message || 'Failed to load ISSE stats');
      }
    } catch (err: any) {
      setError(err.message || 'Error fetching dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      case 'under_review': return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
      case 'approved': return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'rejected': return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
      case 'enrolled': return 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20';
      case 'completed': return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20';
      default: return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb pageName="ISSE Global Admissions Command Center" />
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Real-time cohort applications, institutional partnerships & platform engagement overview.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchStats}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 text-sm font-semibold transition"
          >
            <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-primary' : ''}`} />
            Refresh
          </button>
          <Link
            href="/admin/applications"
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl shadow-sm text-sm font-semibold hover:bg-opacity-90 transition"
          >
            Review Applications <FiArrowRight />
          </Link>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-between text-sm">
          <span>⚠️ {error}</span>
          <button onClick={fetchStats} className="font-bold underline uppercase text-xs">Retry</button>
        </div>
      )}

      {/* Key Metric Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Applications */}
        <Link href="/admin/applications" className="group rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800 hover:border-primary/40 hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">Total Applications</p>
              <h3 className="text-3xl font-black text-gray-900 dark:text-white mt-1">
                {loading ? '...' : (stats?.applications.total || 0)}
              </h3>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center text-xl group-hover:scale-110 transition">
              <FiUsers />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
            <FiClock className="w-3.5 h-3.5" />
            <span>{stats?.applications.pending || 0} Pending Review</span>
          </div>
        </Link>

        {/* Partnerships */}
        <Link href="/admin/partnerships" className="group rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800 hover:border-emerald-500/40 hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">Institutional Partners</p>
              <h3 className="text-3xl font-black text-gray-900 dark:text-white mt-1">
                {loading ? '...' : (stats?.partnerships.total || 0)}
              </h3>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 flex items-center justify-center text-xl group-hover:scale-110 transition">
              <FiBriefcase />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
            <span>{stats?.partnerships.new || 0} New Proposals</span>
          </div>
        </Link>

        {/* Contact Inquiries */}
        <Link href="/admin/inquiries" className="group rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800 hover:border-purple-500/40 hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">Contact Inquiries</p>
              <h3 className="text-3xl font-black text-gray-900 dark:text-white mt-1">
                {loading ? '...' : (stats?.contacts.total || 0)}
              </h3>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-purple-50 dark:bg-purple-900/20 text-purple-600 flex items-center justify-center text-xl group-hover:scale-110 transition">
              <FiMail />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-purple-600 dark:text-purple-400">
            <span className="h-2 w-2 rounded-full bg-purple-500"></span>
            <span>{stats?.contacts.new || 0} Unread Inquiries</span>
          </div>
        </Link>

        {/* Newsletter Subscribers */}
        <Link href="/admin/newsletter" className="group rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800 hover:border-amber-500/40 hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">Subscribers</p>
              <h3 className="text-3xl font-black text-gray-900 dark:text-white mt-1">
                {loading ? '...' : (stats?.newsletters.subscribers || 0)}
              </h3>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 flex items-center justify-center text-xl group-hover:scale-110 transition">
              <FiSend />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
            <span>Global Newsletter Audience</span>
          </div>
        </Link>
      </div>

      {/* Cohort Application Pipeline Breakdown */}
      <div className="rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800">
        <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <span>📊</span> Application Pipeline Breakdown
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/10">
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wide">Pending</span>
            <p className="text-2xl font-black text-gray-900 dark:text-white mt-1">{stats?.applications.pending || 0}</p>
          </div>
          <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/10">
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wide">Under Review</span>
            <p className="text-2xl font-black text-gray-900 dark:text-white mt-1">{stats?.applications.under_review || 0}</p>
          </div>
          <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">Approved</span>
            <p className="text-2xl font-black text-gray-900 dark:text-white mt-1">{stats?.applications.approved || 0}</p>
          </div>
          <div className="p-4 rounded-xl bg-rose-500/5 border border-rose-500/10">
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wide">Rejected</span>
            <p className="text-2xl font-black text-gray-900 dark:text-white mt-1">{stats?.applications.rejected || 0}</p>
          </div>
          <div className="p-4 rounded-xl bg-teal-500/5 border border-teal-500/10">
            <span className="text-xs font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wide">Enrolled</span>
            <p className="text-2xl font-black text-gray-900 dark:text-white mt-1">{stats?.applications.enrolled || 0}</p>
          </div>
          <div className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/10">
            <span className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wide">Completed</span>
            <p className="text-2xl font-black text-gray-900 dark:text-white mt-1">{stats?.applications.completed || 0}</p>
          </div>
        </div>
      </div>

      {/* Tables Row: Recent Applications & Recent Partnerships */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Applications */}
        <div className="rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              🎓 Recent Cohort Applicants
            </h3>
            <Link href="/admin/applications" className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
              View All <FiArrowRight />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-gray-400 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="py-3 px-2">Applicant</th>
                  <th className="py-3 px-2">Course / Program</th>
                  <th className="py-3 px-2">Status</th>
                  <th className="py-3 px-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {stats?.recentApplications && stats.recentApplications.length > 0 ? (
                  stats.recentApplications.map((app) => (
                    <tr key={app.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition">
                      <td className="py-3 px-2">
                        <p className="font-bold text-gray-900 dark:text-white">{app.first_name} {app.last_name}</p>
                        <p className="text-xs text-gray-400">{app.email}</p>
                      </td>
                      <td className="py-3 px-2">
                        <p className="font-medium text-xs text-gray-800 dark:text-gray-200">{app.selected_course || app.selected_program}</p>
                        <p className="text-[10px] text-gray-400 uppercase tracking-wider">{app.learning_mode}</p>
                      </td>
                      <td className="py-3 px-2">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wider ${getStatusColor(app.status)}`}>
                          {app.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right">
                        <button
                          onClick={() => setSelectedApp(app)}
                          className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg transition"
                          title="View application"
                        >
                          <FiEye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-gray-400 text-xs">
                      No applications submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Partnerships */}
        <div className="rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-sm border border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              🤝 Institutional Proposals
            </h3>
            <Link href="/admin/partnerships" className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
              View All <FiArrowRight />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-gray-400 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="py-3 px-2">Organization</th>
                  <th className="py-3 px-2">Interest Area</th>
                  <th className="py-3 px-2">Status</th>
                  <th className="py-3 px-2 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {stats?.recentPartnerships && stats.recentPartnerships.length > 0 ? (
                  stats.recentPartnerships.map((partner) => (
                    <tr key={partner.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition">
                      <td className="py-3 px-2">
                        <p className="font-bold text-gray-900 dark:text-white">{partner.organization}</p>
                        <p className="text-xs text-gray-400">{partner.name} &bull; {partner.email}</p>
                      </td>
                      <td className="py-3 px-2">
                        <span className="text-xs text-gray-700 dark:text-gray-300 font-medium">{partner.interest_area}</span>
                      </td>
                      <td className="py-3 px-2">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wider bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                          {partner.status}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right text-xs text-gray-400">
                        {new Date(partner.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-gray-400 text-xs">
                      No partnership proposals yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Quick Application Preview Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-xl border border-gray-100 dark:border-gray-800 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4">
              <div>
                <span className="text-xs font-mono font-bold text-primary">{selectedApp.reference_id}</span>
                <h3 className="text-lg font-black text-gray-900 dark:text-white">{selectedApp.first_name} {selectedApp.last_name}</h3>
              </div>
              <button
                onClick={() => setSelectedApp(null)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-gray-400 font-bold uppercase">Email</p>
                <p className="font-semibold text-gray-900 dark:text-white">{selectedApp.email}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-bold uppercase">Phone</p>
                <p className="font-semibold text-gray-900 dark:text-white">{selectedApp.phone}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-bold uppercase">Program</p>
                <p className="font-semibold text-gray-900 dark:text-white">{selectedApp.selected_program}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-bold uppercase">Course / Track</p>
                <p className="font-semibold text-gray-900 dark:text-white">{selectedApp.selected_course}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-bold uppercase">Learning Mode</p>
                <p className="font-semibold text-gray-900 dark:text-white uppercase">{selectedApp.learning_mode}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-bold uppercase">Location</p>
                <p className="font-semibold text-gray-900 dark:text-white">{selectedApp.city ? `${selectedApp.city}, ` : ''}{selectedApp.country}</p>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-xs text-gray-400 font-bold uppercase">Motivation / Career Goal</p>
              <p className="mt-1 rounded-xl bg-gray-50 dark:bg-gray-800/50 p-3 text-sm text-gray-700 dark:text-gray-300">
                {selectedApp.motivation || 'No statement provided.'}
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-gray-100 dark:border-gray-800 pt-4">
              <button
                onClick={() => setSelectedApp(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Close
              </button>
              <Link
                href="/admin/applications"
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-primary text-white hover:bg-opacity-90"
              >
                Go to Full Applications Manager
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
