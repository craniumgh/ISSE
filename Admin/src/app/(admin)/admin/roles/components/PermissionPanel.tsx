'use client';

import React, { useEffect, useState } from 'react';
import { adminManagementService, AdminProfile } from '@/services/api/admin.service';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/contexts/AuthContext';
import { FiSearch, FiRefreshCw, FiShield, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';

interface PermissionPanelProps {
  admin: AdminProfile;
  onSuccess: () => void;
}

interface PermissionGroup {
  module: string;
  permissions: {
    key: string;
    label: string;
  }[];
}

export default function PermissionPanel({ admin, onSuccess }: PermissionPanelProps) {
  const { showSuccess, showError } = useToast();
  const { admin: currentAdmin } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [role, setRole] = useState(admin.role);
  const [config, setConfig] = useState<PermissionGroup[]>([]);
  const [effectivePermissions, setEffectivePermissions] = useState<Record<string, boolean>>({});
  const [defaults, setDefaults] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');

  const isSelf = currentAdmin?.admin_id === admin.admin_id;

  useEffect(() => {
    // When the admin prop changes (e.g. after a refresh in the parent),
    // we should sync our local state IF the values have changed on the server.
    // This handles the case where parent state updates but component doesn't remount.
    setRole(admin.role);
    
    // Also re-init effective permissions if they changed in the source
    if (defaults && Object.keys(defaults).length > 0) {
      setEffectivePermissions({ ...defaults, ...admin.permissions });
    }
  }, [admin.admin_id, admin.role, admin.permissions]);

  useEffect(() => {
    const initPanel = async () => {
      try {
        setLoading(true);
        const [configRes, defaultsRes] = await Promise.all([
          adminManagementService.getPermissionConfig(),
          adminManagementService.getRoleDefaults(role)
        ]);

        if (configRes.success && configRes.data) {
          setConfig(configRes.data);
        }
        
        if (defaultsRes.success && defaultsRes.data) {
          const roleDefaults = defaultsRes.data;
          setDefaults(roleDefaults);
          
          // Re-merge effective permissions with the actual newest defaults for the chosen role
          setEffectivePermissions((prev) => {
             const overrides = admin.permissions || {};
             return { ...roleDefaults, ...overrides };
          });
        }
      } catch (err: any) {
        showError(err.message || 'Failed to load permission settings');
      } finally {
        setLoading(false);
      }
    };

    initPanel();
  }, [role, admin.admin_id, showError]);

  const handleRoleChange = (newRole: "admin" | "manager" | "executive") => {
    if (isSelf && newRole !== 'admin') {
      showError("You cannot downgrade your own role here to avoid lockout.");
      return;
    }
    setRole(newRole);
  };

  const handleToggle = (key: string) => {
    if (isSelf && key === 'manage_admins') {
       showError("You cannot revoke your own 'Manage Admins' permission.");
       return;
    }
    setEffectivePermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const resetToDefaults = () => {
    setEffectivePermissions({ ...defaults });
    showSuccess(`Permissions reset to ${role.toUpperCase()} defaults`);
  };

  const toggleModule = (moduleKey: string, targetValue: boolean) => {
    const module = config.find(m => m.module === moduleKey);
    if (!module) return;

    setEffectivePermissions(prev => {
      const next = { ...prev };
      module.permissions.forEach(p => {
        if (!(isSelf && p.key === 'manage_admins' && !targetValue)) {
          next[p.key] = targetValue;
        }
      });
      return next;
    });
  };

  const isOverridden = (key: string) => {
    return effectivePermissions[key] !== defaults[key];
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      
      const overrides: Record<string, boolean> = {};
      Object.keys(effectivePermissions).forEach(key => {
        if (effectivePermissions[key] !== defaults[key]) {
          overrides[key] = effectivePermissions[key];
        }
      });

      const response = await adminManagementService.updateAdminRBAC({
        admin_id: admin.admin_id,
        role,
        permissions: Object.keys(overrides).length > 0 ? overrides : null,
      });

      if (response.success) {
        showSuccess('Admin account updated successfully');
        onSuccess();
      } else {
        showError(response.message);
      }
    } catch (err: any) {
      showError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-20 animate-pulse">
      <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
      <p className="text-dark-5 text-sm">Synchronizing permissions...</p>
    </div>
  );

  const filteredConfig = config.map(group => ({
    ...group,
    permissions: group.permissions.filter(p => 
      p.label.toLowerCase().includes(searchQuery.toLowerCase()) || 
      group.module.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(group => group.permissions.length > 0);

  const totalOverrides = Object.keys(effectivePermissions).filter(isOverridden).length;

  return (
    <div className="space-y-6">
      {/* Self Edit Warning */}
      {isSelf && (
        <div className="flex items-center gap-3 rounded-lg border border-yellow/30 bg-yellow/5 p-4 text-yellow-700">
          <FiShield className="h-5 w-5" />
          <p className="text-sm font-medium">
            You are managing your own account. Crucial security permissions are protected from accidental removal.
          </p>
        </div>
      )}

      {/* Control Bar: Role & Global Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-stroke bg-gray-2 p-5 dark:border-dark-3 dark:bg-dark-2">
          <div className="mb-4 flex items-center justify-between">
            <label className="text-sm font-bold text-dark dark:text-white uppercase tracking-tight">Access Level</label>
            <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-bold">BASE ROLE</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['admin', 'manager', 'executive'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleChange(r)}
                className={`rounded-lg border px-4 py-2.5 text-xs font-bold transition-all duration-200 ${
                  role === r 
                    ? 'border-primary bg-primary text-white shadow-lg' 
                    : 'border-stroke bg-white text-dark-5 hover:border-primary dark:border-dark-3 dark:bg-dark-3'
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-dark-5">
            Selecting a role resets the base permission matrix. Current active overrides ({totalOverrides}) are preserved until manually reset.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <div className="relative">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-dark-5" size={18} />
            <input
              type="text"
              placeholder="Search permissions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-stroke bg-white py-3.5 pl-11 pr-4 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={resetToDefaults}
              className="flex items-center justify-center gap-2 flex-1 rounded-xl border border-stroke bg-white py-2 text-xs font-semibold text-dark-5 hover:bg-gray-2 transition dark:border-dark-3 dark:bg-dark-2 dark:hover:bg-dark-3"
            >
              <FiRefreshCw size={14} /> Clear All Overrides
            </button>
          </div>
        </div>
      </div>

      {/* Permissions Grid */}
      <div className="max-h-[55vh] space-y-6 overflow-y-auto rounded-xl border border-stroke p-1 custom-scrollbar dark:border-dark-3">
        {filteredConfig.length === 0 ? (
          <div className="py-20 text-center">
            <FiAlertCircle className="mx-auto h-10 w-10 text-dark-6 mb-2" />
            <p className="text-dark-5 italic">No permissions matching your search.</p>
          </div>
        ) : (
          filteredConfig.map((group) => (
            <div key={group.module} className="rounded-xl border border-stroke bg-white p-5 dark:border-dark-3 dark:bg-transparent">
              <div className="mb-4 flex items-center justify-between border-b border-stroke pb-3 dark:border-dark-3">
                <h4 className="text-sm font-black text-dark dark:text-white uppercase tracking-widest flex items-center gap-2">
                  {group.module}
                  <span className="text-[10px] font-normal text-dark-6 lowercase tracking-tight">({group.permissions.length} items)</span>
                </h4>
                <div className="flex gap-1">
                  <button 
                    onClick={() => toggleModule(group.module, true)}
                    className="text-[10px] font-bold text-primary hover:underline px-2"
                  >
                    All
                  </button>
                  <button 
                    onClick={() => toggleModule(group.module, false)}
                    className="text-[10px] font-bold text-dark-6 hover:underline px-2 border-l border-stroke dark:border-dark-3"
                  >
                    None
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
                {group.permissions.map((p) => {
                  const active = !!effectivePermissions[p.key];
                  const modified = isOverridden(p.key);
                  const isLocked = isSelf && p.key === 'manage_admins' && active;
                  
                  return (
                    <div key={p.key} className="flex items-center justify-between group">
                      <div className="flex flex-col">
                        <span className={`text-sm transition-colors ${modified ? 'text-primary font-bold' : 'text-dark-5 group-hover:text-dark dark:group-hover:text-white'}`}>
                          {p.label}
                        </span>
                        {modified && (
                          <span className="text-[9px] font-black italic text-primary uppercase inline-flex items-center gap-1 mt-0.5">
                            <FiAlertCircle size={8} /> Override Active
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleToggle(p.key)}
                        disabled={role === 'admin' || isLocked}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-300 ${
                          active ? 'bg-primary shadow-[0_0_8px_rgba(232,76,111,0.3)]' : 'bg-dark-6'
                        } ${ (role === 'admin' || isLocked) ? 'opacity-40 cursor-not-allowed grayscale' : 'hover:scale-110 active:scale-95' }`}
                      >
                        <span className="sr-only">Toggle {p.label}</span>
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition shadow-sm ${
                            active ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        >
                           {modified && (
                              <div className="absolute inset-0 flex items-center justify-center">
                                 <div className="h-1 w-1 bg-primary rounded-full"></div>
                              </div>
                           )}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        ))}
      </div>

      <div className="sticky bottom-0 bg-white dark:bg-gray-dark pt-5 border-t border-stroke dark:border-dark-3 flex items-center justify-between gap-6">
        <div className="hidden sm:flex flex-col">
          <p className="text-xs text-dark-5">
             <span className="font-bold text-dark dark:text-white">{totalOverrides}</span> modified privileges will be applied.
          </p>
          <p className="text-[10px] text-dark-6">This affects the user's dashboard and API access immediately.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex-1 sm:max-w-[240px] rounded-xl bg-primary py-4 font-black text-white hover:bg-opacity-90 disabled:opacity-50 transition-all duration-300 shadow-xl shadow-primary/20 flex items-center justify-center gap-2 uppercase tracking-widest text-sm"
        >
          {saving ? (
            <>
               <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
               <span className="ml-2">Applying...</span>
            </>
          ) : (
            <>
               <FiCheckCircle size={16} /> <span className="ml-2">Update Account</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
