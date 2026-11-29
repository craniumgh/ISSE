'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { isseService, ContactInquiry } from '@/services/api/isse.service';
import { FiSearch, FiMail, FiMessageSquare, FiEye, FiCheckCircle, FiRefreshCw, FiEdit, FiClock, FiTrash2, FiAlertTriangle } from 'react-icons/fi';

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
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

  // Modal & status update state
  const [selectedInquiry, setSelectedInquiry] = useState<ContactInquiry | null>(null);
  const [newStatus, setNewStatus] = useState<string>('new');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [updating, setUpdating] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchInquiries = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await isseService.getContacts({
        status: statusFilter || undefined,
        search: search || undefined,
      });

      if (res.success && res.data) {
        setInquiries(res.data);
        setSelectedIds([]);
      } else {
        setError(res.message || 'Failed to load inquiries');
      }
    } catch (err: any) {
      setError(err.message || 'Error fetching inquiries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInquiries();
  }, [statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchInquiries();
  };

  // Selection handlers
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(inquiries.map((i) => i.id));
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
        const res = await isseService.deleteContact(deleteModal.id);
        if (res.success) {
          setInquiries((prev) => prev.filter((i) => i.id !== deleteModal.id));
          setSelectedIds((prev) => prev.filter((id) => id !== deleteModal.id));
          if (selectedInquiry?.id === deleteModal.id) setSelectedInquiry(null);
        } else {
          setError(res.message || 'Failed to delete contact inquiry');
        }
      } else if (deleteModal.type === 'bulk' && selectedIds.length > 0) {
        const res = await isseService.bulkDeleteContacts(selectedIds);
        if (res.success) {
          setInquiries((prev) => prev.filter((i) => !selectedIds.includes(i.id)));
          if (selectedInquiry && selectedIds.includes(selectedInquiry.id)) setSelectedInquiry(null);
          setSelectedIds([]);
        } else {
          setError(res.message || 'Failed to delete selected inquiries');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Error executing delete operation');
    } finally {
      setDeleting(false);
      setDeleteModal({ open: false, type: 'single' });
    }
  };

  const openInquiryModal = (inq: ContactInquiry) => {
    setSelectedInquiry(inq);
    setNewStatus(inq.status);
    setAdminNotes(inq.admin_notes || '');
    setUpdateMsg(null);
  };

  const handleUpdateStatus = async () => {
    if (!selectedInquiry) return;
    try {
      setUpdating(true);
      setUpdateMsg(null);
      const res = await isseService.updateContactStatus(selectedInquiry.id, {
        status: newStatus,
        admin_notes: adminNotes,
      });

      if (res.success && res.data) {
        setUpdateMsg({ type: 'success', text: 'Inquiry status updated successfully!' });
        setInquiries(prev => prev.map(i => i.id === selectedInquiry.id ? { ...i, status: newStatus as any, admin_notes: adminNotes } : i));
        setSelectedInquiry(prev => prev ? { ...prev, status: newStatus as any, admin_notes: adminNotes } : null);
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
      case 'new': return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20';
      case 'in_progress': return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      case 'resolved': return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'archived': return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const statusTabs = [
    { label: 'All Inquiries', value: '' },
    { label: 'New', value: 'new' },
    { label: 'In Progress', value: 'in_progress' },
    { label: 'Resolved', value: 'resolved' },
    { label: 'Archived', value: 'archived' },
  ];

  const isAllSelected = inquiries.length > 0 && selectedIds.length === inquiries.length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb pageName="General & Support Inquiries" />
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage inquiries submitted through the contact page from students, educators, and organizations.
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
            onClick={fetchInquiries}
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
            placeholder="Search by name, email, or message..."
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
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Inquiry Category</th>
                <th className="py-3.5 px-4">Message Snippet</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Received Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <div className="flex items-center justify-center gap-2">
                      <FiRefreshCw className="animate-spin text-primary w-5 h-5" />
                      <span>Loading inquiries...</span>
                    </div>
                  </td>
                </tr>
              ) : inquiries.length > 0 ? (
                inquiries.map((inq) => (
                  <tr key={inq.id} className={`hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition ${selectedIds.includes(inq.id) ? 'bg-primary/5 dark:bg-primary/10' : ''}`}>
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(inq.id)}
                        onChange={() => handleSelectRow(inq.id)}
                        className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gray-900 dark:text-white">{inq.first_name} {inq.last_name}</div>
                      <div className="text-xs text-gray-400">{inq.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 capitalize">
                        {inq.inquiry_type || 'General'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate text-xs text-gray-600 dark:text-gray-400">
                      {inq.message}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wider ${getStatusColor(inq.status)}`}>
                        {inq.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-400">
                      {new Date(inq.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openInquiryModal(inq)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-primary hover:text-white dark:hover:bg-primary text-gray-700 dark:text-gray-300 text-xs font-semibold transition cursor-pointer"
                        >
                          <FiEye className="w-3.5 h-3.5" />
                          View
                        </button>
                        <button
                          onClick={() => confirmDeleteSingle(inq.id)}
                          className="inline-flex items-center justify-center p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-500/20 dark:hover:bg-rose-600 dark:text-rose-400 dark:hover:text-white text-xs font-bold transition shadow-xs cursor-pointer"
                          title="Delete inquiry"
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
                    <p className="text-3xl mb-2">✉️</p>
                    <p className="font-bold text-sm text-gray-600 dark:text-gray-300">No contact inquiries found</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-2xl border border-gray-100 dark:border-gray-800 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4">
              <div>
                <span className="text-xs font-bold uppercase text-purple-600 dark:text-purple-400">Inquiry &bull; {selectedInquiry.inquiry_type || 'General'}</span>
                <h2 className="text-xl font-black text-gray-900 dark:text-white mt-0.5">{selectedInquiry.first_name} {selectedInquiry.last_name}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => confirmDeleteSingle(selectedInquiry.id)}
                  className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  title="Delete Inquiry"
                >
                  <FiTrash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
                <button
                  onClick={() => setSelectedInquiry(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {updateMsg && (
              <div className={`mt-4 p-3 rounded-xl text-sm font-semibold ${updateMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                {updateMsg.text}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-gray-400 font-bold uppercase">Sender Email</p>
                <p className="font-bold text-gray-900 dark:text-white">{selectedInquiry.email}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-bold uppercase">Inquiry Type</p>
                <p className="font-bold text-gray-900 dark:text-white capitalize">{selectedInquiry.inquiry_type || 'General'}</p>
              </div>
            </div>

            <div className="mt-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
              <h4 className="text-xs font-bold uppercase text-gray-400 mb-2">Message Body</h4>
              <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                {selectedInquiry.message}
              </p>
            </div>

            {/* Status Update */}
            <div className="mt-6 p-5 rounded-xl border border-purple-500/20 bg-purple-500/5 dark:bg-purple-500/10">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">
                ⚡ Inquiry Status & Resolution
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white font-semibold focus:outline-none focus:border-primary"
                  >
                    <option value="new">New Inquiry</option>
                    <option value="in_progress">In Progress / Responded</option>
                    <option value="resolved">Resolved</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Internal Resolution Notes</label>
                  <input
                    type="text"
                    placeholder="e.g. Replied via email on May 12..."
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleUpdateStatus}
                  disabled={updating}
                  className="px-5 py-2 rounded-xl bg-purple-600 text-white text-sm font-bold hover:bg-purple-700 transition disabled:opacity-50 flex items-center gap-2 shadow-md cursor-pointer"
                >
                  {updating ? <FiRefreshCw className="animate-spin w-4 h-4" /> : <FiCheckCircle className="w-4 h-4" />}
                  Update Status
                </button>
              </div>
            </div>

            <div className="mt-6 flex justify-between items-center text-xs text-gray-400">
              <span>Received: {new Date(selectedInquiry.created_at).toLocaleString()}</span>
              <button
                onClick={() => setSelectedInquiry(null)}
                className="px-4 py-2 rounded-xl font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                Close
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
                {deleteModal.type === 'single' ? 'Delete Contact Inquiry?' : `Delete ${deleteModal.count} Inquiries?`}
              </h3>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              {deleteModal.type === 'single'
                ? 'Are you sure you want to permanently delete this inquiry? This action cannot be undone.'
                : `Are you sure you want to permanently delete the ${deleteModal.count} selected inquiries? This action cannot be undone.`}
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
