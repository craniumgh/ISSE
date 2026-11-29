'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { adminManagementService, AdminProfile } from '@/services/api/admin.service';
import PermissionPanel from '../components/PermissionPanel';
import { useRouter, useParams } from 'next/navigation';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/contexts/AuthContext';
import { usePermission } from '@/hooks/usePermission';

export default function EditAdminPermissionsPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showError } = useToast();
  const { isLoading: isAuthLoading } = useAuth();
  const canManageAdmins = usePermission('manage_admins');

  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isAuthLoading) return;
    
    if (!canManageAdmins) {
      router.push('/admin/dashboard');
      return;
    }

    if (!id) return;

    const fetchAdmin = async () => {
      try {
        setLoading(true);
        const response = await adminManagementService.getAdmins();
        if (response.success && response.data) {
          const found = response.data.find((a: AdminProfile) => a.admin_id === Number(id));
          if (found) {
            setAdmin(found);
          } else {
            showError("Admin not found");
            router.push('/admin/roles');
          }
        }
      } catch (err: any) {
        showError(err.message || 'Failed to fetch admin details');
      } finally {
        setLoading(false);
      }
    };

    fetchAdmin();
  }, [id, canManageAdmins, isAuthLoading, router, showError]);

  if (loading || isAuthLoading) {
    return <div className="py-20 text-center text-lg">Loading...</div>;
  }

  if (!admin) {
    return null;
  }

  return (
    <>
      <Breadcrumb pageName={`Permissions`} />

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="border-b border-stroke px-7 py-4 dark:border-dark-3 flex justify-between items-center">
          <div>
            <h3 className="font-medium text-dark dark:text-white">
              Edit Permissions: <span className="text-primary">{admin.full_name}</span>
            </h3>
            <p className="text-sm text-dark-5 mt-1">Configure role and specific privileges</p>
          </div>
          <button 
            onClick={() => router.push('/admin/roles')}
            className="rounded-lg border border-stroke px-4 py-2 hover:bg-gray-2 dark:border-dark-3 dark:hover:bg-dark-3 transition"
          >
            Back to Roles
          </button>
        </div>

        <div className="p-4 sm:p-7.5">
          <PermissionPanel 
            admin={admin} 
            onSuccess={() => {
              router.push('/admin/roles');
            }}
          />
        </div>
      </div>
    </>
  );
}
