'use client';

import { useEffect, useState, useCallback } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { teaService, TeaOrder } from '@/services/api/tea.service';
import { Toast } from '@/components/ui/Toast';
import { BaseModal } from '@/components/ui/BaseModal';
import { usePermission } from '@/hooks/usePermission';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Pagination } from '@/components/ui/Pagination';

export default function OrdersPage() {
  const router = useRouter();
  const { isLoading: isAuthLoading } = useAuth();
  const canViewOrders = usePermission('view_orders');
  const canManageOrders = usePermission('manage_orders');

  const formatOrderPrice = (amount: number, currency?: string) => {
    const symbol = currency === 'USD' ? '$' : '₹';
    const formatted = amount.toLocaleString(
      currency === 'USD' ? 'en-US' : 'en-IN',
      { minimumFractionDigits: currency === 'USD' ? 2 : 0 }
    );
    return `${symbol}${formatted}`;
  };

  const [orders, setOrders] = useState<TeaOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const ORDERS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);
  const [selectedOrder, setSelectedOrder] = useState<TeaOrder | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'success',
  });

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const response = await teaService.getOrders();
      if (response.success && response.data) {
        setOrders(response.data);
      } else {
        setOrders([]);
      }
    } catch (error: any) {
      setOrders([]);
      setToast({
        open: true,
        message: error.message || 'Failed to fetch orders',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!canViewOrders) {
      router.push('/admin/dashboard');
      return;
    }
    fetchOrders();
  }, [fetchOrders, canViewOrders, isAuthLoading, router]);

  const handleStatusChange = async (id: number, newStatus: string) => {
    try {
      setUpdatingId(id);
      const response = await teaService.updateOrderStatus(id, newStatus);
      if (response.success) {
        setToast({
          open: true,
          message: `Order status updated to ${newStatus}`,
          type: 'success',
        });
        setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
        if (selectedOrder?.id === id) {
          setSelectedOrder(prev => prev ? { ...prev, status: newStatus } : null);
        }
      }
    } catch (error: any) {
      setToast({
        open: true,
        message: error.message || 'Failed to update status',
        type: 'error',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDeleteOrder = async (id: number) => {
    try {
      setIsDeleting(true);
      const response = await teaService.deleteOrder(id);
      if (response.success) {
        setToast({
          open: true,
          message: 'Order deleted successfully',
          type: 'success',
        });
        setOrders(prev => prev.filter(o => o.id !== id));
        setOrderToDelete(null);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to delete order',
          type: 'error',
        });
      }
    } catch (error: any) {
      setToast({
        open: true,
        message: error.message || 'An error occurred while deleting order',
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredOrders = orders.filter(o => 

    o.user_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.user_email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.user_phone.includes(searchQuery) ||
    String(o.id).includes(searchQuery)
  );

  const totalPages = Math.ceil(filteredOrders.length / ORDERS_PER_PAGE);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * ORDERS_PER_PAGE,
    currentPage * ORDERS_PER_PAGE
  );

  return (
    <>
      <Breadcrumb pageName="📦 Orders Ledger" />

      {/* Search */}
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search by order ID, name, email, or phone..."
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
            Orders ({filteredOrders.length})
          </h3>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-dark-4 dark:text-dark-6">
            No orders found
          </div>
        ) : (
          <div className="max-w-full overflow-x-auto">
            <table className="w-full table-auto">
              <thead>
                <tr className="bg-gray-2 text-left dark:bg-dark-2">
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Order ID</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Date</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Customer</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Total Amount</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Status</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedOrders.map((order) => (
                  <tr key={order.id} className="border-b border-stroke dark:border-dark-3">
                    <td className="px-6 py-4 text-dark dark:text-white font-bold">#{order.id}</td>
                    <td className="px-6 py-4 text-dark-5 dark:text-dark-6">
                      {new Date(order.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-dark dark:text-white">
                      <div className="font-semibold">{order.user_name}</div>
                      <div className="text-xs text-dark-5 dark:text-dark-6">{order.user_email}</div>
                    </td>
                    <td className="px-6 py-4 text-dark dark:text-white font-bold">
                      {formatOrderPrice(order.total, order.currency)}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        disabled={updatingId === order.id || !canManageOrders}
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value)}
                        className={`rounded px-2.5 py-1 text-xs font-bold border outline-none ${
                          !canManageOrders ? 'opacity-70 cursor-not-allowed' : ''
                        } ${
                          order.status === 'paid' 
                            ? 'bg-green/10 text-green border-green/20' 
                            : order.status === 'pending'
                            ? 'bg-yellow/10 text-yellow border-yellow/20'
                            : order.status === 'shipped'
                            ? 'bg-blue-100 text-blue-800 border-blue-200'
                            : 'bg-gray-100 text-gray-800 border-gray-200'
                        }`}
                      >
                        <option value="pending">Pending</option>
                        <option value="paid">Paid</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-opacity-90 transition whitespace-nowrap"
                        >
                          Inspect Items
                        </button>
                        {canManageOrders && (
                          <button
                            onClick={() => setOrderToDelete(order.id)}
                            className="rounded bg-red bg-opacity-10 text-red hover:bg-opacity-20 px-3 py-1.5 text-xs font-medium transition"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredOrders.length > 0 && (
          <div className="px-6 pb-6">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredOrders.length}
              itemsPerPage={ORDERS_PER_PAGE}
            />
          </div>
        )}
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <BaseModal isOpen={!!selectedOrder} onClose={() => setSelectedOrder(null)} containerClassName="p-8 max-w-2xl">
          <h3 className="mb-4 text-xl font-bold text-dark dark:text-white border-b border-stroke pb-3">
            Order Details — #{selectedOrder.id}
          </h3>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-dark-5 dark:text-dark-6 uppercase">Customer</span>
                <span className="text-sm text-dark dark:text-white font-medium">
                  {selectedOrder.user_name} ({selectedOrder.user_phone})
                </span>
                <span className="block text-xs text-dark-5">{selectedOrder.user_email}</span>
              </div>
              <div>
                <span className="block text-xs font-semibold text-dark-5 dark:text-dark-6 uppercase">Shipping Address</span>
                <span className="text-sm text-dark dark:text-white">
                  {selectedOrder.address_line1} {selectedOrder.address_line2 && `, ${selectedOrder.address_line2}`}
                </span>
                <span className="block text-xs text-dark-5">
                  {selectedOrder.city}, {selectedOrder.state} - {selectedOrder.pincode}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-dark-5 dark:text-dark-6 uppercase">Order Status</span>
                <select
                  value={selectedOrder.status}
                  disabled={!canManageOrders}
                  onChange={(e) => handleStatusChange(selectedOrder.id, e.target.value)}
                  className={`mt-1 text-xs border border-stroke bg-transparent rounded px-2 py-1 ${
                    !canManageOrders ? 'opacity-70 cursor-not-allowed' : ''
                  }`}
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <span className="block text-xs font-semibold text-dark-5 dark:text-dark-6 uppercase">Order Date</span>
                <span className="text-sm text-dark dark:text-white">
                  {new Date(selectedOrder.created_at).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="border-t border-stroke pt-4">
              <span className="block text-xs font-semibold text-dark-5 dark:text-dark-6 uppercase mb-2">Order Items</span>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-stroke pb-2 text-dark-5 font-semibold">
                    <th>Product</th>
                    <th>Size/Weight</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items?.map((item) => (
                    <tr key={item.id} className="border-b border-stroke/5 py-2">
                      <td className="py-2.5 font-medium text-dark dark:text-white">{item.product_name}</td>
                      <td className="py-2.5">{item.weight}</td>
                      <td className="py-2.5">{item.qty}</td>
                      <td className="py-2.5">{formatOrderPrice(item.price, selectedOrder.currency)}</td>
                      <td className="py-2.5 text-right font-bold">{formatOrderPrice(item.price * item.qty, selectedOrder.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-4 flex flex-col items-end gap-1.5 border-t border-stroke/10 pt-4 text-sm">
                <div>Subtotal: <span className="font-semibold">{formatOrderPrice(selectedOrder.subtotal, selectedOrder.currency)}</span></div>
                <div>Shipping: <span className="font-semibold">{formatOrderPrice(selectedOrder.shipping, selectedOrder.currency)}</span></div>
                <div className="text-base font-bold text-dark dark:text-white">
                  Total Paid: <span>{formatOrderPrice(selectedOrder.total, selectedOrder.currency)}</span>
                </div>
              </div>
            </div>
            
            {selectedOrder.notes && (
              <div className="bg-gray-50 dark:bg-dark-2 p-3 rounded text-xs text-dark-5 border border-stroke/10">
                <span className="font-bold block mb-1">Customer Note:</span>
                {selectedOrder.notes}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-6">
            <button
              onClick={() => setSelectedOrder(null)}
              className="rounded-lg border border-stroke px-6 py-2.5 text-sm font-semibold hover:bg-gray-2 dark:border-dark-3 dark:hover:bg-dark-3"
            >
              Close Details
            </button>
          </div>
        </BaseModal>
      )}

      {/* Delete Confirmation Modal */}
      {orderToDelete && (
        <BaseModal isOpen={!!orderToDelete} onClose={() => setOrderToDelete(null)} containerClassName="p-6 max-w-md">
          <h3 className="mb-3 text-lg font-bold text-dark dark:text-white">
            Confirm Delete
          </h3>
          <p className="mb-6 text-sm text-dark-5 dark:text-dark-6">
            Are you sure you want to delete this order? This action cannot be undone and will delete all associated order items.
          </p>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setOrderToDelete(null)}
              disabled={isDeleting}
              className="rounded-lg border border-stroke px-4 py-2 text-sm font-semibold hover:bg-gray-2 dark:border-dark-3 dark:hover:bg-dark-3"
            >
              Cancel
            </button>
            <button
              onClick={() => handleConfirmDeleteOrder(orderToDelete)}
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

