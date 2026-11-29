'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import ImageEditor from '../ImageEditor/ImageEditor';
import { teaService } from '@/services/api/tea.service';
import { Toast } from '../ui/Toast';
import { ImagePreviewModal } from '../ui/ImagePreviewModal';
import { API_CONFIG } from '@/services/api/config';

// Helper to resolve backend upload and preset image paths
export function resolveAdminProductImage(path: string | undefined | null): string {
  if (!path) return '';
  if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('blob:')) return path;
  if (path.startsWith('/uploads') || path.startsWith('uploads/')) {
    const relative = path.startsWith('/') ? path.slice(1) : path;
    return `${API_CONFIG.BASE_URL}/${relative}`;
  }
  // Map preset images to local admin placeholders
  if (path.includes('product-darjeeling.jpg')) return '/images/product/product-01.png';
  if (path.includes('product-assam.jpg')) return '/images/product/product-02.png';
  if (path.includes('product-nilgiri.jpg')) return '/images/product/product-03.png';
  if (path.includes('estate.jpg')) return '/images/product/product-04.png';
  if (path.includes('hero.jpg')) return '/images/product/product-thumb.png';
  
  return path;
}

interface ProductImageManagerProps {
  mainImage: string;
  galleryImages: string[];
  onChange: (mainImage: string, galleryImages: string[]) => void;
}

