'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { isseService, Application } from '@/services/api/isse.service';
import { FiSearch, FiFilter, FiEye, FiCheckCircle, FiClock, FiXCircle, FiRefreshCw, FiEdit, FiUser, FiMail, FiPhone, FiMapPin, FiBookOpen, FiTrash2, FiAlertTriangle } from 'react-icons/fi';

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Selection for bulk delete
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; type: 'single' | 'bulk'; id?: number; count?: number }>({
    open: false,
    type: 'single',
  });
  const [deleting, setDeleting] = useState(false);

  // Selected application for detail & status editing
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [newStatus, setNewStatus] = useState<string>('pending');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [updating, setUpdating] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await isseService.getApplications({
        status: statusFilter || undefined,
        search: search || undefined,
      });

      if (res.success && res.data) {
        setApplications(res.data);
        setSelectedIds([]);
      } else {
        setError(res.message || 'Failed to load applications');
      }
    } catch (err: any) {
      setError(err.message || 'Error fetching applications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, [statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchApplications();
  };

  // Selection handlers
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(applications.map((a) => a.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Delete handlers
  const confirmDeleteSingle = (id: number) => {
    setDeleteModal({ open: true, type: 'single', id });
  };

  const confirmBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setDeleteModal({ open: true, type: 'bulk', count: selectedIds.length });
  };

  const handleDeleteExecute = async () => {
    try {
      setDeleting(true);
      if (deleteModal.type === 'single' && deleteModal.id) {
        const res = await isseService.deleteApplication(deleteModal.id);
        if (res.success) {
          setApplications((prev) => prev.filter((a) => a.id !== deleteModal.id));
          setSelectedIds((prev) => prev.filter((id) => id !== deleteModal.id));
          if (selectedApp?.id === deleteModal.id) setSelectedApp(null);
        } else {
          setError(res.message || 'Failed to delete application');
        }
      } else if (deleteModal.type === 'bulk' && selectedIds.length > 0) {
        const res = await isseService.bulkDeleteApplications(selectedIds);
        if (res.success) {
          setApplications((prev) => prev.filter((a) => !selectedIds.includes(a.id)));
          if (selectedApp && selectedIds.includes(selectedApp.id)) setSelectedApp(null);
          setSelectedIds([]);
        } else {
          setError(res.message || 'Failed to delete selected applications');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Error executing delete operation');
    } finally {
      setDeleting(false);
      setDeleteModal({ open: false, type: 'single' });
    }
  };

  const openAppModal = (app: Application) => {
    setSelectedApp(app);
    setNewStatus(app.status);
    setAdminNotes(app.admin_notes || '');
    setUpdateMsg(null);
  };

  const handleUpdateStatus = async () => {
    if (!selectedApp) return;
    try {
      setUpdating(true);
      setUpdateMsg(null);
      const res = await isseService.updateApplicationStatus(selectedApp.id, {
        status: newStatus,
        admin_notes: adminNotes,
      });

      if (res.success && res.data) {
        setUpdateMsg({ type: 'success', text: 'Application status updated successfully!' });
        setApplications(prev => prev.map(a => a.id === selectedApp.id ? { ...a, status: newStatus as any, admin_notes: adminNotes } : a));
        setSelectedApp(prev => prev ? { ...prev, status: newStatus as any, admin_notes: adminNotes } : null);
      } else {
        setUpdateMsg({ type: 'error', text: res.message || 'Failed to update status' });
      }
    } catch (err: any) {
      setUpdateMsg({ type: 'error', text: err.message || 'Error updating status' });
    } finally {
      setUpdating(false);
    }
  };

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

  const statusTabs = [
    { label: 'All Applications', value: '' },
    { label: 'Pending', value: 'pending' },
    { label: 'Under Review', value: 'under_review' },
    { label: 'Approved', value: 'approved' },
    { label: 'Rejected', value: 'rejected' },
    { label: 'Enrolled', value: 'enrolled' },
    { label: 'Completed', value: 'completed' },
  ];

  const isAllSelected = applications.length > 0 && selectedIds.length === applications.length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb pageName="Cohort Admissions & Applications" />
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Review student admissions, evaluate candidate motivations, and manage application statuses.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {selectedIds.length > 0 && (
            <button
              onClick={confirmBulkDelete}
              className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-sm text-sm font-bold transition cursor-pointer"
            >
              <FiTrash2 className="w-4 h-4" />
              Delete Selected ({selectedIds.length})
            </button>
          )}
          <button
            onClick={fetchApplications}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 text-sm font-semibold transition cursor-pointer"
          >
            <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-primary' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center bg-white dark:bg-gray-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                statusFilter === tab.value
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="relative min-w-[280px]">
          <input
            type="text"
            placeholder="Search by name, email, ref ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-primary transition"
          />
          <FiSearch className="absolute left-3.5 top-3 text-gray-400" />
        </form>
      </div>

      {/* Error alert */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          ⚠️ {error}
        </div>
      )}

      {/* Applications Table */}
      <div className="rounded-2xl bg-white dark:bg-gray-dark shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase font-bold text-gray-400 bg-gray-50/50 dark:bg-gray-800/30 border-b border-gray-100 dark:border-gray-800">
              <tr>
                <th className="py-3.5 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleSelectAll}
                    className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-4">Ref ID</th>
                <th className="py-3.5 px-4">Applicant</th>
                <th className="py-3.5 px-4">Program / Track</th>
                <th className="py-3.5 px-4">Mode</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Applied Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    <div className="flex items-center justify-center gap-2">
                      <FiRefreshCw className="animate-spin text-primary w-5 h-5" />
                      <span>Loading applications...</span>
                    </div>
                  </td>
                </tr>
              ) : applications.length > 0 ? (
                applications.map((app) => (
                  <tr key={app.id} className={`hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition group ${selectedIds.includes(app.id) ? 'bg-primary/5 dark:bg-primary/10' : ''}`}>
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(app.id)}
                        onChange={() => handleSelectRow(app.id)}
                        className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-xs text-primary">
                      {app.reference_id}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gray-900 dark:text-white">{app.first_name} {app.last_name}</div>
                      <div className="text-xs text-gray-400">{app.email} &bull; {app.phone}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-xs text-gray-800 dark:text-gray-200">{app.selected_course || app.selected_program}</div>
                      <div className="text-[10px] text-gray-400 uppercase">{app.selected_program}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                        {app.learning_mode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-500 dark:text-gray-400">
                      {app.city ? `${app.city}, ` : ''}{app.country}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wider ${getStatusColor(app.status)}`}>
                        {app.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-400">
                      {new Date(app.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openAppModal(app)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary text-primary hover:text-white dark:bg-primary/20 dark:hover:bg-primary dark:text-amber-400 dark:hover:text-white text-xs font-bold transition shadow-xs cursor-pointer"
                          title="View full application details"
                        >
                          <FiEye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        <button
                          onClick={() => confirmDeleteSingle(app.id)}
                          className="inline-flex items-center justify-center p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-500/20 dark:hover:bg-rose-600 dark:text-rose-400 dark:hover:text-white text-xs font-bold transition shadow-xs cursor-pointer"
                          title="Delete application"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    <p className="text-3xl mb-2">📋</p>
                    <p className="font-bold text-sm text-gray-600 dark:text-gray-300">No applications found</p>
                    <p className="text-xs text-gray-400 mt-1">Try clearing filters or search queries.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Application Detail & Status Updater Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-2xl sm:rounded-3xl bg-white dark:bg-gray-dark p-6 sm:p-8 shadow-2xl border border-gray-100 dark:border-gray-800 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-gray-800 pb-5">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center text-lg font-black shrink-0 shadow-md">
                  {selectedApp.first_name?.[0]}{selectedApp.last_name?.[0]}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-primary bg-primary/10 dark:bg-primary/20 px-2.5 py-0.5 rounded-full">
                      {selectedApp.reference_id}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${getStatusColor(selectedApp.status)}`}>
                      {selectedApp.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mt-1">
                    {selectedApp.first_name} {selectedApp.last_name}
                  </h2>
                  <p className="text-xs text-gray-400">
                    Applied on {new Date(selectedApp.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Quick Communication Actions & Close */}
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <a
                  href={`mailto:${selectedApp.email}?subject=ISSE Global Application (${selectedApp.reference_id})`}
                  className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-primary hover:text-white text-gray-700 dark:text-gray-300 transition text-sm flex items-center gap-1.5 font-semibold"
                  title="Send Email"
                >
                  <FiMail className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">Email</span>
                </a>
                <a
                  href={`https://wa.me/${(selectedApp.phone || '').replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-400 transition text-sm flex items-center gap-1.5 font-semibold"
                  title="WhatsApp"
                >
                  <FiPhone className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">WhatsApp</span>
                </a>
                <button
                  onClick={() => confirmDeleteSingle(selectedApp.id)}
                  className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 transition text-sm flex items-center gap-1.5 font-semibold cursor-pointer"
                  title="Delete Application"
                >
                  <FiTrash2 className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">Delete</span>
                </button>
                <button
                  onClick={() => setSelectedApp(null)}
                  className="p-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
                  title="Close Modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Notification alert */}
            {updateMsg && (
              <div className={`mt-4 p-3.5 rounded-xl text-sm font-semibold flex items-center gap-2 ${updateMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                {updateMsg.type === 'success' ? <FiCheckCircle className="w-5 h-5 text-emerald-600" /> : '⚠️'}
                <span>{updateMsg.text}</span>
              </div>
            )}

            {/* Profile & Enrollment Grid */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Personal Information */}
              <div className="p-5 rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 flex items-center gap-2">
                  <FiUser className="text-primary text-sm" /> Candidate Profile
                </h4>
                <div className="text-sm space-y-2.5">
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Full Name:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedApp.first_name} {selectedApp.last_name}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Email:</span>
                    <span className="font-bold text-gray-900 dark:text-white font-mono text-xs">{selectedApp.email}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Phone:</span>
                    <span className="font-bold text-gray-900 dark:text-white font-mono text-xs">{selectedApp.phone}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Country:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedApp.country}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">City:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedApp.city || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400 text-xs">Gender:</span>
                    <span className="font-bold text-gray-900 dark:text-white capitalize">{selectedApp.gender || 'Not Specified'}</span>
                  </div>
                </div>
              </div>

              {/* Course & Cohort Info */}
              <div className="p-5 rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 flex items-center gap-2">
                  <FiBookOpen className="text-primary text-sm" /> Enrollment Track & Background
                </h4>
                <div className="text-sm space-y-2.5">
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Selected Program:</span>
                    <span className="font-bold text-gray-900 dark:text-white text-right">{selectedApp.selected_program}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Course / Track:</span>
                    <span className="font-bold text-primary dark:text-amber-400 text-right">{selectedApp.selected_course}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Learning Mode:</span>
                    <span className="font-bold text-gray-900 dark:text-white uppercase text-xs">{selectedApp.learning_mode}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Education:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedApp.highest_education || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Experience Level:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedApp.experience_level || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400 text-xs">Current Status:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedApp.current_status || 'N/A'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Motivation Statement */}
            <div className="mt-5 p-5 rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
              <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 mb-2.5 flex items-center gap-2">
                <span>💡</span> Statement of Motivation / Career Objective
              </h4>
              <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                {selectedApp.motivation || 'No motivation statement provided.'}
              </p>
            </div>

            {/* Status & Decision Form */}
            <div className="mt-6 p-5 rounded-2xl border border-primary/20 bg-primary/5 dark:bg-primary/10">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3.5 flex items-center gap-2">
                <span>⚡</span> Admissions Decision & Cohort Workflow
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 dark:text-gray-400 mb-1.5">
                    Admissions Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-bold focus:outline-none focus:border-primary"
                  >
                    <option value="pending">⏳ Pending Review</option>
                    <option value="under_review">🔍 Under Review / Interviewing</option>
                    <option value="approved">✅ Approved / Admitted</option>
                    <option value="rejected">❌ Rejected</option>
                    <option value="enrolled">📚 Enrolled</option>
                    <option value="completed">🎓 Completed Cohort</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 dark:text-gray-400 mb-1.5">
                    Admin Internal Notes
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Verified transcripts, scholarship granted..."
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleUpdateStatus}
                  disabled={updating}
                  className="px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-opacity-90 transition disabled:opacity-50 flex items-center gap-2 shadow-md cursor-pointer"
                >
                  {updating ? <FiRefreshCw className="animate-spin w-4 h-4" /> : <FiCheckCircle className="w-4 h-4" />}
                  Save Admissions Decision
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-6 flex justify-between items-center text-xs text-gray-400">
              <span>Reference ID: <strong className="text-primary">{selectedApp.reference_id}</strong></span>
              <button
                onClick={() => setSelectedApp(null)}
                className="px-5 py-2.5 rounded-xl font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Single / Bulk Delete */}
      {deleteModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-2xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50">
                <FiAlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {deleteModal.type === 'single' ? 'Delete Application?' : `Delete ${deleteModal.count} Applications?`}
              </h3>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              {deleteModal.type === 'single'
                ? 'Are you sure you want to permanently delete this application? This action cannot be undone.'
                : `Are you sure you want to permanently delete the ${deleteModal.count} selected applications? This action cannot be undone.`}
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteModal({ open: false, type: 'single' })}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteExecute}
                disabled={deleting}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white transition disabled:opacity-50 flex items-center gap-2 cursor-pointer"
              >
                {deleting ? <FiRefreshCw className="animate-spin w-4 h-4" /> : <FiTrash2 className="w-4 h-4" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
