'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { isseService, NewsletterSubscriber } from '@/services/api/isse.service';
import { FiSearch, FiSend, FiRefreshCw, FiCheckCircle, FiTrash2, FiAlertTriangle } from 'react-icons/fi';

export default function NewsletterPage() {
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Selection for bulk delete
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; type: 'single' | 'bulk'; id?: number; count?: number }>({
    open: false,
    type: 'single',
  });
  const [deleting, setDeleting] = useState(false);

  const fetchSubscribers = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await isseService.getNewsletters({ search: search || undefined });
      if (res.success && res.data) {
        setSubscribers(res.data);
        setSelectedIds([]);
      } else {
        setError(res.message || 'Failed to load subscribers');
      }
    } catch (err: any) {
      setError(err.message || 'Error fetching newsletter subscribers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscribers();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchSubscribers();
  };

  // Selection handlers
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(subscribers.map((s) => s.id));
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
        const res = await isseService.deleteNewsletter(deleteModal.id);
        if (res.success) {
          setSubscribers((prev) => prev.filter((s) => s.id !== deleteModal.id));
          setSelectedIds((prev) => prev.filter((id) => id !== deleteModal.id));
        } else {
          setError(res.message || 'Failed to delete subscriber');
        }
      } else if (deleteModal.type === 'bulk' && selectedIds.length > 0) {
        const res = await isseService.bulkDeleteNewsletters(selectedIds);
        if (res.success) {
          setSubscribers((prev) => prev.filter((s) => !selectedIds.includes(s.id)));
          setSelectedIds([]);
        } else {
          setError(res.message || 'Failed to delete selected subscribers');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Error executing delete operation');
    } finally {
      setDeleting(false);
      setDeleteModal({ open: false, type: 'single' });
    }
  };

  const isAllSelected = subscribers.length > 0 && selectedIds.length === subscribers.length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb pageName="Newsletter Subscribers" />
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Audience subscribed to ISSE quarterly bulletins, scholarship updates, and thought leadership articles.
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
            onClick={fetchSubscribers}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 text-sm font-semibold transition cursor-pointer"
          >
            <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-primary' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white dark:bg-gray-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300">
          <FiSend className="text-amber-500" />
          <span>Total Active Subscribers: <span className="text-primary font-black text-base ml-1">{subscribers.length}</span></span>
        </div>

        <form onSubmit={handleSearch} className="relative w-full sm:w-80">
          <input
            type="text"
            placeholder="Search email..."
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
                <th className="py-3.5 px-4">#</th>
                <th className="py-3.5 px-4">Subscriber Email</th>
                <th className="py-3.5 px-4">Subscription Status</th>
                <th className="py-3.5 px-4">Signup Source</th>
                <th className="py-3.5 px-4">Subscribed Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <div className="flex items-center justify-center gap-2">
                      <FiRefreshCw className="animate-spin text-primary w-5 h-5" />
                      <span>Loading subscriber list...</span>
                    </div>
                  </td>
                </tr>
              ) : subscribers.length > 0 ? (
                subscribers.map((sub, idx) => (
                  <tr key={sub.id} className={`hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition ${selectedIds.includes(sub.id) ? 'bg-primary/5 dark:bg-primary/10' : ''}`}>
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(sub.id)}
                        onChange={() => handleSelectRow(sub.id)}
                        className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono text-gray-400">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-gray-900 dark:text-white">
                      {sub.email}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wider bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-500 dark:text-gray-400">
                      {sub.source}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-400">
                      {new Date(sub.created_at).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => confirmDeleteSingle(sub.id)}
                        className="inline-flex items-center justify-center p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-500/20 dark:hover:bg-rose-600 dark:text-rose-400 dark:hover:text-white text-xs font-bold transition shadow-xs cursor-pointer"
                        title="Delete subscriber"
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <p className="text-3xl mb-2">📬</p>
                    <p className="font-bold text-sm text-gray-600 dark:text-gray-300">No subscribers yet</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal for Single / Bulk Delete */}
      {deleteModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-dark p-6 shadow-2xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50">
                <FiAlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {deleteModal.type === 'single' ? 'Delete Subscriber?' : `Delete ${deleteModal.count} Subscribers?`}
              </h3>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              {deleteModal.type === 'single'
                ? 'Are you sure you want to permanently delete this newsletter subscriber? This action cannot be undone.'
                : `Are you sure you want to permanently delete the ${deleteModal.count} selected subscribers? This action cannot be undone.`}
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
