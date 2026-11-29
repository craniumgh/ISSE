'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { teaService, TeaProduct } from '@/services/api/tea.service';
import { Toast } from '@/components/ui/Toast';
import ProductImageManager from '@/components/FormElements/ProductImageManager';
import PackageManager from '@/components/FormElements/PackageManager';

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

export default function EditProductPage({ params }: EditProductPageProps) {
  // Use React.use to resolve dynamic params safely in App Router
  const resolvedParams = use(params);
  const router = useRouter();
  const productId = parseInt(resolvedParams.id);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);

  const [formData, setFormData] = useState<Partial<TeaProduct>>({
    slug: '',
    name: '',
    type: 'Black',
    notes: '',
    tasting: '',
    priceValue: 0,
    weight: '',
    harvest: '',
    altitude: '',
    story: '',
    brewing_temp: '',
    brewing_time: '',
    brewing_qty: '',
    img: '',
    stock_qty: 100,
    is_active: 1,
    estate_id: null,
    category_id: null,
    packages: []
  });

  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'success',
  });

  useEffect(() => {
    async function loadProduct() {
      if (isNaN(productId)) return;
      try {
        setLoading(true);
        const response = await teaService.getProductById(productId);
        if (response.success && response.data) {
          const product = response.data;
          setFormData({
            slug: product.slug,
            name: product.name,
            type: product.type,
            notes: product.notes,
            tasting: Array.isArray(product.tasting) ? product.tasting.join(', ') : (product.tasting || ''),
            priceValue: product.priceValue,
            weight: product.weight,
            harvest: product.harvest,
            altitude: product.altitude,
            story: product.story,
            brewing_temp: product.brewing_temp,
            brewing_time: product.brewing_time,
            brewing_qty: product.brewing_qty,
            img: product.img,
            stock_qty: product.stock_qty,
            is_active: product.is_active ? 1 : 0,
            estate_id: product.estate_id,
            category_id: product.category_id,
            packages: typeof product.packages === 'string' ? JSON.parse(product.packages) : (Array.isArray(product.packages) ? product.packages : [])
          });

          // Parse gallery
          let galleryParsed: string[] = [];
          if (product.gallery) {
            try {
              galleryParsed = typeof product.gallery === 'string'
                ? JSON.parse(product.gallery)
                : (Array.isArray(product.gallery) ? product.gallery : []);
            } catch (e) {
              console.error("Error parsing gallery:", e);
            }
          }
          setGalleryImages(galleryParsed);
        } else {
          setToast({ open: true, message: 'Product not found', type: 'error' });
        }
      } catch (error: any) {
        setToast({ open: true, message: error.message || 'Failed to load product details', type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    loadProduct();
  }, [productId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.slug || !formData.name || !formData.priceValue) {
      setToast({ open: true, message: 'Please fill out required fields', type: 'error' });
      return;
    }

    try {
      setSaving(true);
      const formattedData = {
        ...formData,
        tasting: typeof formData.tasting === 'string' 
          ? formData.tasting.split(',').map(t => t.trim()).filter(Boolean) 
          : formData.tasting,
        gallery: JSON.stringify(galleryImages),
        is_active: formData.is_active ? 1 : 0,
        packages: formData.packages && formData.packages.length > 0 ? formData.packages : []
      };

      const response = await teaService.updateProduct(productId, formattedData);

      if (response.success) {
        setToast({
          open: true,
          message: 'Product updated successfully. Redirecting...',
          type: 'success',
        });
        setTimeout(() => {
          router.push('/admin/products');
        }, 1500);
      } else {
        throw new Error(response.message || 'Failed to update product');
      }
    } catch (error: any) {
      setToast({ open: true, message: error.message || 'Operation failed', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
      </div>
    );
  }

  return (
    <>
      <Breadcrumb pageName="🍃 Edit Tea Product" />

      <div className="max-w-4xl mx-auto rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 flex items-center justify-between">
          <h3 className="text-heading-6 font-bold text-dark dark:text-white">
            Edit Tea Catalogue Item — {formData.name}
          </h3>
          <button
            onClick={() => router.push('/admin/products')}
            className="text-body-sm font-medium text-primary hover:underline"
          >
            ← Back to List
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
          {/* Main Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Product Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Product Slug *</label>
              <input
                type="text"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                required
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
          </div>

          {/* Type, Price, Stock */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Type *</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              >
                <option value="Black">Black</option>
                <option value="Green">Green</option>
                <option value="White">White</option>
                <option value="Oolong">Oolong</option>
              </select>
            </div>
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Price (₹) *</label>
              <input
                type="number"
                value={formData.priceValue || ''}
                onChange={(e) => setFormData({ ...formData, priceValue: parseInt(e.target.value) })}
                required
                min={0}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Stock Quantity</label>
              <input
                type="number"
                value={formData.stock_qty || ''}
                onChange={(e) => setFormData({ ...formData, stock_qty: parseInt(e.target.value) })}
                min={0}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
          </div>

          {/* Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Weight (e.g. 50g loose)</label>
              <input
                type="text"
                value={formData.weight}
                onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Harvest Season</label>
              <input
                type="text"
                value={formData.harvest}
                onChange={(e) => setFormData({ ...formData, harvest: e.target.value })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Altitude</label>
              <input
                type="text"
                value={formData.altitude}
                onChange={(e) => setFormData({ ...formData, altitude: e.target.value })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
          </div>

          {/* Brewing */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Brewing Temp</label>
              <input
                type="text"
                value={formData.brewing_temp}
                onChange={(e) => setFormData({ ...formData, brewing_temp: e.target.value })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Brewing Time</label>
              <input
                type="text"
                value={formData.brewing_time}
                onChange={(e) => setFormData({ ...formData, brewing_time: e.target.value })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Brewing Qty</label>
              <input
                type="text"
                value={formData.brewing_qty}
                onChange={(e) => setFormData({ ...formData, brewing_qty: e.target.value })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              />
            </div>
          </div>

          {/* Image Uploader & Crop Manager */}
          <div className="border border-stroke dark:border-dark-3 p-5 rounded-lg space-y-4">
            <ProductImageManager
              mainImage={formData.img || ''}
              galleryImages={galleryImages}
              onChange={(main, gallery) => {
                setFormData(prev => ({ ...prev, img: main }));
                setGalleryImages(gallery);
              }}
            />
          </div>

          {/* Variant packages */}
          <div className="border border-stroke dark:border-dark-3 p-5 rounded-lg space-y-4">
            <PackageManager
              packages={formData.packages || []}
              onChange={(updated) => setFormData(prev => ({ ...prev, packages: updated }))}
              productSlug={formData.slug}
            />
          </div>

          {/* Category & Estate */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Estate ID</label>
              <select
                value={formData.estate_id || ''}
                onChange={(e) => setFormData({ ...formData, estate_id: e.target.value ? parseInt(e.target.value) : null })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              >
                <option value="">Select Estate</option>
                <option value="1">Castleton Estate (Darjeeling)</option>
                <option value="2">Halmari Estate (Assam)</option>
                <option value="3">Glendale Estate (Nilgiri)</option>
                <option value="4">Kangra Valley Estate (Kangra)</option>
              </select>
            </div>
            <div>
              <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Category ID</label>
              <select
                value={formData.category_id || ''}
                onChange={(e) => setFormData({ ...formData, category_id: e.target.value ? parseInt(e.target.value) : null })}
                className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              >
                <option value="">Select Category</option>
                <option value="1">Black Tea</option>
                <option value="2">Green Tea</option>
                <option value="3">White Tea</option>
                <option value="4">Oolong Tea</option>
              </select>
            </div>
          </div>

          {/* Notes & Tasting */}
          <div>
            <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Short Notes (e.g. Malty · Robust)</label>
            <input
              type="text"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Tasting Notes (comma separated)</label>
            <input
              type="text"
              value={formData.tasting}
              onChange={(e) => setFormData({ ...formData, tasting: e.target.value })}
              className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            />
          </div>

          {/* Narrative Story */}
          <div>
            <label className="mb-2.5 block text-body-sm font-medium text-dark dark:text-white">Product Story / Narrative</label>
            <textarea
              rows={4}
              value={formData.story}
              onChange={(e) => setFormData({ ...formData, story: e.target.value })}
              className="w-full rounded-lg border border-stroke px-4 py-2.5 outline-none dark:border-dark-3 dark:bg-dark-2 dark:text-white resize-none"
            />
          </div>

          {/* Active status */}
          <div className="flex items-center gap-3 pt-3 border-t border-stroke dark:border-dark-3">
            <div className="relative">
              <input
                type="checkbox"
                id="is_active"
                checked={formData.is_active === 1}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked ? 1 : 0 })}
                className="sr-only"
              />
              <div className="block h-7 w-12 rounded-full bg-gray-3 dark:bg-[#5A616B]"></div>
              <div
                onClick={() => setFormData({ ...formData, is_active: formData.is_active === 1 ? 0 : 1 })}
                className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-switch-1 transition cursor-pointer ${
                  formData.is_active === 1 && "!right-1 !translate-x-5 !bg-primary dark:!bg-white"
                }`}
              ></div>
            </div>
            <label htmlFor="is_active" className="text-body-sm font-semibold text-dark dark:text-white select-none cursor-pointer">
              Product is Active (Visible in public Shop)
            </label>
          </div>

          {/* Submit */}
          <div className="flex gap-4 pt-6">
            <button
              type="button"
              onClick={() => router.push('/admin/products')}
              className="flex-1 rounded-lg border border-stroke py-3 font-medium hover:bg-gray-2 dark:border-dark-3 dark:hover:bg-dark-3 transition text-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-lg bg-primary py-3 font-bold text-white shadow hover:opacity-90 transition disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, open: false })}
      />
    </>
  );
}
