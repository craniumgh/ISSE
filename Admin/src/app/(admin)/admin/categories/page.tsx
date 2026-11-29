'use client';

import { useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import Link from "next/link";
import { Pagination } from '@/components/ui/Pagination';

export default function CategoriesPage() {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <Breadcrumb pageName="Categories" />
        <Link
          href="/admin/categories/create"
          className="rounded-lg bg-primary px-4 py-2.5 text-white font-medium hover:bg-opacity-90 transition"
        >
          + Create Category
        </Link>
      </div>

      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="p-4 sm:p-7.5">
          <div className="mb-4">
            <input
              type="search"
              placeholder="Search categories..."
              className="w-full rounded-lg border border-stroke bg-white px-4 py-3 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-stroke dark:border-dark-3">
                  <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                    Name
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-dark dark:text-white">
                    Fields
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-dark dark:text-white">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-stroke dark:border-dark-3">
                  <td colSpan={4} className="px-4 py-8 text-center text-body-sm text-dark-4 dark:text-dark-6">
                    No categories found. Create your first category to get started.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={currentPage}
            totalPages={0}
            onPageChange={setCurrentPage}
            totalItems={0}
            itemsPerPage={itemsPerPage}
          />
        </div>
      </div>
    </>
  );
}