export default function ProductImageManager({
  mainImage,
  galleryImages,
  onChange,
}: ProductImageManagerProps) {
  // State for cropping
  const [croppingImageSrc, setCroppingImageSrc] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<{ type: 'main' | 'gallery'; index?: number } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Toast notification state
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'success',
  });

  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const galleryFileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ open: true, message, type });
  };

  // 1. File Selection Handler
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>, targetType: 'main' | 'gallery') => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('Image size should be less than 10MB.', 'error');
      return;
    }

    // Convert to local URL for Cropper
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCroppingImageSrc(reader.result);
        setCropTarget({ type: targetType });
      }
    };
    reader.readAsDataURL(file);

    // Reset input value
    event.target.value = '';
  };

  // 2. Crop Completion & Backend Upload Handler
  const handleCropComplete = async (croppedBlobUrl: string) => {
    if (!cropTarget) return;

    try {
      setIsUploading(true);

      // Convert local blob URL to File object
      const res = await fetch(croppedBlobUrl);
      const blob = await res.blob();
      const filename = cropTarget.type === 'main' ? 'product-main.jpg' : `product-gallery-${Date.now()}.jpg`;
      const file = new File([blob], filename, { type: 'image/jpeg' });

      // Upload to Backend
      const response = await teaService.uploadImage(file);

      if (response.success && response.data?.imageUrl) {
        const uploadedUrl = response.data.imageUrl;

        if (cropTarget.type === 'main') {
          onChange(uploadedUrl, galleryImages);
          showToast('Main product image updated.', 'success');
        } else if (cropTarget.type === 'gallery') {
          if (cropTarget.index !== undefined) {
            // Re-cropped/edited an existing gallery image
            const updatedGallery = [...galleryImages];
            updatedGallery[cropTarget.index] = uploadedUrl;
            onChange(mainImage, updatedGallery);
            showToast('Gallery image updated.', 'success');
          } else {
            // Added new gallery image
            onChange(mainImage, [...galleryImages, uploadedUrl]);
            showToast('Image added to gallery.', 'success');
          }
        }
      } else {
        throw new Error(response.message || 'Upload failed');
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      showToast(error.message || 'Failed to upload cropped image.', 'error');
    } finally {
      setIsUploading(false);
      setCroppingImageSrc(null);
      setCropTarget(null);
    }
  };

  // 3. Initiate crop of an already uploaded image (Re-cropping)
  const handleRecrop = (imageUrl: string, type: 'main' | 'gallery', index?: number) => {
    const resolvedUrl = resolveAdminProductImage(imageUrl);
    setCroppingImageSrc(resolvedUrl);
    setCropTarget({ type, index });
  };

  // 4. Delete handlers
  const deleteMainImage = () => {
    onChange('', galleryImages);
    showToast('Main image removed.', 'info');
  };

  const deleteGalleryImage = (index: number) => {
    const updatedGallery = galleryImages.filter((_, i) => i !== index);
    onChange(mainImage, updatedGallery);
    showToast('Gallery image removed.', 'info');
  };

  // 5. Gallery operations (Reordering & Swap)
  const setAsMain = (index: number) => {
    const newMain = galleryImages[index];
    const updatedGallery = [...galleryImages];
    if (mainImage) {
      updatedGallery[index] = mainImage;
    } else {
      updatedGallery.splice(index, 1);
    }
    onChange(newMain, updatedGallery);
    showToast('Image set as primary product image.', 'success');
  };

  const moveGalleryImage = (index: number, direction: 'left' | 'right') => {
    if (direction === 'left' && index === 0) return;
    if (direction === 'right' && index === galleryImages.length - 1) return;

    const newIndex = direction === 'left' ? index - 1 : index + 1;
    const updatedGallery = [...galleryImages];
    const temp = updatedGallery[index];
    updatedGallery[index] = updatedGallery[newIndex];
    updatedGallery[newIndex] = temp;

    onChange(mainImage, updatedGallery);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* LEFT & CENTER: Main Display Image Box */}
        <div className="md:col-span-1">
          <label className="mb-2.5 block text-body-sm font-bold text-dark dark:text-white">
            Primary Product Image
          </label>
          <input
            ref={mainFileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleFileSelect(e, 'main')}
            className="hidden"
          />

          {mainImage ? (
            <div className="relative aspect-[4/5] w-full rounded-xl overflow-hidden border border-stroke dark:border-dark-3 group bg-gray-2 dark:bg-dark-2">
              <Image
                src={resolveAdminProductImage(mainImage)}
                alt="Product Main"
                fill
                className="object-cover"
                unoptimized
              />
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2.5 p-4">
                <button
                  type="button"
                  onClick={() => setPreviewUrl(resolveAdminProductImage(mainImage))}
                  className="w-11/12 rounded-lg bg-emerald-600/90 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition shadow-sm"
                >
                  👁️ Preview
                </button>
                <button
                  type="button"
                  onClick={() => handleRecrop(mainImage, 'main')}
                  className="w-11/12 rounded-lg bg-white/90 dark:bg-dark-3/90 py-1.5 text-xs font-semibold text-dark dark:text-white hover:bg-white transition shadow-sm"
                >
                  ✂️ Crop / Edit
                </button>
                <button
                  type="button"
                  onClick={() => mainFileInputRef.current?.click()}
                  className="w-11/12 rounded-lg bg-primary py-1.5 text-xs font-semibold text-white hover:bg-opacity-95 transition shadow-sm"
                >
                  🔄 Replace
                </button>
                <button
                  type="button"
                  onClick={deleteMainImage}
                  className="w-11/12 rounded-lg bg-red-500/90 py-1.5 text-xs font-semibold text-white hover:bg-red-600 transition shadow-sm"
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
          ) : (
            <div
              onClick={() => mainFileInputRef.current?.click()}
              className="relative aspect-[4/5] w-full rounded-xl border-2 border-dashed border-stroke dark:border-dark-3 hover:border-primary dark:hover:border-primary transition flex flex-col items-center justify-center cursor-pointer p-6 bg-gray-2 dark:bg-dark-2 text-center group"
            >
              <div className="mb-3 rounded-full bg-white dark:bg-dark-3 p-3 shadow-sm group-hover:scale-105 transition-transform">
                <svg className="w-6 h-6 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="text-body-sm font-semibold text-dark dark:text-white">Upload Main Image</span>
              <span className="text-xs text-gray-500 mt-1">Recommmended 4:5 aspect ratio</span>
            </div>
          )}
        </div>

        {/* RIGHT: Product Gallery Images Box */}
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-body-sm font-bold text-dark dark:text-white">
              Gallery Images ({galleryImages.length})
            </label>
            <input
              ref={galleryFileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleFileSelect(e, 'gallery')}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => galleryFileInputRef.current?.click()}
              className="text-xs text-primary hover:underline font-semibold flex items-center gap-1"
            >
              ➕ Add Image
            </button>
          </div>

          {galleryImages.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border border-stroke dark:border-dark-3 p-4 rounded-xl bg-gray-2 dark:bg-dark-2">
              {galleryImages.map((imageUrl, index) => (
                <div
                  key={index}
                  className="relative aspect-[4/5] rounded-lg overflow-hidden border border-stroke dark:border-dark-3 group bg-white dark:bg-dark-3"
                >
                  <Image
                    src={resolveAdminProductImage(imageUrl)}
                    alt={`Gallery Image ${index + 1}`}
                    fill
                    className="object-cover"
                    unoptimized
                  />

                  {/* Reordering and Set Main buttons - Always visible bar on hover */}
                  <div className="absolute top-1 left-1 right-1 flex justify-between gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="flex gap-1">
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={() => moveGalleryImage(index, 'left')}
                          className="bg-black/70 hover:bg-black p-1 rounded text-white text-xs font-bold"
                          title="Move Left"
                        >
                          ◀
                        </button>
                      )}
                      {index < galleryImages.length - 1 && (
                        <button
                          type="button"
                          onClick={() => moveGalleryImage(index, 'right')}
                          className="bg-black/70 hover:bg-black p-1 rounded text-white text-xs font-bold"
                          title="Move Right"
                        >
                          ▶
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setAsMain(index)}
                      className="bg-primary/90 hover:bg-primary px-1.5 py-0.5 rounded text-white text-[9px] font-semibold"
                      title="Set as Display Image"
                    >
                      ⭐ Primary
                    </button>
                  </div>

                  {/* Crop and Delete Actions Overlay */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-2 pt-8">
                    <button
                      type="button"
                      onClick={() => setPreviewUrl(resolveAdminProductImage(imageUrl))}
                      className="w-full rounded bg-emerald-600 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700 transition shadow-sm"
                    >
                      👁️ Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecrop(imageUrl, 'gallery', index)}
                      className="w-full rounded bg-white py-1 text-[10px] font-semibold text-dark hover:bg-opacity-90 transition shadow-sm"
                    >
                      ✂️ Crop
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGalleryImage(index)}
                      className="w-full rounded bg-red-500 py-1 text-[10px] font-semibold text-white hover:bg-red-600 transition shadow-sm"
                    >
                      🗑️ Remove
                    </button>
                  </div>
                </div>
              ))}

              {/* Add more button tile */}
              <div
                onClick={() => galleryFileInputRef.current?.click()}
                className="relative aspect-[4/5] rounded-lg border border-dashed border-stroke dark:border-dark-3 hover:border-primary dark:hover:border-primary transition flex flex-col items-center justify-center cursor-pointer p-4 bg-white dark:bg-dark-3 group"
              >
                <div className="rounded-full bg-gray-2 dark:bg-dark-2 p-2 group-hover:scale-105 transition-transform mb-2">
                  <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="text-[11px] font-semibold text-gray-500">Add Image</span>
              </div>

            </div>
          ) : (
            <div
              onClick={() => galleryFileInputRef.current?.click()}
              className="border border-stroke dark:border-dark-3 p-10 rounded-xl bg-gray-2 dark:bg-dark-2 text-center flex flex-col items-center justify-center cursor-pointer hover:border-primary transition group"
            >
              <div className="mb-2 rounded-full bg-white dark:bg-dark-3 p-2.5 shadow-sm group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <span className="text-body-sm font-semibold text-dark dark:text-white">No gallery images uploaded</span>
              <span className="text-xs text-gray-500 mt-1">Upload supporting estate or leaf details pictures</span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Crop Modal */}
      {croppingImageSrc && (
        <ImageEditor
          imageSrc={croppingImageSrc}
          onCropComplete={handleCropComplete}
          onClose={() => {
            setCroppingImageSrc(null);
            setCropTarget(null);
          }}
          aspectRatio={4/5} // 4:5 aspect ratio matched to shop styling
          cropShape="rect"
          loading={isUploading}
        />
      )}

      {/* Toast notifications */}
      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, open: false })}
      />

      {/* Image Preview Modal */}
      {previewUrl && (
        <ImagePreviewModal
          isOpen={!!previewUrl}
          onClose={() => setPreviewUrl(null)}
          imageUrl={previewUrl}
          altText="Product Image Preview"
        />
      )}
    </div>
  );
}
