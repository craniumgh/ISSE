'use client';

import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';
import { FiLock, FiArrowRight } from 'react-icons/fi';

interface PermissionGateProps {
  permission: string;
  children: React.ReactNode;
  showError?: boolean;
}

export function PermissionGate({ permission, children, showError = true }: PermissionGateProps) {
  const { hasPermission, isLoading } = useAuth();
  const canAccess = hasPermission(permission);

  if (isLoading) return null;

  if (canAccess) {
    return <>{children}</>;
  }

  if (showError) {
    return (
      <div className="flex h-[70vh] flex-col items-center justify-center p-4">
        <div className="rounded-2xl border border-stroke bg-white p-8 text-center shadow-1 dark:border-dark-3 dark:bg-gray-dark md:p-12">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-100 text-red dark:bg-red-900/20">
            <FiLock size={40} />
          </div>
          <h2 className="mb-3 text-2xl font-bold text-dark dark:text-white md:text-3xl">Access Denied</h2>
          <p className="mb-8 text-dark-5">
            Your account does not have permission to access {permission.replace('_', ' ')}. 
            Please contact your system administrator for privileges.
          </p>
          <Link
            href="/admin/profile"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold text-white transition hover:bg-opacity-90"
          >
            Go to My Profile <FiArrowRight />
          </Link>
        </div>
      </div>
    );
  }

  return null;
}
