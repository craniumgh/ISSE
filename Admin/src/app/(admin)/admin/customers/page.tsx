'use client';

import { useEffect, useState, useCallback } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { teaService, TeaCustomer } from '@/services/api/tea.service';
import { Toast } from '@/components/ui/Toast';
import { BaseModal } from '@/components/ui/BaseModal';
import { usePermission } from '@/hooks/usePermission';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Pagination } from '@/components/ui/Pagination';

export default function CustomersPage() {
  const router = useRouter();
  const { isLoading: isAuthLoading } = useAuth();
  const canViewCustomers = usePermission('view_customers');
  const canManageCustomers = usePermission('manage_customers');

  const [customers, setCustomers] = useState<TeaCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const CUSTOMERS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);
  const [customerToDelete, setCustomerToDelete] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'success',
  });

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      const response = await teaService.getCustomers();
      if (response.success && response.data) {
        setCustomers(response.data);
      } else {
        setCustomers([]);
      }
    } catch (error: any) {
      setCustomers([]);
      setToast({
        open: true,
        message: error.message || 'Failed to fetch customers',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!canViewCustomers) {
      router.push('/admin/dashboard');
      return;
    }
    fetchCustomers();
  }, [fetchCustomers, canViewCustomers, isAuthLoading, router]);

  const handleConfirmDeleteCustomer = async (id: number) => {
    try {
      setIsDeleting(true);
      const response = await teaService.deleteCustomer(id);
      if (response.success) {
        setToast({
          open: true,
          message: 'Customer deleted successfully',
          type: 'success',
        });
        setCustomers(prev => prev.filter(c => c.id !== id));
        setCustomerToDelete(null);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to delete customer',
          type: 'error',
        });
      }
    } catch (error: any) {
      setToast({
        open: true,
        message: error.message || 'An error occurred while deleting customer',
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredCustomers = customers.filter(c => 

    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.phone && c.phone.includes(searchQuery))
  );

  const totalPages = Math.ceil(filteredCustomers.length / CUSTOMERS_PER_PAGE);
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * CUSTOMERS_PER_PAGE,
    currentPage * CUSTOMERS_PER_PAGE
  );

  return (
    <>
      <Breadcrumb pageName="👥 Registered Customer Accounts" />

      {/* Search and Filters */}
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-body-sm outline-none focus-visible:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
          />
        </div>
      </div>

      {/* List */}
      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
          <h3 className="text-heading-6 font-bold text-dark dark:text-white">
            Customers ({filteredCustomers.length})
          </h3>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-12 text-center text-dark-4 dark:text-dark-6">
            No customers registered yet
          </div>
        ) : (
          <div className="max-w-full overflow-x-auto">
            <table className="w-full table-auto">
              <thead>
                <tr className="bg-gray-2 text-left dark:bg-dark-2">
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">ID</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Name</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Email Address</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Phone Number</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Registered At</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedCustomers.map((cust) => (
                  <tr key={cust.id} className="border-b border-stroke dark:border-dark-3">
                    <td className="px-6 py-4 text-dark dark:text-white font-medium">#{cust.id}</td>
                    <td className="px-6 py-4 text-dark dark:text-white font-semibold">{cust.name}</td>
                    <td className="px-6 py-4 text-dark dark:text-white">{cust.email}</td>
                    <td className="px-6 py-4 text-dark dark:text-white">{cust.phone || 'N/A'}</td>
                    <td className="px-6 py-4 text-dark-5 dark:text-dark-6">
                      {new Date(cust.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      {canManageCustomers ? (
                        <button
                          onClick={() => setCustomerToDelete(cust.id)}
                          className="rounded bg-red bg-opacity-10 text-red hover:bg-opacity-20 px-3 py-1.5 text-xs font-medium transition"
                        >
                          Delete
                        </button>
                      ) : (
                        <span className="text-xs text-dark-5 italic">No Actions</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}

        {!loading && filteredCustomers.length > 0 && (
          <div className="px-6 pb-6">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredCustomers.length}
              itemsPerPage={CUSTOMERS_PER_PAGE}
            />
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {customerToDelete && (
        <BaseModal isOpen={!!customerToDelete} onClose={() => setCustomerToDelete(null)} containerClassName="p-6 max-w-md">
          <h3 className="mb-3 text-lg font-bold text-dark dark:text-white">
            Confirm Delete Customer
          </h3>
          <p className="mb-6 text-sm text-dark-5 dark:text-dark-6">
            Are you sure you want to delete this customer account? This action cannot be undone and will automatically delete all their saved addresses.
          </p>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setCustomerToDelete(null)}
              disabled={isDeleting}
              className="rounded-lg border border-stroke px-4 py-2 text-sm font-semibold hover:bg-gray-2 dark:border-dark-3 dark:hover:bg-dark-3"
            >
              Cancel
            </button>
            <button
              onClick={() => handleConfirmDeleteCustomer(customerToDelete)}
              disabled={isDeleting}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </BaseModal>
      )}

      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, open: false })}
      />
    </>
  );
}

