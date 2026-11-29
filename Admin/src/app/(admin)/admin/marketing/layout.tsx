"use client";

import React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { isPrimaryEliteAdmin } from "@/services/api/high-class-profile.service";
import Link from "next/link";
import { FiLock, FiArrowRight } from "react-icons/fi";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const { admin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
      </div>
    );
  }

  const isPrimary = isPrimaryEliteAdmin(admin?.email);

  if (!isPrimary) {
    return (
      <div className="flex h-[70vh] flex-col items-center justify-center p-4">
        <div className="rounded-2xl border border-stroke bg-white p-8 text-center shadow-1 dark:border-dark-3 dark:bg-gray-dark md:p-12">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-100 text-red dark:bg-red-900/20">
            <FiLock size={40} />
          </div>
          <h2 className="mb-3 text-2xl font-bold text-dark dark:text-white md:text-3xl">Access Denied</h2>
          <p className="mb-8 text-dark-5">
            This section is restricted to the primary administrator only.
          </p>
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold text-white transition hover:bg-opacity-90"
          >
            Go to Dashboard <FiArrowRight />
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
