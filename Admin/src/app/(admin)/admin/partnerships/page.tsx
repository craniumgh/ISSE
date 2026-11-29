'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { isseService, Partnership } from '@/services/api/isse.service';
import { FiSearch, FiBriefcase, FiMail, FiPhone, FiEye, FiCheckCircle, FiRefreshCw, FiEdit, FiClock, FiTrash2, FiAlertTriangle } from 'react-icons/fi';

export default function PartnershipsPage() {
  const [partnerships, setPartnerships] = useState<Partnership[]>([]);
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

  // Selected for details & status update
  const [selectedPartner, setSelectedPartner] = useState<Partnership | null>(null);
  const [newStatus, setNewStatus] = useState<string>('new');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [updating, setUpdating] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchPartnerships = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await isseService.getPartnerships({
        status: statusFilter || undefined,
        search: search || undefined,
      });

      if (res.success && res.data) {
        setPartnerships(res.data);
        setSelectedIds([]);
      } else {
        setError(res.message || 'Failed to load partnerships');
      }
    } catch (err: any) {
      setError(err.message || 'Error fetching partnerships');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPartnerships();
  }, [statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPartnerships();
  };

  // Selection handlers
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(partnerships.map((p) => p.id));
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
        const res = await isseService.deletePartnership(deleteModal.id);
        if (res.success) {
          setPartnerships((prev) => prev.filter((p) => p.id !== deleteModal.id));
          setSelectedIds((prev) => prev.filter((id) => id !== deleteModal.id));
          if (selectedPartner?.id === deleteModal.id) setSelectedPartner(null);
        } else {
          setError(res.message || 'Failed to delete partnership');
        }
      } else if (deleteModal.type === 'bulk' && selectedIds.length > 0) {
        const res = await isseService.bulkDeletePartnerships(selectedIds);
        if (res.success) {
          setPartnerships((prev) => prev.filter((p) => !selectedIds.includes(p.id)));
          if (selectedPartner && selectedIds.includes(selectedPartner.id)) setSelectedPartner(null);
          setSelectedIds([]);
        } else {
          setError(res.message || 'Failed to delete selected partnerships');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Error executing delete operation');
    } finally {
      setDeleting(false);
      setDeleteModal({ open: false, type: 'single' });
    }
  };

  const openPartnerModal = (partner: Partnership) => {
    setSelectedPartner(partner);
    setNewStatus(partner.status);
    setAdminNotes(partner.admin_notes || '');
    setUpdateMsg(null);
  };

  const handleUpdateStatus = async () => {
    if (!selectedPartner) return;
    try {
      setUpdating(true);
      setUpdateMsg(null);
      const res = await isseService.updatePartnershipStatus(selectedPartner.id, {
        status: newStatus,
        admin_notes: adminNotes,
      });

      if (res.success && res.data) {
        setUpdateMsg({ type: 'success', text: 'Partnership status updated successfully!' });
        setPartnerships(prev => prev.map(p => p.id === selectedPartner.id ? { ...p, status: newStatus as any, admin_notes: adminNotes } : p));
        setSelectedPartner(prev => prev ? { ...prev, status: newStatus as any, admin_notes: adminNotes } : null);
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
      case 'new': return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
      case 'contacted': return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      case 'in_discussion': return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20';
      case 'partnered': return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'closed': return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const statusTabs = [
    { label: 'All Partnerships', value: '' },
    { label: 'New', value: 'new' },
    { label: 'Contacted', value: 'contacted' },
    { label: 'In Discussion', value: 'in_discussion' },
    { label: 'Partnered', value: 'partnered' },
    { label: 'Closed', value: 'closed' },
  ];

  const isAllSelected = partnerships.length > 0 && selectedIds.length === partnerships.length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb pageName="Institutional & Enterprise Partnerships" />
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Track collaborations with universities, corporate training partners, governments, and NGOs.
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
            onClick={fetchPartnerships}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 text-sm font-semibold transition cursor-pointer"
          >
            <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-primary' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center bg-white dark:bg-gray-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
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

        <form onSubmit={handleSearch} className="relative min-w-[280px]">
          <input
            type="text"
            placeholder="Search organization, name, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-primary transition"
          />
          <FiSearch className="absolute left-3.5 top-3 text-gray-400" />
        </form>
      </div>

      {/* Table */}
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
                <th className="py-3.5 px-4">Organization</th>
                <th className="py-3.5 px-4">Representative</th>
                <th className="py-3.5 px-4">Interest Area</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Submitted Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <div className="flex items-center justify-center gap-2">
                      <FiRefreshCw className="animate-spin text-primary w-5 h-5" />
                      <span>Loading partnerships...</span>
                    </div>
                  </td>
                </tr>
              ) : partnerships.length > 0 ? (
                partnerships.map((partner) => (
                  <tr key={partner.id} className={`hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition ${selectedIds.includes(partner.id) ? 'bg-primary/5 dark:bg-primary/10' : ''}`}>
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(partner.id)}
                        onChange={() => handleSelectRow(partner.id)}
                        className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <FiBriefcase className="text-emerald-500" />
                        {partner.organization}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-gray-900 dark:text-white text-xs">{partner.name}</div>
                      <div className="text-xs text-gray-400">{partner.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                        {partner.interest_area}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wider ${getStatusColor(partner.status)}`}>
                        {partner.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-400">
                      {new Date(partner.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openPartnerModal(partner)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:bg-emerald-950/40 dark:hover:bg-emerald-600 dark:text-emerald-400 dark:hover:text-white text-xs font-bold transition shadow-xs cursor-pointer"
                          title="View full partnership proposal"
                        >
                          <FiEye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        <button
                          onClick={() => confirmDeleteSingle(partner.id)}
                          className="inline-flex items-center justify-center p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-500/20 dark:hover:bg-rose-600 dark:text-rose-400 dark:hover:text-white text-xs font-bold transition shadow-xs cursor-pointer"
                          title="Delete partnership proposal"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <p className="text-3xl mb-2">🤝</p>
                    <p className="font-bold text-sm text-gray-600 dark:text-gray-300">No partnership proposals found</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Institutional Partnership Proposal Dossier */}
      {selectedPartner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-2xl sm:rounded-3xl bg-white dark:bg-gray-dark p-6 sm:p-8 shadow-2xl border border-gray-100 dark:border-gray-800 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-gray-800 pb-5">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-xl shrink-0 shadow-md">
                  <FiBriefcase />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                      Institutional Partnership
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${getStatusColor(selectedPartner.status)}`}>
                      {selectedPartner.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mt-1">
                    {selectedPartner.organization}
                  </h2>
                  <p className="text-xs text-gray-400">
                    Proposal received on {new Date(selectedPartner.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Direct Actions & Close */}
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <a
                  href={`mailto:${selectedPartner.email}?subject=ISSE Global Collaboration - ${encodeURIComponent(selectedPartner.organization)}`}
                  className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-emerald-600 hover:text-white text-gray-700 dark:text-gray-300 transition text-sm flex items-center gap-1.5 font-semibold"
                  title="Email Representative"
                >
                  <FiMail className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">Email</span>
                </a>
                <button
                  onClick={() => confirmDeleteSingle(selectedPartner.id)}
                  className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 transition text-sm flex items-center gap-1.5 font-semibold cursor-pointer"
                  title="Delete Proposal"
                >
                  <FiTrash2 className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">Delete</span>
                </button>
                <button
                  onClick={() => setSelectedPartner(null)}
                  className="p-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
                  title="Close Modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Alert */}
            {updateMsg && (
              <div className={`mt-4 p-3.5 rounded-xl text-sm font-semibold flex items-center gap-2 ${updateMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                {updateMsg.type === 'success' ? <FiCheckCircle className="w-5 h-5 text-emerald-600" /> : '⚠️'}
                <span>{updateMsg.text}</span>
              </div>
            )}

            {/* Organization & Representative Breakdown */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-5 rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                  <FiBriefcase className="text-emerald-600 text-sm" /> Institutional Details
                </h4>
                <div className="text-sm space-y-2.5">
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Organization:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedPartner.organization}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Representative:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedPartner.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400 text-xs">Contact Email:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-xs">{selectedPartner.email}</span>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                  <span>🎯</span> Proposed Collaboration Scope
                </h4>
                <div className="text-sm space-y-2.5">
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Interest Track:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedPartner.interest_area}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200/50 dark:border-gray-700/50 pb-2">
                    <span className="text-gray-400 text-xs">Current Stage:</span>
                    <span className="font-bold uppercase text-xs text-primary">{selectedPartner.status.replace('_', ' ')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400 text-xs">Proposal Age:</span>
                    <span className="font-bold text-gray-700 dark:text-gray-300 text-xs">{new Date(selectedPartner.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Proposal Message / Body */}
            <div className="mt-5 p-5 rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
              <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 mb-2.5 flex items-center gap-2">
                <span>📝</span> Detailed Proposal & Objectives
              </h4>
              <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                {selectedPartner.message || 'No specific proposal details provided.'}
              </p>
            </div>

            {/* Status & Pipeline Form */}
            <div className="mt-6 p-5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 dark:bg-emerald-500/10">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3.5 flex items-center gap-2">
                <span>⚡</span> Partnership Pipeline & Engagement Status
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 dark:text-gray-400 mb-1.5">Pipeline Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-bold focus:outline-none focus:border-primary"
                  >
                    <option value="new">🆕 New Proposal</option>
                    <option value="contacted">📞 Contacted & Initial Outreach</option>
                    <option value="in_discussion">💬 In Discussion / Active Meeting</option>
                    <option value="partnered">🤝 Partnered / Active MOU Signed</option>
                    <option value="closed">📁 Closed / Archived</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 dark:text-gray-400 mb-1.5">Internal Engagement Notes</label>
                  <input
                    type="text"
                    placeholder="e.g. Sent curriculum overview, meeting scheduled for Friday..."
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleUpdateStatus}
                  disabled={updating}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition disabled:opacity-50 flex items-center gap-2 shadow-md cursor-pointer"
                >
                  {updating ? <FiRefreshCw className="animate-spin w-4 h-4" /> : <FiCheckCircle className="w-4 h-4" />}
                  Save Pipeline Status
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-6 flex justify-between items-center text-xs text-gray-400">
              <span>Submitted: {new Date(selectedPartner.created_at).toLocaleString()}</span>
              <button
                onClick={() => setSelectedPartner(null)}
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
                {deleteModal.type === 'single' ? 'Delete Partnership Proposal?' : `Delete ${deleteModal.count} Partnerships?`}
              </h3>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              {deleteModal.type === 'single'
                ? 'Are you sure you want to permanently delete this partnership proposal? This action cannot be undone.'
                : `Are you sure you want to permanently delete the ${deleteModal.count} selected partnership proposals? This action cannot be undone.`}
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
