'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import ImageEditor from '../ImageEditor/ImageEditor';
import ProfessionalImageSlider from '../ui/ProfessionalImageSlider';
import { Toast } from '../ui/Toast';

interface Photo {
  photo_id: number;
  photo_url: string;
  is_primary: number;
  display_order: number;
}

interface PhotoManagerProps {
  photos: Photo[];
  canDeletePhotos: boolean;
  canUploadPhotos?: boolean;
  canEditPhotos?: boolean;
  onPhotoUpdate: (photoId: number, newImageUrl: string) => void;
  onPhotoDelete: (photoId: number) => void;
  onSetPrimary: (photoId: number) => void;
  onPhotoUpload: (file: File) => Promise<void>;
  onPhotoReplace: (photoId: number, file: File) => Promise<void>;
  onApprove?: (photoId: number) => void;
  onReject?: (photoId: number, reason: string) => void;
  userName?: string;
}

export default function PhotoManager({
  photos,
  canDeletePhotos,
  canUploadPhotos = true,
  canEditPhotos = true,
  onPhotoUpdate,
  onPhotoDelete,
  onSetPrimary,
  onPhotoUpload,
  onPhotoReplace,
  onApprove,
  onReject,
  userName = 'User Photos',
}: PhotoManagerProps) {
  const [editingPhoto, setEditingPhoto] = useState<string | null>(null);
  const [sliderIndex, setSliderIndex] = useState<number | null>(null);
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' | 'warning' }>({
    open: false,
    message: '',
    type: 'success',
  });
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleEditPhoto = (photoUrl: string) => {
    setEditingPhoto(photoUrl);
  };

  const handleCropComplete = async (croppedImageUrl: string) => {
    if (!editingPhoto) return;

    try {
      // Convert blob URL to File
      const response = await fetch(croppedImageUrl);
      const blob = await response.blob();
      const file = new File([blob], 'cropped-photo.jpg', { type: 'image/jpeg' });

      // Find the photo being edited
      const photo = photos.find(p => p.photo_url === editingPhoto);
      if (photo) {
        setIsUploading(true);
        try {
          await onPhotoReplace(photo.photo_id, file);
        } finally {
          setIsUploading(false);
        }
      }

      setEditingPhoto(null);
    } catch (error) {
      console.error('Error saving cropped photo:', error);
      setToast({
        open: true,
        message: 'Failed to upload photo',
        type: 'error',
      });
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setToast({
        open: true,
        message: 'Please select an image file',
        type: 'error',
      });
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setToast({
        open: true,
        message: 'Image size should be less than 10MB',
        type: 'error',
      });
      return;
    }

    try {
      setIsUploading(true);
      await onPhotoUpload(file);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('Error uploading photo:', error);
      setToast({
        open: true,
        message: 'Failed to upload photo',
        type: 'error',
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <>
      <div className="space-y-4">
        {/* Upload Button */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-dark dark:text-white">
            Profile Photos
          </h3>
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            {canUploadPhotos && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-opacity-90 transition"
              >
                Upload New Photo
              </button>
            )}
          </div>
        </div>

        {/* Photos Grid */}
        {photos.length > 0 ? (
          <div className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {photos.map((photo) => (
                <div
                  key={photo.photo_id}
                  className="relative aspect-square rounded-lg overflow-hidden border-2 border-stroke dark:border-dark-3 cursor-pointer hover:opacity-90 transition group"
                >
                  {photo.is_primary === 1 && (
                    <div className="absolute top-2 left-2 z-10 rounded bg-primary px-2 py-1 text-xs font-medium text-white">
                      Primary
                    </div>
                  )}

                  <Image
                    src={photo.photo_url}
                    alt={`Photo ${photo.display_order}`}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                    unoptimized
                    onClick={() => setSliderIndex(photos.indexOf(photo))}
                  />

                  {/* Action Buttons */}
                  <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    {/* Edit Button */}
                    {canEditPhotos && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditPhoto(photo.photo_url);
                        }}
                        className="z-10 rounded-md bg-blue-500/80 p-2 text-white hover:bg-blue-600 transition-colors"
                        title="Edit Photo"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                    )}

                    {/* Set Primary Button */}
                    {canEditPhotos && photo.is_primary !== 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSetPrimary(photo.photo_id);
                        }}
                        className="z-10 rounded-md bg-green-500/80 p-2 text-white hover:bg-green-600 transition-colors"
                        title="Set as Primary"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </button>
                    )}

                    {/* Delete Button */}
                    {canDeletePhotos && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onPhotoDelete(photo.photo_id);
                        }}
                        className="z-10 rounded-md bg-red-500/80 p-2 text-white hover:bg-red-600 transition-colors"
                        title="Delete Photo"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Instructions */}
            <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                <strong>Photo Guidelines:</strong>
              </p>
              <ul className="mt-2 text-sm text-gray-600 dark:text-gray-300 list-disc list-inside space-y-1">
                <li>Click on any photo to preview</li>
                <li>Use the edit button to crop and enhance photos</li>
                <li>Set your best photo as primary</li>
                <li>Upload clear, recent photos for better matches</li>
                <li>Maximum file size: 10MB</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card p-12 text-center">
            <div className="mb-4">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No photos uploaded yet
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Get started by uploading your first profile photo
            </p>
            {canUploadPhotos && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-opacity-90 transition"
              >
                Upload First Photo
              </button>
            )}
          </div>
        )}
      </div>

      {/* Image Editor Modal */}
      {editingPhoto && (
        <ImageEditor
          imageSrc={editingPhoto}
          onCropComplete={handleCropComplete}
          onClose={() => setEditingPhoto(null)}
          aspectRatio={1}
          cropShape="rect"
          loading={isUploading}
        />
      )}

      {/* Professional Image Slider */}
      <ProfessionalImageSlider
        isOpen={sliderIndex !== null}
        onClose={() => setSliderIndex(null)}
        photos={photos}
        initialIndex={sliderIndex ?? 0}
        userName={userName}
        onApprove={onApprove}
        onReject={onReject}
      />
      {/* Toast Notification */}
      {toast.open && (
        <Toast
          open={toast.open}
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(prev => ({ ...prev, open: false }))}
        />
      )}
    </>
  );
}
