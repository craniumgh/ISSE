'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { teaService, TeaProduct } from '@/services/api/tea.service';
import { Toast } from '@/components/ui/Toast';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal';
import { usePermission } from '@/hooks/usePermission';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Pagination } from '@/components/ui/Pagination';

export default function ProductsPage() {
  const router = useRouter();
  const { isLoading: isAuthLoading } = useAuth();
  const canViewProducts = usePermission('view_products');
  const canManageProducts = usePermission('manage_products');

  const [products, setProducts] = useState<TeaProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<TeaProduct | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const PRODUCTS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'success',
  });

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await teaService.getProducts();
      if (response.success && response.data) {
        setProducts(response.data);
      } else {
        setProducts([]);
      }
    } catch (error: any) {
      setProducts([]);
      setToast({
        open: true,
        message: error.message || 'Failed to fetch products',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!canViewProducts) {
      router.push('/admin/dashboard');
      return;
    }
    fetchProducts();
  }, [fetchProducts, canViewProducts, isAuthLoading, router]);

  const handleDelete = async () => {
    if (!deletingProduct) return;
    try {
      const response = await teaService.deleteProduct(deletingProduct.id);
      if (response.success) {
        setToast({ open: true, message: 'Product deleted successfully', type: 'success' });
        fetchProducts();
      }
    } catch (error: any) {
      setToast({ open: true, message: error.message || 'Failed to delete product', type: 'error' });
    } finally {
      setShowDeleteModal(false);
      setDeletingProduct(null);
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * PRODUCTS_PER_PAGE,
    currentPage * PRODUCTS_PER_PAGE
  );

  return (
    <>
      <Breadcrumb pageName="🍃 Tea Products Management" />

      {/* Header and Search */}
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search products by name, type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-body-sm outline-none focus-visible:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
          />
        </div>

        {canManageProducts && (
          <Link
            href="/admin/products/new"
            className="rounded-lg bg-primary px-6 py-2.5 font-semibold text-white hover:bg-opacity-90 transition inline-block text-center"
          >
            + Add New Product
          </Link>
        )}
      </div>

      {/* List */}
      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 flex items-center justify-between">
          <h3 className="text-heading-6 font-bold text-dark dark:text-white flex items-center gap-3">
            Products
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full">
                {searchQuery ? `${filteredProducts.length} / ${products.length}` : products.length}
              </span>
              {searchQuery && filteredProducts.length !== products.length && (
                <span className="text-xs text-dark-4 font-normal">results for "{searchQuery}"</span>
              )}
            </span>
          </h3>
          {!loading && products.length > 0 && (
            <div className="flex items-center gap-4 text-xs text-dark-4 dark:text-dark-6">
              <span>🟢 Active: <strong className="text-emerald-600">{products.filter(p => p.is_active === 1 || p.is_active === true).length}</strong></span>
              <span>🔴 Inactive: <strong className="text-red-500">{products.filter(p => p.is_active !== 1 && p.is_active !== true).length}</strong></span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-dark-4 dark:text-dark-6">
            No products found
          </div>
        ) : (
          <div className="max-w-full overflow-x-auto">
            <table className="w-full table-auto">
              <thead>
                <tr className="bg-gray-2 text-left dark:bg-dark-2">
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Product</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Type</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Price</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Stock</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Estate / Garden</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Status</th>
                  <th className="px-6 py-4 font-medium text-dark dark:text-white">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedProducts.map((prod) => (
                  <tr key={prod.id} className="border-b border-stroke dark:border-dark-3">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {/* Product primary photo */}
                        <div 
                          className="h-12 w-12 rounded-lg overflow-hidden flex-shrink-0 border border-stroke dark:border-dark-3 bg-gray-50 cursor-pointer hover:opacity-80 transition-all"
                          onClick={() => {
                            if (prod.img) {
                              const fullUrl = prod.img.startsWith("http")
                                ? prod.img
                                : `${process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000"}/${prod.img.startsWith("/") ? prod.img.slice(1) : prod.img}`;
                              setPreviewImage(fullUrl);
                            }
                          }}
                        >
                          {prod.img ? (
                            <img
                              src={
                                prod.img.startsWith("http")
                                  ? prod.img
                                  : `${process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000"}/${prod.img.startsWith("/") ? prod.img.slice(1) : prod.img}`
                              }
                              alt={prod.name}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = "none";
                                (e.target as HTMLImageElement).parentElement!.innerHTML =
                                  '<div class="h-full w-full flex items-center justify-center bg-amber-50 text-amber-600 text-xl">🍵</div>';
                              }}
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center bg-amber-50 text-amber-600 text-xl">🍵</div>
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-dark dark:text-white">{prod.name}</div>
                          <div className="text-xs text-dark-5 font-mono">{prod.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-block px-2.5 py-1 text-xs rounded-full font-bold ${
                        prod.type === 'Black' 
                          ? 'bg-amber-100 text-amber-800' 
                          : prod.type === 'Green'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-neutral-100 text-neutral-800'
                      }`}>
                        {prod.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-dark dark:text-white font-bold">
                      ₹{prod.priceValue.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-dark dark:text-white">
                      {prod.stock_qty} units
                    </td>
                    <td className="px-6 py-4 text-dark-5 dark:text-dark-6">
                      {prod.estate_name || "N/A"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <div className="relative">
                          <input
                            type="checkbox"
                            id={`toggle-${prod.id}`}
                            checked={prod.is_active === 1 || prod.is_active === true}
                            disabled={!canManageProducts}
                            onChange={async (e) => {
                              const newActive = e.target.checked ? 1 : 0;
                              try {
                                // Optimistically update state
                                setProducts(prev => prev.map(p => p.id === prod.id ? { ...p, is_active: newActive } : p));
                                
                                const response = await teaService.updateProduct(prod.id, {
                                  slug: prod.slug,
                                  name: prod.name,
                                  type: prod.type,
                                  priceValue: prod.priceValue,
                                  stock_qty: prod.stock_qty,
                                  is_active: newActive,
                                  estate_id: prod.estate_id,
                                  category_id: prod.category_id
                                });
                                
                                if (!response.success) {
                                  throw new Error(response.message || 'Status update failed');
                                }
                                
                                setToast({
                                  open: true,
                                  message: `Product is now ${newActive ? 'Active' : 'Inactive'}`,
                                  type: 'success'
                                });
                              } catch (error: any) {
                                // Rollback state
                                setProducts(prev => prev.map(p => p.id === prod.id ? { ...p, is_active: prod.is_active } : p));
                                setToast({
                                  open: true,
                                  message: error.message || 'Failed to update status',
                                  type: 'error'
                                });
                              }
                            }}
                            className="sr-only"
                          />
                          <label
                            htmlFor={`toggle-${prod.id}`}
                            className={`block h-6 w-11 rounded-full bg-gray-300 dark:bg-dark-4 transition-colors duration-200 ${canManageProducts ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                            style={{ backgroundColor: (prod.is_active === 1 || prod.is_active === true) ? '#B28A3B' : undefined }}
                          >
                            <span
                              className={`absolute left-0.5 top-0.5 block h-5 w-5 rounded-full bg-white shadow-switch-1 transition-transform duration-200 ${
                                (prod.is_active === 1 || prod.is_active === true) ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </label>
                        </div>
                        <span className="ml-2.5 text-xs font-semibold min-w-[55px] select-none">
                          {(prod.is_active === 1 || prod.is_active === true) ? (
                            <span className="text-emerald-600 dark:text-emerald-400">Active</span>
                          ) : (
                            <span className="text-red-500 dark:text-red-400">Inactive</span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {canManageProducts ? (
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/admin/products/${prod.id}/edit`}
                            className="rounded bg-gray-100 hover:bg-gray-200 dark:bg-dark-3 text-dark dark:text-white px-2.5 py-1 text-xs font-semibold inline-block"
                          >
                            Edit
                          </Link>
                          <button
                            onClick={() => { setDeletingProduct(prod); setShowDeleteModal(true); }}
                            className="rounded bg-red text-white hover:bg-opacity-90 px-2.5 py-1 text-xs font-semibold"
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-dark-5 italic">Read-Only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
        {!loading && filteredProducts.length > 0 && (
          <div className="px-6 pb-6">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredProducts.length}
              itemsPerPage={PRODUCTS_PER_PAGE}
            />
          </div>
        )}
      </div>

      <ConfirmationModal
        open={showDeleteModal}
        title="Delete Tea Product"
        message="Are you sure you want to delete this tea product? This will permanently delete it from the shop catalogue."
        type="danger"
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteModal(false)}
      />

      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, open: false })}
      />

      {previewImage && (
        <ImagePreviewModal
          isOpen={!!previewImage}
          onClose={() => setPreviewImage(null)}
          imageUrl={previewImage}
          altText="Product Preview"
        />
      )}
    </>
  );
}
