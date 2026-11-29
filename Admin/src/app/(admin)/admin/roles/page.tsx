'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { adminManagementService, AdminProfile, AdminRegisterData } from '@/services/api/admin.service';
import { BaseModal } from '@/components/ui/BaseModal';
import { useToast } from '@/hooks/useToast';
import { usePermission } from '@/hooks/usePermission';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import PermissionPanel from './components/PermissionPanel';

type Tab = 'admins' | 'permissions';

function AdminRolesContent() {
  const { showSuccess, showError } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = (searchParams.get('tab') as Tab) || 'admins';
  const canManageAdmins = usePermission('manage_admins');
  const { isLoading: isAuthLoading, admin: currentAdmin } = useAuth();
  const isPrimaryAdmin = currentAdmin?.email === 'amitcarpenter198@gmail.com';

  const [activeTab, setActiveTab] = useState<Tab>(tabParam);
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Sync activeTab with tabParam if it changes
  useEffect(() => {
    if (tabParam && (tabParam === 'admins' || tabParam === 'permissions')) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);
  const [selectedAdminId, setSelectedAdminId] = useState<number | null>(null);

  const [adminModal, setAdminModal] = useState({ open: false });
  const [formData, setFormData] = useState<AdminRegisterData>({
    full_name: '',
    email: '',
    password: '',
    role: 'manager',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProfile | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchAdmins = useCallback(async () => {
    try {
      setLoading(true);
      const response = await adminManagementService.getAdmins();
      if (response.success && response.data) {
        setAdmins(response.data);
        // Auto-select first non-admin for permissions tab if none selected
        if (!selectedAdminId) {
          const firstNonAdmin = response.data.find(a => a.role !== 'admin');
          if (firstNonAdmin) {
            setSelectedAdminId(firstNonAdmin.admin_id);
          }
        }
      }
    } catch (err: any) {
      showError(err.message || 'Failed to fetch admins');
    } finally {
      setLoading(false);
    }
  }, [showError, selectedAdminId]);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!canManageAdmins) {
      router.push('/admin/dashboard');
      return;
    }
    fetchAdmins();
  }, [fetchAdmins, canManageAdmins, isAuthLoading, router]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await adminManagementService.createAdmin(formData);
      if (response.success) {
        showSuccess('Admin created successfully');
        setAdminModal({ open: false });
        setFormData({ full_name: '', email: '', password: '', role: 'manager' });
        fetchAdmins();
      } else {
        showError(response.message);
      }
    } catch (err: any) {
      showError(err.message);
    }
  };

  const handleDeleteAdmin = async () => {
    if (!deleteTarget) return;
    try {
      setDeleteLoading(true);
      const res = await adminManagementService.deleteAdmin(deleteTarget.admin_id);
      if (res.success) {
        showSuccess('Admin deleted successfully');
        setDeleteTarget(null);
        fetchAdmins();
      } else {
        showError(res.message);
      }
    } catch (err: any) {
      showError(err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleRoleChangeInline = async (
    adminId: number,
    newRole: 'admin' | 'manager' | 'executive',
    permissions: Record<string, boolean> | null
  ) => {
    try {
      const response = await adminManagementService.updateAdminRBAC({
        admin_id: adminId,
        role: newRole,
        permissions: permissions || null,
      });
      if (response.success) {
        showSuccess('Role updated successfully');
        fetchAdmins();
      } else {
        showError(response.message);
      }
    } catch (err: any) {
      showError(err.message || 'Failed to update role');
    }
  };

  const handleToggleStatus = async (adminId: number, currentIsActive: number) => {
    try {
      const newStatus = currentIsActive === 1 ? false : true;
      const response = await adminManagementService.updateStatus(adminId, newStatus);
      if (response.success) {
        showSuccess('Admin status updated successfully');
        fetchAdmins();
      } else {
        showError(response.message);
      }
    } catch (err: any) {
      showError(err.message || 'Failed to update status');
    }
  };

  if (!canManageAdmins) return null;

  const manageableAdmins = admins.filter(a => a.role !== 'admin');
  const selectedAdmin = manageableAdmins.find(a => a.admin_id === selectedAdminId) ?? null;

  return (
    <>
      <Breadcrumb pageName="👤 Admin Management" />

      {/* ── Tab Bar ── */}
      <div className="mb-6 flex gap-1 rounded-xl bg-gray-2 p-1 dark:bg-dark-2 w-fit">
        {([
          { key: 'admins', label: '🧑‍💼 Roles' },
          { key: 'permissions', label: '🔐 Permission' },
        ] as { key: Tab; label: string }[]).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-lg px-5 py-2 text-sm font-semibold transition-all duration-200 ${
              activeTab === tab.key
                ? 'bg-primary text-white shadow-md'
                : 'text-dark-5 hover:text-dark dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════
          TAB 1 — ADMINS
      ══════════════════════════════════════════════ */}
      {activeTab === 'admins' && (
        <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-stroke px-7 py-4 dark:border-dark-3">
            <h3 className="font-medium text-dark dark:text-white">System Administrators</h3>
            <button
              onClick={() => setAdminModal({ open: true })}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-opacity-90 transition"
            >
              <span>+</span> Add New Admin
            </button>
          </div>

          {/* Table */}
          <div className="p-4 sm:p-7.5">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-stroke dark:border-dark-3">
                    <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Admin</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Email</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Role</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">Last Login</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-dark dark:text-white">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="py-10 text-center text-dark-5">Loading admins...</td></tr>
                  ) : admins.length === 0 ? (
                    <tr><td colSpan={6} className="py-10 text-center text-dark-5">No admins found</td></tr>
                  ) : (
                    admins.map((admin) => (
                      <tr
                        key={admin.admin_id}
                        className="border-b border-stroke dark:border-dark-3 hover:bg-gray-2 dark:hover:bg-dark-2 transition"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-dark dark:text-white">{admin.full_name}</div>
                          <div className="text-xs text-dark-5">ID: {admin.admin_id}</div>
                        </td>
                        <td className="px-4 py-3 text-sm text-dark-5">{admin.email}</td>
                        <td className="px-4 py-3">
                          {isPrimaryAdmin && admin.email !== 'amitcarpenter198@gmail.com' ? (
                            <select
                              value={admin.role}
                              onChange={(e) => handleRoleChangeInline(admin.admin_id, e.target.value as any, admin.permissions)}
                              className={`rounded-lg border border-stroke bg-transparent px-2.5 py-1 text-xs font-semibold focus:border-primary dark:border-dark-3 dark:bg-dark-2 outline-none cursor-pointer ${
                                admin.role === 'admin'
                                  ? 'text-green border-green/30 bg-green-light-7'
                                  : admin.role === 'manager'
                                  ? 'text-blue border-blue/30 bg-blue-light-4'
                                  : 'text-dark-5 border-stroke bg-gray-2'
                              }`}
                            >
                              <option value="admin" className="text-dark bg-white dark:bg-dark-2">ADMIN</option>
                              <option value="manager" className="text-dark bg-white dark:bg-dark-2">MANAGER</option>
                              <option value="executive" className="text-dark bg-white dark:bg-dark-2">EXECUTIVE</option>
                            </select>
                          ) : (
                            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                              admin.role === 'admin'
                                ? 'bg-green-light-7 text-green'
                                : admin.role === 'manager'
                                ? 'bg-blue-light-4 text-blue'
                                : 'bg-gray-2 text-dark-5'
                            }`}>
                              {admin.role ? admin.role.toUpperCase() : 'NONE'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {isPrimaryAdmin && admin.email !== 'amitcarpenter198@gmail.com' ? (
                            <div className="flex items-center">
                              <button
                                onClick={() => handleToggleStatus(admin.admin_id, admin.is_active)}
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-300 ${
                                  admin.is_active === 1 
                                    ? 'bg-green shadow-[0_0_8px_rgba(16,185,129,0.3)]' 
                                    : 'bg-dark-6'
                                }`}
                              >
                                <span className="sr-only">Toggle Status</span>
                                <span
                                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-300 shadow-sm ${
                                    admin.is_active === 1 ? 'translate-x-6' : 'translate-x-1'
                                  }`}
                                />
                              </button>
                            </div>
                          ) : (
                            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                              admin.is_active === 1
                                ? 'bg-green-light-7 text-green'
                                : 'bg-red-light-5 text-red'
                            }`}>
                              {admin.is_active === 1 ? 'Active' : 'Inactive'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-dark-5">
                          {admin.last_login ? new Date(admin.last_login).toLocaleString() : 'Never'}
                        </td>
                         <td className="px-4 py-3">
                           <div className="flex items-center justify-end gap-3">
                             {admin.admin_id === currentAdmin?.admin_id && (
                               <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded font-bold uppercase">You</span>
                             )}
                             <button
                               onClick={() => setDeleteTarget(admin)}
                               disabled={admin.admin_id === currentAdmin?.admin_id || admin.email === 'amitcarpenter198@gmail.com'}
                               className={`text-red hover:underline text-xs ${
                                 (admin.admin_id === currentAdmin?.admin_id || admin.email === 'amitcarpenter198@gmail.com') 
                                   ? 'opacity-30 cursor-not-allowed' 
                                   : ''
                               }`}
                             >
                               Delete
                             </button>
                           </div>
                         </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          TAB 2 — PERMISSIONS
      ══════════════════════════════════════════════ */}
      {activeTab === 'permissions' && (
        <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
          {/* Header with admin selector */}
          <div className="flex flex-col gap-4 border-b border-stroke px-7 py-4 dark:border-dark-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-medium text-dark dark:text-white">🔐 Role-Based Permissions</h3>
              <p className="mt-0.5 text-xs text-dark-5">
                Configure role and granular privileges for each administrator.
              </p>
            </div>

            {/* Admin Selector Dropdown */}
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-dark dark:text-white whitespace-nowrap">
                Select Admin:
              </label>
              <select
                value={selectedAdminId ?? ''}
                onChange={(e) => setSelectedAdminId(Number(e.target.value))}
                className="rounded-lg border border-stroke bg-transparent px-4 py-2 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              >
                {loading ? (
                  <option>Loading...</option>
                ) : manageableAdmins.length === 0 ? (
                  <option>No manageable admins found</option>
                ) : (
                  manageableAdmins.map((admin) => (
                    <option key={admin.admin_id} value={admin.admin_id}>
                      {admin.full_name} ({admin.role?.toUpperCase() ?? 'N/A'})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Permission Panel */}
          <div className="p-4 sm:p-7.5">
            {loading ? (
              <div className="py-16 text-center text-dark-5">Loading...</div>
            ) : !selectedAdmin ? (
              <div className="py-16 text-center text-dark-5">
                Please select an admin to manage permissions.
              </div>
            ) : (
              <PermissionPanel
                key={selectedAdmin.admin_id}  /* remount when admin changes */
                admin={selectedAdmin}
                onSuccess={() => fetchAdmins()}
              />
            )}
          </div>
        </div>
      )}

      {/* ══ Delete Confirmation Modal ══ */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-stroke bg-white p-6 shadow-2xl dark:border-dark-3 dark:bg-gray-dark">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red/10">
                <span className="text-xl">⚠️</span>
              </div>
              <h3 className="text-lg font-semibold text-dark dark:text-white">Delete Admin</h3>
            </div>
            <p className="mb-6 text-sm text-dark-5">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-dark dark:text-white">{deleteTarget.full_name}</span>?
              This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 rounded-lg border border-stroke py-2.5 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAdmin}
                disabled={deleteLoading}
                className="flex-1 rounded-lg bg-red py-2.5 text-sm font-medium text-white hover:bg-opacity-90 disabled:opacity-50 transition"
              >
                {deleteLoading ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Create Admin Modal ══ */}
      <BaseModal
        isOpen={adminModal.open}
        onClose={() => setAdminModal({ open: false })}
        title="Add New Administrator"
      >
        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <div>
            <label className="mb-2.5 block text-sm font-medium text-dark dark:text-white">Full Name</label>
            <input
              type="text"
              required
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              className="w-full rounded-lg border border-stroke bg-transparent px-4 py-3 outline-none focus:border-primary dark:border-dark-3"
            />
          </div>
          <div>
            <label className="mb-2.5 block text-sm font-medium text-dark dark:text-white">Email Address</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full rounded-lg border border-stroke bg-transparent px-4 py-3 outline-none focus:border-primary dark:border-dark-3"
            />
          </div>
          <div>
            <label className="mb-2.5 block text-sm font-medium text-dark dark:text-white">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full rounded-lg border border-stroke bg-transparent px-4 py-3 pr-12 outline-none focus:border-primary dark:border-dark-3"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-5 hover:text-primary transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>
           <div>
            <label className="mb-2.5 block text-sm font-medium text-dark dark:text-white">Initial Role</label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
              className="w-full rounded-lg border border-stroke bg-transparent px-4 py-3 outline-none focus:border-primary dark:border-dark-3"
            >
              {currentAdmin?.role === 'admin' && (
                <option value="admin">Admin (Full Access)</option>
              )}
              <option value="manager">Manager (Operational)</option>
              <option value="executive">Executive (Read-Only)</option>
            </select>
          </div>
          <div className="flex gap-4 pt-4">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-primary py-3 font-medium text-white hover:bg-opacity-90"
            >
              Create Account
            </button>
          </div>
        </form>
      </BaseModal>
    </>
  );
}

export default function AdminRolesPage() {
  return (
    <Suspense fallback={null}>
      <AdminRolesContent />
    </Suspense>
  );
}
