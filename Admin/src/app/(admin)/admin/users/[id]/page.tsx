'use client';

import { useEffect, useState, useCallback, useRef, ChangeEvent } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Cropper, { Area } from 'react-easy-crop';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { userService, User, UserKundli, UserSubscription, AadhaarBypassProfileInput } from '@/services/api/user.service';
import { subscriptionUsersService } from '@/services/api/subscription-users.service';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { BaseModal } from '@/components/ui/BaseModal';
import { Toast } from '@/components/ui/Toast';
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal';
import { useAuth } from '@/contexts/AuthContext';
import PhotoManager from '@/components/PhotoManager/PhotoManager';

type TabType = 'overview' | 'profile' | 'photos' | 'documents' | 'verifications' | 'kundli' | 'preferences' | 'subscriptions';

export default function UserDetailPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();
  const userId = params?.id ? parseInt(params.id as string) : null;
  const fromTab = searchParams.get('tab');

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showApprovePhotosModal, setShowApprovePhotosModal] = useState(false);
  const [showRejectPhotosModal, setShowRejectPhotosModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [isEditingKundli, setIsEditingKundli] = useState(false);
  const [kundliForm, setKundliForm] = useState<Partial<UserKundli>>({});
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'success',
  });
  const [expandedPrefs, setExpandedPrefs] = useState<Record<string, boolean>>({});
  const [showDeletePhotoModal, setShowDeletePhotoModal] = useState(false);
  const [photoToDelete, setPhotoToDelete] = useState<number | null>(null);
  const [showBypassModal, setShowBypassModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [verificationType, setVerificationType] = useState<'aadhaar' | 'selfie' | null>(null);
  const [aadhaarBypassProfile, setAadhaarBypassProfile] = useState<AadhaarBypassProfileInput>({
    full_name: '',
    date_of_birth: '',
    gender: 'male',
  });
  const [bypassError, setBypassError] = useState<string | null>(null);
  const [showCropPrimaryModal, setShowCropPrimaryModal] = useState(false);
  const [cropSourceImage, setCropSourceImage] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [showIncreaseAttemptsModal, setShowIncreaseAttemptsModal] = useState(false);
  const [showExtendModal, setShowExtendModal] = useState(false);
  const [selectedSubId, setSelectedSubId] = useState<number | null>(null);
  const [newEndDate, setNewEndDate] = useState<string>('');
  const [incrementAmount, setIncrementAmount] = useState<number>(3);
  const [overrideReason, setOverrideReason] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canApproveUsers = hasPermission('approve_users');
  const canRejectUsers = hasPermission('reject_users');
  const canApprovePhotos = hasPermission('approve_photos');
  const canRejectPhotos = hasPermission('reject_photos');
  const canSuspendUsers = hasPermission('suspend_users');
  const canRestoreUsers = hasPermission('restore_users');
  const canEditUsers = hasPermission('edit_users');
  const canDeletePhotos = hasPermission('delete_photos');
  const canManageChatSupport = hasPermission('manage_chat_support');
  const canManageSubscriptions = hasPermission('manage_subscriptions');

  const formatDateInputValue = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const maxAadhaarBypassDob = (() => {
    const maxDate = new Date();
    maxDate.setFullYear(maxDate.getFullYear() - 21);
    return formatDateInputValue(maxDate);
  })();

  const isAtLeast21 = (dateOfBirth: string): boolean => {
    if (!dateOfBirth) return false;
    const [year, month, day] = dateOfBirth.split('-').map(Number);
    if (!year || !month || !day) return false;

    const birthDate = new Date(year, month - 1, day);
    if (Number.isNaN(birthDate.getTime())) return false;

    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDelta = today.getMonth() - birthDate.getMonth();
    if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < birthDate.getDate())) {
      age -= 1;
    }
    return age >= 21;
  };

  const createImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new window.Image();
      image.addEventListener('load', () => resolve(image));
      image.addEventListener('error', (error) => reject(error));
      image.src = url;
    });

  const getCroppedImageFile = async (
    imageSrc: string,
    pixelCrop: Area,
    filename: string
  ): Promise<File> => {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('Unable to prepare image editor');
    }

    canvas.width = pixelCrop.width;
    canvas.height = pixelCrop.height;

    context.drawImage(
      image,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      pixelCrop.width,
      pixelCrop.height
    );

    const blob: Blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => {
        if (!result) {
          reject(new Error('Failed to crop image'));
          return;
        }
        resolve(result);
      }, 'image/jpeg', 0.92);
    });

    return new File([blob], filename, { type: 'image/jpeg' });
  };

  const formatEnumValue = (value: any): string => {
    if (value === null || value === undefined || value === '') return 'N/A';
    if (typeof value !== 'string') return String(value);

    return value
      .split('_')
      .map(word => {
        if (!word) return '';
        // Special case for numbers to keep them as is (e.g., 50_100)
        if (/^\d+$/.test(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(' ');
  };


  const togglePref = (key: string) => {
    setExpandedPrefs(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const renderTags = (value: string | null, label: string, limit = 5) => {
    if (!value || value.trim() === '') return <p className="text-body-sm font-medium text-dark dark:text-white">Any</p>;

    const tags = value.split(',').map(t => t.trim()).filter(t => t && t.toUpperCase() !== 'ALL' && t.toUpperCase() !== 'ANY');
    if (tags.length === 0) return <p className="text-body-sm font-medium text-dark dark:text-white">Any</p>;


    const isExpanded = expandedPrefs[label];
    const displayTags = isExpanded ? tags : tags.slice(0, limit);

    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {displayTags.map((tag, idx) => (
            <span key={idx} className="inline-flex items-center rounded-md bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700 dark:bg-dark-2 dark:text-dark-6 border border-gray-200 dark:border-dark-3 shadow-sm hover:bg-gray-200 transition-colors">
              {formatEnumValue(tag)}
            </span>
          ))}
        </div>
        {tags.length > limit && (
          <button
            onClick={() => togglePref(label)}
            className="inline-flex items-center text-xs font-bold text-primary hover:text-primary-dark transition-colors bg-primary/10 px-2 py-1 rounded-md mt-1"
          >
            {isExpanded ? 'Show Less' : `+${tags.length - limit} More`}
          </button>
        )}
      </div>
    );
  };

  const fetchUserDetails = useCallback(async (showPageLoading = true) => {
    if (!userId) return;

    try {
      if (showPageLoading) setLoading(true);
      setError(null);

      const response = await userService.getUserDetails(userId);

      if (response.success && response.data) {
        setUser(response.data);
      } else {
        setError(response.message || 'User not found');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching user details');
    } finally {
      if (showPageLoading) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setError('Invalid user ID');
      setLoading(false);
      return;
    }

    fetchUserDetails();
  }, [userId, fetchUserDetails]);

  const handleApprove = async () => {
    if (!userId) return;

    setActionLoading(true);
    try {
      const response = await userService.approveUser(userId);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'User approved successfully',
          type: 'success',
        });
        setShowApproveModal(false);
        setTimeout(() => {
          fetchUserDetails();
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to approve user',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while approving user',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprovePhotos = async () => {
    if (!userId) return;

    setActionLoading(true);
    try {
      const response = await userService.approveUserPhotos(userId);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'Photos approved successfully',
          type: 'success',
        });
        setShowApprovePhotosModal(false);
        setTimeout(() => {
          fetchUserDetails();
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to approve photos',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while approving photos',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectPhotos = async () => {
    if (!userId || !rejectionReason.trim()) {
      setToast({
        open: true,
        message: 'Please provide a rejection reason',
        type: 'error',
      });
      return;
    }

    setActionLoading(true);
    try {
      const response = await userService.rejectUserPhotos(userId, rejectionReason);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'Photos rejected successfully',
          type: 'success',
        });
        setShowRejectPhotosModal(false);
        setRejectionReason('');
        setTimeout(() => {
          fetchUserDetails();
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to reject photos',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while rejecting photos',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!userId || !rejectionReason.trim()) {
      setToast({
        open: true,
        message: 'Please provide a rejection reason',
        type: 'error',
      });
      return;
    }

    setActionLoading(true);
    try {
      const response = await userService.rejectUser(userId, rejectionReason);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'User rejected successfully',
          type: 'success',
        });
        setShowRejectModal(false);
        setRejectionReason('');
        setTimeout(() => {
          fetchUserDetails();
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to reject user',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while rejecting user',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleMessageUser = async () => {
    if (!userId) return;

    setActionLoading(true);
    try {
      const response = await userService.startSupportConversation(userId);
      if (response.success && response.data?.conversation) {
        setToast({
          open: true,
          message: 'Redirecting to support chat...',
          type: 'success',
        });
        setTimeout(() => {
          if (response.data?.conversation?.id) {
            router.push(`/admin/chat-support?convId=${response.data.conversation.id}`);
          }
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to start chat',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while starting chat',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!userId) return;

    setActionLoading(true);
    try {
      const response = await userService.restoreUser(userId);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'User account restored successfully',
          type: 'success',
        });
        setTimeout(() => {
          fetchUserDetails();
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to restore user account',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while restoring user account',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnblock = async () => {
    if (!userId) return;

    setActionLoading(true);
    try {
      const response = await userService.unblockUser(userId);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'User account unblocked successfully',
          type: 'success',
        });
        setTimeout(() => {
          fetchUserDetails();
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to unblock user account',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while unblocking user account',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };



  const handleSuspend = async () => {
    if (!userId) return;

    setActionLoading(true);
    try {
      const response = await userService.suspendUser(userId);
      if (response.success) {
        setToast({
          open: true,
          message: 'User suspended successfully',
          type: 'success',
        });
        setTimeout(() => {
          fetchUserDetails();
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to suspend user',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while suspending user',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeletePhoto = async (photoId?: number) => {
    const idToDelete = typeof photoId === 'number' ? photoId : photoToDelete;
    if (!userId || idToDelete === null) return;

    setActionLoading(true);
    try {
      const response = await userService.deleteUserPhoto(userId, idToDelete);
      if (response.success) {
        setToast({
          open: true,
          message: 'Photo deleted successfully',
          type: 'success',
        });
        setShowDeletePhotoModal(false);
        setPhotoToDelete(null);
        fetchUserDetails();
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to delete photo',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while deleting photo',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const closeCropPrimaryModal = () => {
    if (cropSourceImage && cropSourceImage.startsWith('blob:')) {
      URL.revokeObjectURL(cropSourceImage);
    }
    setShowCropPrimaryModal(false);
    setCropSourceImage(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePickPrimaryForCrop = () => {
    fileInputRef.current?.click();
  };

  const handleCropFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setToast({
        open: true,
        message: 'Please select a valid image file',
        type: 'error',
      });
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setCropSourceImage(objectUrl);
    setShowCropPrimaryModal(true);
  };

  const handleSaveCroppedPrimaryPhoto = async () => {
    if (!userId || !cropSourceImage || !croppedAreaPixels) {
      setToast({
        open: true,
        message: 'Please select and crop an image first',
        type: 'error',
      });
      return;
    }

    setActionLoading(true);
    try {
      const croppedFile = await getCroppedImageFile(
        cropSourceImage,
        croppedAreaPixels,
        `primary-${userId}.jpg`
      );
      const response = await userService.replacePrimaryPhoto(userId, croppedFile);

      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'Primary photo updated successfully',
          type: 'success',
        });
        closeCropPrimaryModal();
        await fetchUserDetails();
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to update primary photo',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'Unable to crop and update primary photo',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };



  const handleSaveRemarks = async () => {
    if (!userId || !user) return;

    setActionLoading(true);
    try {
      const response = await userService.updateUserDetails(userId, {
        user: { admin_remarks: user.admin_remarks }
      });

      if (response.success) {
        setToast({
          open: true,
          message: 'Remarks saved successfully',
          type: 'success',
        });
        fetchUserDetails();
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to save remarks',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while saving remarks',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleIncreaseAttempts = async () => {
    if (!userId || overrideReason.trim().length < 5) {
      setToast({
        open: true,
        message: 'Reason for override must be at least 5 characters long',
        type: 'error',
      });
      return;
    }

    setActionLoading(true);
    try {
      const response = await userService.increaseVerificationAttempts(userId, incrementAmount, overrideReason);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'Verification attempts increased successfully',
          type: 'success',
        });
        setShowIncreaseAttemptsModal(false);
        setOverrideReason('');
        await fetchUserDetails();
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to increase attempts',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveKundli = async () => {
    if (!userId || !kundliForm.birth_date) {
      setToast({
        open: true,
        message: 'Birth Date is mandatory for Kundli',
        type: 'error',
      });
      return;
    }

    setActionLoading(true);
    try {
      const response = await userService.updateUserDetails(userId, {
        kundli: kundliForm
      });

      if (response.success) {
        setToast({
          open: true,
          message: 'Kundli details updated successfully',
          type: 'success',
        });
        setIsEditingKundli(false);
        await fetchUserDetails();
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to update Kundli',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while saving Kundli',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleBypass = (type: 'aadhaar' | 'selfie') => {
    if (!userId || !user) return;
    setVerificationType(type);
    setBypassError(null);
    if (type === 'aadhaar') {
      setAadhaarBypassProfile({
        full_name: user.profile?.full_name && user.profile.full_name !== 'N/A'
          ? user.profile.full_name
          : (user.full_name && user.full_name !== 'N/A' ? user.full_name : ''),
        date_of_birth: user.profile?.date_of_birth || '',
        gender: (['male', 'female', 'other'].includes(String(user.profile?.gender || user.gender || '').toLowerCase())
          ? String(user.profile?.gender || user.gender).toLowerCase()
          : 'male') as AadhaarBypassProfileInput['gender'],
      });
    }
    setShowBypassModal(true);
  };

  const confirmBypassAction = async () => {
    if (!userId || !verificationType) return;

    const type = verificationType;

    const normalizedProfile = type === 'aadhaar'
      ? {
        full_name: aadhaarBypassProfile.full_name.trim(),
        date_of_birth: aadhaarBypassProfile.date_of_birth,
        gender: aadhaarBypassProfile.gender,
      }
      : undefined;

    if (type === 'aadhaar' && (!normalizedProfile?.full_name || !normalizedProfile.date_of_birth || !normalizedProfile.gender)) {
      setBypassError('Full name, DOB, and gender are required for Aadhaar bypass.');
      return;
    }

    if (type === 'aadhaar' && !isAtLeast21(normalizedProfile?.date_of_birth || '')) {
      setBypassError('User must be at least 21 years old for Aadhaar bypass.');
      return;
    }

    setActionLoading(true);
    try {
      const response = await userService.bypassVerification(userId, type, normalizedProfile);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || `${type} verification bypassed successfully`,
          type: 'success',
        });
        setShowBypassModal(false);
        await fetchUserDetails(false);
      } else {
        setBypassError(response.message || 'Failed to bypass verification.');
      }
    } catch (err: any) {
      setBypassError(err.message || 'An error occurred while bypassing verification.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReset = (type: 'aadhaar' | 'selfie') => {
    if (!userId) return;
    setVerificationType(type);
    setShowResetModal(true);
  };

  const confirmResetAction = async () => {
    if (!userId || !verificationType) return;

    const type = verificationType;
    setShowResetModal(false);
    setActionLoading(true);
    try {
      const response = await userService.resetVerification(userId, type);
      if (response.success) {
        setToast({
          open: true,
          message: response.message || `${type} verification reset successfully`,
          type: 'success',
        });
        await fetchUserDetails(false);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to reset verification',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred',
        type: 'error',
      });
    }
  };

  const handleExtendValidity = async () => {
    if (!selectedSubId || !newEndDate) {
      setToast({
        open: true,
        message: 'Please select a new end date',
        type: 'error',
      });
      return;
    }

    setActionLoading(true);
    try {
      const sub = user?.subscriptions?.find(s => s.subscription_id === selectedSubId);
      const response = await subscriptionUsersService.updateSubscription(selectedSubId, {
        end_date: newEndDate,
        status: sub?.status // keep existing status
      });
      if (response.success) {
        setToast({
          open: true,
          message: response.message || 'Subscription validity updated successfully',
          type: 'success',
        });
        setShowExtendModal(false);
        setTimeout(() => {
          fetchUserDetails();
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to update subscription validity',
          type: 'error',
        });
      }
    } catch (err: any) {
      setToast({
        open: true,
        message: err.message || 'An error occurred while updating validity',
        type: 'error',
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Format date
  const formatDateX = (dateString: string | null, includeTime: boolean = true) => {
    if (!dateString) return 'Never';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;

    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    if (!includeTime) {
      // Use UTC methods for birth dates to avoid any timezone shifts
      const day = date.getUTCDate();
      const month = months[date.getUTCMonth()];
      const year = date.getUTCFullYear();
      return `${month} ${day}, ${year}`;
    }

    // For other dates, use local time formatting
    const day = date.getDate();
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 || 12;
    const mStr = minutes < 10 ? `0${minutes}` : minutes;

    return `${month} ${day}, ${year} at ${h12}:${mStr} ${ampm}`;
  };

  const isPendingSubscription = (subscription: Pick<UserSubscription, 'status'>): boolean =>
    subscription.status === 'pending_approval' || subscription.status === 'pending_subscription';

  const getSubscriptionAmountLabel = (subscription: Pick<UserSubscription, 'status'>): string =>
    subscription.status === 'active' || subscription.status === 'expired' ? 'Amount Paid' : 'Amount';

  const getSubscriptionCreatedAtLabel = (subscription: Pick<UserSubscription, 'status'>): string =>
    isPendingSubscription(subscription) || subscription.status === 'cancelled' ? 'Requested At' : 'Created At';

  const shouldShowSubscriptionCreatedAt = (subscription: UserSubscription): boolean =>
    !subscription.start_date || isPendingSubscription(subscription) || subscription.status === 'cancelled';

  const getSuccessfulPaymentDate = (subscription: UserSubscription): string | null => {
    const paymentStatus = subscription.payment_status?.toLowerCase();
    if (!['success', 'successful', 'paid', 'completed'].includes(paymentStatus || '')) return null;
    return subscription.payment_completed_at || null;
  };

  const getJourneyStatus = (user: User): string => {
    // Priority: Use pre-calculated backend bucket if available
    if (user.bucket) return user.bucket;

    // Fallback logic for consistency
    if (user.account_status === 'deleted') return 'deleted';
    if (user.account_status === 'suspended' || user.account_status === 'blocked') return 'suspended';
    if (user.account_status === 'rejected') return 'rejected';

    const hasPaidOrActiveSub = user.subscription_status === 'active' ||
      user.subscription_status === 'pending_approval' ||
      (user.subscriptions?.some(s => s.status === 'active' || s.status === 'pending_approval') ?? false);
    const hasExpiredSub = user.subscription_status === 'expired' ||
      (user.subscriptions?.some(s => s.status === 'expired') ?? false);

    // 1. Subscription expired, no active subscription
    if (hasExpiredSub && !hasPaidOrActiveSub) return 'subscription_expired';

    // 2. Approved but Photos Rejected
    if ((user.account_status === 'approved' || user.account_status === 'active') &&
      user.photo_review_status === 'rejected') {
      return 'rejected_photos';
    }

    // 3. Approved but Photos Pending
    if ((user.account_status === 'approved' || user.account_status === 'active') &&
      user.photo_review_status === 'pending') {
      return 'pending_photos';
    }

    // 4. Fully Approved / Active
    if (user.account_status === 'approved' || user.account_status === 'active') return 'active';

    // 5. Never paid / no subscription yet
    if (!hasPaidOrActiveSub && !hasExpiredSub) return 'pending_subscription';

    // 6. Onboarding Blockers
    if (user.profile_completed === 0) return 'pending_profile';

    const photoCount = user.photo_count || user.photos?.length || 0;
    if (photoCount < 1) return 'pending_profile';
    if (user.photo_review_status === 'rejected') return 'rejected_photos';

    if (user.onboarding_status) {
      const { preferences_completed, id_verified, mcq_completed, selfie_verified, aadhaar_verified } = user.onboarding_status;
      const hasName = (user.full_name && user.full_name !== 'N/A') || !!user.profile?.nickname || !!user.nickname;

      if (!preferences_completed || !id_verified || !mcq_completed || !selfie_verified || !aadhaar_verified || !hasName) {
        return 'pending_profile';
      }
    }

    // Default: ready for admin approval (Paid + Complete)
    return 'pending_approval';
  };

  // Get status badge
  const getStatusBadge = (user: User) => {
    const journeyStatus = getJourneyStatus(user);
    const statusMap: Record<string, { label: string; className: string }> = {
      'pending_subscription': { label: 'Pending Subscription', className: 'bg-orange-light-5 text-orange border border-orange-200' },
      'pending_profile': { label: 'Pending Profile', className: 'bg-blue-light-4 text-blue border border-blue-200' },
      'pending_approval': { label: 'Pending Approval', className: 'bg-yellow-light-4 text-yellow-dark border border-yellow-200' },
      'pending_photos': { label: 'Pending Photos', className: 'bg-blue-light-4 text-blue border border-blue-200' },
      'rejected_photos': { label: 'Rejected Photos', className: 'bg-red-light-5 text-red border border-red-200' },
      'active': { label: 'Active', className: 'bg-green-light-7 text-green border border-green-200' },
      'approved': { label: 'Approved', className: 'bg-blue-100 text-blue-700 border border-blue-200' },
      'rejected': { label: 'Rejected', className: 'bg-red-light-5 text-red border border-red-200' },
      'suspended': { label: 'Suspended', className: 'bg-orange-light-5 text-orange border border-orange-200' },
      'blocked': { label: 'Blocked', className: 'bg-red-light-5 text-red border border-red-200' },
      'deleted': { label: 'Deleted', className: 'bg-red-light-5 text-red border border-red-200' },
      'inactive': { label: 'Inactive', className: 'bg-gray-2 text-dark-4 border border-gray-3' },
      'subscription_expired': { label: 'Expired', className: 'bg-gray-2 text-dark-5 border border-gray-3' },
    };

    const statusInfo = statusMap[journeyStatus] || statusMap[user.account_status] || { label: user.account_status, className: 'bg-gray-2 text-dark-4' };

    return (
      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusInfo.className}`}>
        {statusInfo.label}
      </span>
    );
  };

  // Get subscription badge
  const getSubscriptionBadge = (status: string | null) => {
    if (!status || status === 'No Subscription' || status === 'none') {
      return (
        <span className="inline-flex rounded-full bg-gray-2 px-3 py-1 text-xs font-medium text-dark-4 border border-gray-3">
          No Subscription
        </span>
      );
    }

    const statusMap: Record<string, { label: string; className: string }> = {
      'active': { label: 'Active', className: 'bg-green-light-7 text-green border border-green-200' },
      'expired': { label: 'Expired', className: 'bg-red-light-5 text-red border border-red-200' },
      'pending_approval': { label: 'Pending Approval', className: 'bg-yellow-light-4 text-yellow-dark border border-yellow-200' },
      'cancelled': { label: 'Cancelled', className: 'bg-gray-2 text-dark-4 border border-gray-3' },
      'pending': { label: 'Pending', className: 'bg-orange-light-5 text-orange border border-orange-200' },
    };

    const statusInfo = statusMap[status.toLowerCase()] || { label: status, className: 'bg-gray-2 text-dark-4' };

    return (
      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusInfo.className}`}>
        {statusInfo.label}
      </span>
    );
  };

  // Get primary photo
  const getPrimaryPhoto = () => {
    if (!user?.photos || user.photos.length === 0) return null;
    const primary = user.photos.find(p => p.is_primary === 1);
    return primary || user.photos[0];
  };

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <Breadcrumb pageName="User Details" />
          <Link
            href={fromTab ? `/admin/users?tab=${fromTab}` : "/admin/users"}
            className="rounded-lg border border-stroke bg-white px-4 py-2.5 text-dark font-medium hover:bg-gray-2 dark:border-dark-3 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-2 transition"
          >
            ← Back to Users
          </Link>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            <p className="mt-4 text-dark-5">Loading user details...</p>
          </div>
        </div>
      </>
    );
  }

  if (error || !user) {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <Breadcrumb pageName="User Details" />
          <Link
            href={fromTab ? `/admin/users?tab=${fromTab}` : "/admin/users"}
            className="rounded-lg border border-stroke bg-white px-4 py-2.5 text-dark font-medium hover:bg-gray-2 dark:border-dark-3 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-2 transition"
          >
            ← Back to Users
          </Link>
        </div>
        <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-800">
          <p className="text-sm text-red-600 dark:text-red-400">{error || 'User not found'}</p>
        </div>
      </>
    );
  }

  const primaryPhoto = getPrimaryPhoto();



  // Tabs configuration
  const tabs: { id: TabType; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'profile', label: 'Profile' },
    { id: 'photos', label: 'Photos', count: user.photos?.length || 0 },
    { id: 'documents', label: 'Documents', count: user.documents?.length || 0 },
    { id: 'verifications', label: 'Verifications' },
    { id: 'kundli', label: 'Kundli', count: user.kundli ? 1 : 0 },
    { id: 'preferences', label: 'Preferences' },
    { id: 'subscriptions', label: 'Subscriptions', count: user.subscriptions?.length || 0 },
  ];

  const journeyStatus = getJourneyStatus(user);

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <Breadcrumb pageName="👤 User Details" />
        <button
          onClick={() => router.back()}
          className="rounded-lg border border-stroke bg-white px-4 py-2.5 text-dark font-medium hover:bg-gray-2 dark:border-dark-3 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-2 transition flex items-center gap-2"
        >
          ← Back to Users
        </button>
      </div>

      {/* User Header Card */}
      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card mb-6">
        <div className="p-6">
          <div className="flex items-start gap-6">
            {primaryPhoto ? (
              <div className="relative h-24 w-24 flex-shrink-0 rounded-full overflow-hidden border-2 border-primary cursor-pointer hover:opacity-90 transition" onClick={() => setPreviewImage(primaryPhoto.photo_url)}>
                <Image
                  src={primaryPhoto.photo_url}
                  alt={user.full_name || 'User'}
                  fill
                  className="object-cover"
                  unoptimized
                />
              </div>

            ) : (
              <div className="h-24 w-24 flex-shrink-0 rounded-full bg-gray-2 dark:bg-dark-2 flex items-center justify-center border-2 border-primary">
                <span className="text-2xl text-dark-4 dark:text-dark-6">
                  {user.full_name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                </span>
              </div>
            )}
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h2 className="text-heading-4 font-bold text-dark dark:text-white">
                  {user.full_name || user.profile?.full_name || user.email}
                </h2>
                {getStatusBadge(user)}
              </div>
              <p className="text-body-sm text-dark-4 dark:text-dark-6 mb-1">
                {user.email} • {user.mobile_number}
              </p>
              {user.city && (
                <p className="text-body-sm text-dark-4 dark:text-dark-6">
                  📍 {user.city}
                </p>
              )}
              {user.account_status === 'deleted' && (
                <div className="mt-4 p-4 rounded-lg bg-red-light-5 border border-red-200 dark:bg-red/10 dark:border-red/20">
                  <p className="text-sm font-bold text-red">Account Deleted</p>
                  <p className="text-sm text-dark-3 dark:text-dark-6">Reason: {user.deletion_reason || 'No reason provided'}</p>
                  <p className="text-xs text-dark-4 dark:text-dark-7 mt-1">Deleted on: {user.deleted_at ? formatDateX(user.deleted_at) : 'N/A'}</p>
                </div>
              )}
              {user.account_status === 'rejected' && (
                <div className="mt-4 p-4 rounded-lg bg-red-light-5 border border-red-200 dark:bg-red/10 dark:border-red/20">
                  <p className="text-sm font-bold text-red uppercase tracking-wider">Account Rejected by Admin</p>
                  <p className="text-sm text-dark-3 dark:text-dark-6 mt-1">Rejection Reason: <span className="font-semibold italic">"{user.rejection_reason || 'No reason provided'}"</span></p>
                  <p className="text-xs text-dark-4 dark:text-dark-7 mt-2">To reactivate this user, use the "Approve" button if you want to manually override the rejection.</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {canEditUsers && (
                <div className="flex gap-2">
                  <Link
                    href={`/admin/users/${userId}/edit${fromTab ? `?tab=${fromTab}` : ''}`}
                    className="rounded-lg border border-stroke bg-white px-4 py-2 text-sm font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:bg-dark-2 dark:text-white transition"
                  >
                    Edit Profile
                  </Link>
                  <Link
                    href={`/admin/matches/manual/manage/${userId}`}
                    className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-black text-white hover:bg-orange-600 transition shadow-md flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                    Match Maker
                  </Link>
                </div>
              )}

              {canManageChatSupport && (
                <button
                  onClick={handleMessageUser}
                  disabled={actionLoading}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition disabled:opacity-50 flex items-center gap-2"
                >
                  {actionLoading ? '...' : (
                    <>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                      </svg>
                      Message User
                    </>
                  )}
                </button>
              )}

              {(canApproveUsers || canRejectUsers) && (journeyStatus === 'pending_approval' || user.account_status === 'rejected') && (
                <>
                  {canApproveUsers && (
                    <button
                      onClick={() => setShowApproveModal(true)}
                      className="rounded-lg bg-green px-4 py-2 text-sm font-medium text-white hover:bg-green-dark transition"
                    >
                      {user.account_status === 'rejected' ? 'Re-verify & Approve' : 'Approve'}
                    </button>
                  )}
                  {canRejectUsers && user.account_status !== 'rejected' && (
                    <button
                      onClick={() => setShowRejectModal(true)}
                      className="rounded-lg bg-red px-4 py-2 text-sm font-medium text-white hover:bg-red-dark transition"
                    >
                      Reject
                    </button>
                  )}
                </>
              )}

              {(canApprovePhotos || canRejectPhotos || canSuspendUsers) && (user.account_status === 'approved' || user.account_status === 'active') && (
                <>
                  {user.photo_review_status === 'pending' && (canApprovePhotos || canRejectPhotos) && (
                    <>
                      {canApprovePhotos && (
                        <button
                          onClick={() => setShowApprovePhotosModal(true)}
                          className="rounded-lg bg-green px-4 py-2 text-sm font-medium text-white hover:bg-green-dark transition"
                        >
                          Approve Photos
                        </button>
                      )}
                      {canRejectPhotos && (
                        <button
                          onClick={() => setShowRejectPhotosModal(true)}
                          className="rounded-lg bg-red px-4 py-2 text-sm font-medium text-white hover:bg-red-dark transition"
                        >
                          Reject Photos
                        </button>
                      )}
                    </>
                  )}
                  {canSuspendUsers && (
                    <button
                      onClick={handleSuspend}
                      disabled={actionLoading}
                      className="rounded-lg bg-orange-light-5 px-4 py-2 text-sm font-medium text-orange hover:bg-orange-light-4 transition disabled:opacity-50"
                    >
                      {actionLoading ? '...' : 'Suspend'}
                    </button>
                  )}
                </>
              )}

              {canSuspendUsers && user.account_status === 'suspended' && (
                <button
                  onClick={handleUnblock}
                  disabled={actionLoading}
                  className="rounded-lg bg-green px-4 py-2 text-sm font-medium text-white hover:bg-green-dark transition disabled:opacity-50"
                >
                  {actionLoading ? '...' : 'Activate Account'}
                </button>
              )}

              {canRestoreUsers && user.account_status === 'deleted' && (
                <button
                  onClick={handleRestore}
                  disabled={actionLoading}
                  className="rounded-lg bg-green px-4 py-2 text-sm font-medium text-white hover:bg-green-dark transition disabled:opacity-50"
                >
                  {actionLoading ? '...' : 'Restore Account'}
                </button>
              )}

              {canRestoreUsers && user.account_status === 'inactive' && (
                <button
                  onClick={handleRestore}
                  disabled={actionLoading}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {actionLoading ? '...' : 'Restore'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>



      {/* Tabs Container */}
      <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
        {/* Tabs */}
        <div className="border-b border-stroke dark:border-dark-3">
          <div className="flex flex-wrap gap-2 p-4 sm:p-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${activeTab === tab.id
                  ? 'bg-primary text-white'
                  : 'bg-gray-2 text-dark-4 hover:bg-gray-3 dark:bg-dark-2 dark:text-dark-6 dark:hover:bg-dark-3'
                  }`}
              >
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${activeTab === tab.id ? 'bg-white/20' : 'bg-dark-4/20'
                    }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-4 sm:p-6">
          {/* Overview Tab */}
          {
            activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Content */}
                <div className="lg:col-span-2 space-y-6">


                  {/* Onboarding Journey */}
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card overflow-hidden">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 bg-gray-50 dark:bg-dark-2">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white flex items-center gap-2">
                        🏁 Journey Timeline
                        {user.onboarding_status?.current_stage && (
                          <span className="ml-auto rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary border border-primary/20">
                            Status: {user.onboarding_status.current_stage}
                          </span>
                        )}
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="relative flex items-center justify-between">
                        {/* Horizontal Line Background */}
                        <div className="absolute left-0 top-1/2 h-0.5 w-full -translate-y-1/2 bg-gray-2 dark:bg-dark-3 z-0" />

                        {[
                          { key: 'profile_completed', label: 'Profile', match: 'Profile' },
                          { key: 'photos_uploaded', label: 'Photos', match: 'Photos' },
                          { key: 'preferences_completed', label: 'Prefs', match: 'Preferences' },
                          { key: 'kundli_completed', label: 'Kundli', match: 'Kundli' },
                          { key: 'mcq_completed', label: 'MCQ', match: 'MCQ' },
                          { key: 'aadhaar_verified', label: 'Aadhaar', match: 'Aadhaar' },
                          { key: 'selfie_verified', label: 'Selfie', match: 'Selfie' }
                        ].map((step, idx) => {
                          const isDone = user.onboarding_status?.[step.key as keyof typeof user.onboarding_status];
                          const isCurrent = user.onboarding_status?.current_stage?.includes(step.match);

                          return (
                            <div key={idx} className="relative z-10 flex flex-col items-center group">
                              <div className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all duration-300 ${isDone
                                ? 'bg-green border-green text-white shadow-lg'
                                : isCurrent
                                  ? 'bg-white border-primary text-primary animate-pulse dark:bg-dark-2 shadow-md'
                                  : 'bg-white border-gray-3 text-dark-4 dark:bg-dark-2 dark:border-dark-3'
                                }`}>
                                {isDone ? (
                                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                  </svg>
                                ) : (
                                  <span className="text-xs font-bold">{idx + 1}</span>
                                )}
                              </div>
                              <span className={`mt-2 text-[10px] font-bold uppercase tracking-tighter ${isDone ? 'text-green' : isCurrent ? 'text-primary' : 'text-dark-4 dark:text-dark-6'
                                }`}>
                                {step.label}
                              </span>

                              {/* Hover Tooltip */}
                              <div className="absolute -top-8 left-1/2 -translate-x-1/2 rounded bg-dark px-2 py-1 text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-20">
                                {isDone ? 'Completed' : isCurrent ? 'In Progress' : 'Pending'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Basic Information */}
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        Basic Information
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Full Name
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.full_name || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Nick Name
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.profile?.nickname || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Email Address
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.email}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Mobile Number
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.mobile_number || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Gender
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {formatEnumValue(user.gender)}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Age
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.age || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            City
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.city || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Locality
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.profile?.locality || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Home Town
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.profile?.home_town || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Account Status
                          </label>
                          <div className="mt-1">
                            {getStatusBadge(user)}
                          </div>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Subscription Status
                          </label>
                          <div className="mt-1">
                            {getSubscriptionBadge(user.subscription_status)}
                          </div>
                        </div>

                        {user.subscriptions?.some(s => s.status === 'active') && (
                          <div>
                            <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                              Active Transaction ID
                            </label>
                            <p className="text-body-sm font-mono font-bold text-primary dark:text-primary-light">
                              {user.subscriptions.find(s => s.status === 'active')?.transaction_id || 'N/A'}
                            </p>
                            <p className="text-[10px] text-dark-5 mt-1 font-medium">Use this ID for Razorpay tracking</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Lifestyle & Family Summary */}
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card mb-6">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 bg-primary/5">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white flex items-center gap-2">
                        🏠 Lifestyle & Family
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Family Type
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.profile?.family_type || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Family Values
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.profile?.family_values || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Diet Preference
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.profile?.diet ? formatEnumValue(user.profile.diet) : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Smoking
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.profile?.smoking ? formatEnumValue(user.profile.smoking) : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Drinking
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.profile?.drinking ? formatEnumValue(user.profile.drinking) : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Pet Friendly
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.profile?.pet_friendly || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Energy Style
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.profile?.energy_style ? formatEnumValue(user.profile.energy_style) : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Lives with Family
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.profile?.lives_with_family ? formatEnumValue(user.profile.lives_with_family) : 'N/A'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 pt-4 border-t border-stroke dark:border-dark-3 flex justify-end">
                        <button
                          onClick={() => setActiveTab('profile')}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          View Full Profile →
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Partner Preferences Summary */}
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card mb-6">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 bg-primary/5">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white flex items-center gap-2">
                        💞 Partner Preferences Summary
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Location (Countries)
                          </label>
                          <div className="flex flex-wrap gap-1">
                            {user.preferences?.preferred_countries && user.preferences.preferred_countries.trim() !== '' ?
                              user.preferences.preferred_countries.split(',').map((c, i) => (
                                <span key={i} className="bg-primary/10 text-primary text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">
                                  {c.trim()}
                                </span>
                              )) : <span className="text-body-sm font-medium text-dark dark:text-white">Any</span>}
                          </div>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Location (States)
                          </label>
                          <div className="flex flex-wrap gap-1">
                            {user.preferences?.preferred_states && user.preferences.preferred_states.trim() !== '' ?
                              user.preferences.preferred_states.split(',').map((s, i) => (
                                <span key={i} className="bg-primary/10 text-primary text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">
                                  {s.trim()}
                                </span>
                              )) : <span className="text-body-sm font-medium text-dark dark:text-white">Any</span>}
                          </div>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Looking For
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.preferences?.preferred_gender || 'Any'} ({user.preferences?.min_age || '21'} - {user.preferences?.max_age || '70'} years)
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Diet Preference
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.preferences?.preferred_diet || 'Any'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Smoking/Drinking
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            S: {user.preferences?.preferred_smoking || 'Any'} / D: {user.preferences?.preferred_drinking || 'Any'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 pt-4 border-t border-stroke dark:border-dark-3 flex justify-end">
                        <button
                          onClick={() => setActiveTab('preferences')}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          View All Preferences →
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Admin Remarks Section */}
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card mb-6">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 bg-primary/5">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white flex items-center gap-2">
                        📝 Admin Remarks (Internal)
                      </h3>
                    </div>
                    <div className="p-6">
                      <textarea
                        value={user.admin_remarks || ''}
                        onChange={(e) => setUser({ ...user, admin_remarks: e.target.value })}
                        disabled={!canEditUsers}
                        placeholder={canEditUsers ? "Add internal notes about this user (only visible to admins)..." : "No internal remarks provided."}
                        className="w-full rounded-lg border-[1.5px] border-stroke bg-transparent px-5 py-3 text-dark outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-dark-3 dark:bg-gray-dark dark:text-white dark:focus:border-primary"
                        rows={4}
                      />
                      {canEditUsers && (
                        <div className="mt-4 flex justify-end">
                          <button
                            onClick={handleSaveRemarks}
                            disabled={actionLoading}
                            className="rounded-lg bg-primary px-6 py-2 text-sm font-medium text-white hover:bg-opacity-90 transition disabled:opacity-50"
                          >
                            {actionLoading ? 'Saving...' : 'Save Remarks'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rejection Reason (if rejected) */}
                  {user.account_status === 'rejected' && user.rejection_reason && (
                    <div className="rounded-[10px] border border-red-200 bg-red-50 shadow-1 dark:border-red-800 dark:bg-red-900/20 dark:shadow-card">
                      <div className="border-b border-red-200 px-6 py-4 dark:border-red-800">
                        <h3 className="text-heading-6 font-bold text-red">
                          Rejection Reason
                        </h3>
                      </div>
                      <div className="p-6">
                        <p className="text-body-sm text-red-600 dark:text-red-400">
                          {user.rejection_reason}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Sidebar */}
                <div className="space-y-6">
                  {/* Account Details */}
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        Account Details
                      </h3>
                    </div>
                    <div className="p-6 space-y-4">

                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Account Created
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatDateX(user.created_at)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Last Login
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatDateX(user.last_login)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Login Count
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.login_count}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Failed Login Attempts
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.failed_login_attempts}
                        </p>
                      </div>
                      <div className="pt-4 border-t border-stroke dark:border-dark-3">
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-body-sm font-bold text-dark dark:text-white">
                            🛡️ Verification Attempts
                          </label>
                          {canEditUsers && (
                            <button
                              onClick={() => setShowIncreaseAttemptsModal(true)}
                              className="text-[10px] font-bold uppercase text-primary hover:underline"
                            >
                              Add More
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="rounded-lg bg-gray-2 dark:bg-dark-2 p-2">
                            <p className="text-[10px] text-dark-4 dark:text-dark-6 uppercase font-bold">Current</p>
                            <p className="text-sm font-bold text-dark dark:text-white">{user.verification_attempts || 0}</p>
                          </div>
                          <div className="rounded-lg bg-gray-2 dark:bg-dark-2 p-2">
                            <p className="text-[10px] text-dark-4 dark:text-dark-6 uppercase font-bold">Max Limit</p>
                            <p className="text-sm font-bold text-dark dark:text-white">{user.max_verification_attempts || 5}</p>
                          </div>
                        </div>
                        {user.verification_locked_until && new Date(user.verification_locked_until) > new Date() && (
                          <div className="mt-2 p-2 rounded bg-red/10 border border-red/20 text-center">
                            <p className="text-[10px] font-bold text-red uppercase">Locked until</p>
                            <p className="text-xs font-medium text-red">{formatDateX(user.verification_locked_until)}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Profile Completion Status */}
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        Profile Completion
                      </h3>
                    </div>
                    <div className="p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-body-sm text-dark dark:text-white">Profile Completed</span>
                        <span className={`text-body-sm font-medium ${user.profile_completed ? 'text-green' : 'text-red'}`}>
                          {user.profile_completed ? 'Yes' : 'No'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-body-sm text-dark dark:text-white">Preferences Completed</span>
                        <span className={`text-body-sm font-medium ${user.preferences_completed ? 'text-green' : 'text-red'}`}>
                          {user.preferences_completed ? 'Yes' : 'No'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-body-sm text-dark dark:text-white">Birth Details Completed</span>
                        <span className={`text-body-sm font-medium ${user.birth_details_completed ? 'text-green' : 'text-red'}`}>
                          {user.birth_details_completed ? 'Yes' : 'No'}
                        </span>
                      </div>
                      {user.photo_count !== undefined && (
                        <div className="flex items-center justify-between">
                          <span className="text-body-sm text-dark dark:text-white">Photos Uploaded</span>
                          <span className="text-body-sm font-medium text-dark dark:text-white">
                            {user.photo_count}
                          </span>
                        </div>
                      )}
                      {user.document_count !== undefined && (
                        <div className="flex items-center justify-between">
                          <span className="text-body-sm text-dark dark:text-white">Documents Submitted</span>
                          <span className="text-body-sm font-medium text-dark dark:text-white">
                            {user.document_count}
                          </span>
                        </div>
                      )}
                      {user.kundli_count !== undefined && (
                        <div className="flex items-center justify-between">
                          <span className="text-body-sm text-dark dark:text-white">Kundli Data Filled</span>
                          <span className={`text-body-sm font-medium ${user.kundli_count > 0 ? 'text-green' : 'text-red'}`}>
                            {user.kundli_count > 0 ? 'Yes' : 'No'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Verification Bypass */}
                  {canEditUsers && (
                    <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                      <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 flex justify-between items-center bg-primary/5">
                        <h3 className="text-body-sm font-bold text-dark dark:text-white flex items-center gap-2">
                          ⚡ Quick Bypass
                        </h3>
                        <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded font-bold uppercase">
                          Admin
                        </span>
                      </div>
                      <div className="p-6 space-y-4">
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center gap-2">
                            <button
                              disabled={actionLoading || user.onboarding_status?.aadhaar_verified}
                              onClick={() => handleBypass('aadhaar')}
                              className={`flex-1 flex items-center justify-between rounded-lg px-4 py-2.5 text-sm font-bold transition-all
                                ${user.onboarding_status?.aadhaar_verified
                                  ? 'bg-green/10 text-green border border-green/20'
                                  : 'bg-primary text-white hover:bg-opacity-90 shadow-md active:scale-95'}
                                disabled:opacity-70`}
                            >
                              <span>Aadhaar Step</span>
                              <span>{user.onboarding_status?.aadhaar_verified ? '✅ Verified' : 'Bypass ➔'}</span>
                            </button>
                            {user.onboarding_status?.aadhaar_verified && (
                              <button
                                onClick={() => handleReset('aadhaar')}
                                className="px-3 py-2.5 rounded-lg bg-red/10 text-red hover:bg-red/20 transition-colors text-xs font-bold uppercase"
                                title="Reset Aadhaar"
                              >
                                Reset
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              disabled={actionLoading || user.onboarding_status?.selfie_verified}
                              onClick={() => handleBypass('selfie')}
                              className={`flex-1 flex items-center justify-between rounded-lg px-4 py-2.5 text-sm font-bold transition-all
                                ${user.onboarding_status?.selfie_verified
                                  ? 'bg-green/10 text-green border border-green/20'
                                  : 'bg-dark text-white hover:bg-opacity-90 shadow-md active:scale-95 dark:bg-dark-2'}
                                disabled:opacity-70`}
                            >
                              <span>Selfie Step</span>
                              <span>{user.onboarding_status?.selfie_verified ? '✅ Verified' : 'Bypass ➔'}</span>
                            </button>
                            {user.onboarding_status?.selfie_verified && (
                              <button
                                onClick={() => handleReset('selfie')}
                                className="px-3 py-2.5 rounded-lg bg-red/10 text-red hover:bg-red/20 transition-colors text-xs font-bold uppercase"
                                title="Reset Selfie"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Additional Info */}
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        Additional Information
                      </h3>
                    </div>
                    <div className="p-6 space-y-4">

                      {user.approved_by && (
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Approved By
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            Admin #{user.approved_by}
                          </p>
                          {user.approved_at && (
                            <p className="text-xs text-dark-4 dark:text-dark-6 mt-1">
                              {formatDateX(user.approved_at)}
                            </p>
                          )}
                        </div>
                      )}
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Last Updated
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatDateX(user.updated_at)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          }

          {/* Profile Tab */}
          {
            activeTab === 'profile' && user.profile && (
              <div className="space-y-6">
                {/* Profile Information */}
                <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                  <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                    <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                      Profile Information
                    </h3>
                  </div>
                  <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Full Name
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.full_name || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Date of Birth
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.date_of_birth ? formatDateX(user.profile.date_of_birth, false) : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Gender
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {formatEnumValue(user.profile.gender)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Marital Status
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {user.profile.marital_status?.replace('_', ' ') || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Height
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.height_cm ? `${user.profile.height_cm} cm` : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Weight
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.weight_kg ? `${user.profile.weight_kg} kg` : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Body Type
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {user.profile.body_type || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Complexion
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {user.profile.complexion || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Physical Disabilities
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.physical_disabilities)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Chronic Illness
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.chronic_illness)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Address
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.address || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          City
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.city || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Locality
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.locality || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Home Town
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.home_town || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          State
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.state || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Country
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.country || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Pincode
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.pincode || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Highest Education
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.highest_education)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Education Details
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.education_details)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Profession
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.profession)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Occupation Details
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.occupation_details)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Annual Income
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.annual_income ? `${formatEnumValue(user.profile.annual_income)} LPA` : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Religion
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.religion)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Community
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.community)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Caste
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.caste)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Sub Caste
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.sub_caste)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Gotra
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.gotra || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Mother Tongue
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {formatEnumValue(user.profile.mother_tongue)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Diet
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {formatEnumValue(user.profile.diet)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Smoking
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {formatEnumValue(user.profile.smoking)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Drinking
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {formatEnumValue(user.profile.drinking)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Energy Style
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {formatEnumValue(user.profile.energy_style)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Permanent Tattoo
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {formatEnumValue(user.profile.has_permanent_tattoo)}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Pet Friendly
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {user.profile.pet_friendly || 'N/A'}
                        </p>
                      </div>
                      {user.profile.about_me && (
                        <div className="md:col-span-2">
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            About Me
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.profile.about_me}
                          </p>
                        </div>
                      )}
                      {user.profile.hobbies && (
                        <div className="md:col-span-2">
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Hobbies
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.profile.hobbies}
                          </p>
                        </div>
                      )}
                      {user.profile.interests && (
                        <div className="md:col-span-2">
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Interests
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.profile.interests}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Family Information */}
                <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                  <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                    <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                      Family Information
                    </h3>
                  </div>
                  <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Father&apos;s Name
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.father_name || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Father&apos;s Occupation
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.father_occupation || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Mother&apos;s Name
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.mother_name || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Mother&apos;s Occupation
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.mother_occupation || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Siblings
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white">
                          {user.profile.siblings !== undefined ? user.profile.siblings : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Family Type
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {user.profile.family_type || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Family Values
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {user.profile.family_values || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                          Lives with Family
                        </label>
                        <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                          {user.profile.lives_with_family ? formatEnumValue(user.profile.lives_with_family) : 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          }

          {/* Photos Tab */}
          {
            activeTab === 'photos' && (
              <PhotoManager
                photos={user.photos || []}
                userName={user.profile?.full_name || user.email}
                canDeletePhotos={canDeletePhotos}
                canUploadPhotos={canEditUsers}
                canEditPhotos={canEditUsers}
                onApprove={handleApprovePhotos}
                onReject={(photoId, reason) => {
                  setRejectionReason(reason);
                  handleRejectPhotos();
                }}
                onPhotoUpdate={(photoId: number, newImageUrl: string) => {
                  // Refresh user data to show updated photo
                  fetchUserDetails();
                }}
                onPhotoDelete={(photoId: number) => {
                  setPhotoToDelete(photoId);
                  setShowDeletePhotoModal(true);
                }}
                onSetPrimary={async (photoId: number) => {
                  try {
                    const response = await userService.setPrimaryPhoto(userId!, photoId);
                    if (response.success) {
                      fetchUserDetails();
                    }
                  } catch (error) {
                    console.error('Error setting primary photo:', error);
                  }
                }}
                onPhotoUpload={async (file: File) => {
                  try {
                    const response = await userService.uploadUserPhoto(user.user_id, file);

                    if (response.success) {
                      setToast({
                        open: true,
                        message: 'Photo uploaded successfully',
                        type: 'success',
                      });
                      fetchUserDetails(); // Refresh user data
                    } else {
                      setToast({
                        open: true,
                        message: response.message || 'Failed to upload photo',
                        type: 'error',
                      });
                    }
                  } catch (error: any) {
                    console.error('Error uploading photo:', error);
                    setToast({
                      open: true,
                      message: error.message || 'An error occurred during upload',
                      type: 'error',
                    });
                  }
                }}
                onPhotoReplace={async (photoId: number, file: File) => {
                  try {
                    setActionLoading(true);
                    const response = await userService.replaceUserPhoto(user.user_id, photoId, file);

                    if (response.success) {
                      setToast({
                        open: true,
                        message: 'Photo replaced successfully',
                        type: 'success',
                      });
                      fetchUserDetails();
                    } else {
                      setToast({
                        open: true,
                        message: response.message || 'Failed to replace photo',
                        type: 'error',
                      });
                    }
                  } catch (error: any) {
                    console.error('Error replacing photo:', error);
                    setToast({
                      open: true,
                      message: error.message || 'An error occurred during photo replacement',
                      type: 'error',
                    });
                  } finally {
                    setActionLoading(false);
                  }
                }}
              />
            )
          }

          {/* Documents Tab */}
          {
            activeTab === 'documents' && (
              <div>
                {user.documents && user.documents.length > 0 ? (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        Documents ({user.documents.length})
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="space-y-4">
                        {user.documents.map((doc) => (
                          <div key={doc.document_id} className="rounded-lg border border-stroke dark:border-dark-3 p-4">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="text-body-sm font-medium text-dark dark:text-white capitalize">
                                    {doc.document_type}
                                  </span>
                                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${doc.verification_status === 'verified' || doc.verification_status === 'approved'
                                    ? 'bg-blue-100 text-blue-700 border border-blue-200'
                                    : doc.verification_status === 'rejected'
                                      ? 'bg-red-light-5 text-red'
                                      : 'bg-yellow-light-4 text-yellow-dark'
                                    }`}>
                                    {doc.verification_status}
                                  </span>
                                </div>
                                <p className="text-body-sm text-dark-4 dark:text-dark-6 mb-1">
                                  Document Number: {doc.document_number}
                                </p>
                                <p className="text-body-sm text-dark-4 dark:text-dark-6">
                                  Uploaded: {formatDateX(doc.uploaded_at)}
                                </p>
                                {doc.rejection_reason && (
                                  <p className="text-body-sm text-red mt-2">
                                    Rejection Reason: {doc.rejection_reason}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card p-12 text-center">
                    <p className="text-body-sm text-dark-4 dark:text-dark-6">
                      No documents submitted yet
                    </p>
                  </div>
                )}
              </div>
            )
          }

          {/* Verifications Tab */}
          {
            activeTab === 'verifications' && (
              <div className="space-y-6">
                {/* ID Verification Status Header */}
                <div className={`p-5 rounded-xl flex items-center gap-5 ${user.is_id_verified
                  ? 'bg-green-light-7 border border-green-200 dark:bg-green/10 dark:border-green/20'
                  : 'bg-orange-light-5 border border-orange-200 dark:bg-orange/10 dark:border-orange/20'}`}>
                  <div className={`h-14 w-14 rounded-full flex items-center justify-center text-2xl ${user.is_id_verified ? 'bg-green text-white shadow-lg' : 'bg-orange text-white shadow-lg'}`}>
                    {user.is_id_verified ? '✓' : '!'}
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-dark dark:text-white">
                      Identity Verification: {user.is_id_verified ? <span className="text-green">VERIFIED</span> : <span className="text-orange">PENDING</span>}
                    </h4>
                    <p className="text-body-sm text-dark-4 dark:text-dark-6">
                      {user.is_id_verified
                        ? 'The user has successfully matched their live selfie with their Aadhaar records.'
                        : 'This user has not yet completed the full identity verification journey.'}
                    </p>
                  </div>
                </div>

                {/* Verification Steps Grid - Multi-Attempt Support */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {user.documents?.filter(d => ['selfie', 'aadhaar_face'].includes(d.document_type))
                    .sort((a, b) => new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime())
                    .map((doc, index) => (
                      <div key={doc.document_id} className={`rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark p-5 relative overflow-hidden ${index === 0 ? 'ring-2 ring-primary ring-opacity-30' : ''}`}>
                        {index === 0 && (
                          <div className="absolute -right-8 top-4 rotate-45 bg-primary px-10 py-1 text-[10px] font-bold text-white shadow-sm">
                            LATEST
                          </div>
                        )}
                        <div className="flex items-center justify-between mb-4">
                          <h5 className="font-bold text-dark dark:text-white capitalize">
                            {doc.document_type.replace('_', ' ')}
                          </h5>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${doc.verification_status === 'approved' ? 'bg-green/10 text-green border border-green/20' :
                            doc.verification_status === 'rejected' ? 'bg-red/10 text-red border border-red/20' :
                              'bg-yellow/10 text-yellow-dark border border-yellow/20'
                            }`}>
                            {doc.verification_status.toUpperCase()}
                          </span>
                        </div>

                        <div className="relative aspect-[3/4] w-full bg-gray-2 dark:bg-dark-2 rounded-lg overflow-hidden border border-stroke dark:border-dark-3 mb-4 cursor-pointer group"
                          onClick={() => setPreviewImage(doc.document_url.startsWith('http') ? doc.document_url : `${process.env.NEXT_PUBLIC_BACKEND_URL}/${doc.document_url}`)}>
                          <Image
                            src={doc.document_url.startsWith('http') ? doc.document_url : `${process.env.NEXT_PUBLIC_BACKEND_URL}/${doc.document_url}`}
                            alt="Verification Attempt"
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                            unoptimized
                          />
                          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-white text-xs font-bold bg-black/40 px-3 py-1.5 rounded-full backdrop-blur-sm">View Full Image</span>
                          </div>
                        </div>

                        <div className="space-y-2 mt-auto">
                          <div className="flex justify-between items-center text-[11px]">
                            <span className="text-dark-4">Method</span>
                            <span className="text-dark dark:text-white font-semibold">In-App Capture</span>
                          </div>
                          <div className="flex justify-between items-center text-[11px]">
                            <span className="text-dark-4">Uploaded</span>
                            <span className="text-dark dark:text-white font-semibold">{formatDateX(doc.uploaded_at)}</span>
                          </div>
                          {doc.rejection_reason && (
                            <div className="mt-3 p-2.5 rounded-md bg-red-light-5 border border-red-100 dark:bg-red/5 dark:border-red/10">
                              <p className="text-[10px] font-bold text-red uppercase mb-1">Rejection Reason</p>
                              <p className="text-xs text-dark-3 dark:text-dark-6 italic leading-relaxed">"{doc.rejection_reason}"</p>
                            </div>
                          )}

                          {/* Admin Actions for Verification */}
                          <div className="mt-4 pt-4 border-t border-stroke dark:border-dark-3 flex gap-2">
                            {doc.verification_status !== 'approved' && canEditUsers && (
                              <button
                                onClick={() => handleBypass(doc.document_type === 'selfie' ? 'selfie' : 'aadhaar')}
                                className="flex-1 rounded-lg bg-green/10 px-3 py-1.5 text-[10px] font-bold text-green hover:bg-green hover:text-white transition-all border border-green/20"
                              >
                                BYPASS
                              </button>
                            )}
                            {canEditUsers && (
                              <button
                                onClick={() => handleReset(doc.document_type === 'selfie' ? 'selfie' : 'aadhaar')}
                                className="flex-1 rounded-lg bg-red/10 px-3 py-1.5 text-[10px] font-bold text-red hover:bg-red hover:text-white transition-all border border-red/20"
                              >
                                RESET step
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  }

                  {/* Show "Missing" placeholder if no attempts found */}
                  {(!user.documents || user.documents.filter(d => ['selfie', 'aadhaar_face'].includes(d.document_type)).length === 0) && (
                    <div className="col-span-full py-20 text-center rounded-xl border-2 border-dashed border-stroke dark:border-dark-3">
                      <div className="h-16 w-16 bg-gray-100 dark:bg-dark-2 rounded-full flex items-center justify-center mx-auto mb-4">
                        <span className="text-2xl opacity-40">📸</span>
                      </div>
                      <p className="text-dark-4 dark:text-dark-6 font-medium">No selfie verification attempts found for this user.</p>
                      {canEditUsers && (
                        <div className="mt-6 flex justify-center gap-4">
                          <button
                            onClick={() => handleBypass('aadhaar')}
                            className="inline-flex items-center gap-2 rounded-lg bg-green/10 px-6 py-2.5 text-sm font-bold text-green hover:bg-green hover:text-white transition-all border border-green/20 shadow-sm"
                          >
                            Bypass Aadhaar Step
                          </button>
                          <button
                            onClick={() => handleBypass('selfie')}
                            className="inline-flex items-center gap-2 rounded-lg bg-green/10 px-6 py-2.5 text-sm font-bold text-green hover:bg-green hover:text-white transition-all border border-green/20 shadow-sm"
                          >
                            Bypass Selfie Step
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          }

          {/* Kundli Tab */}
          {
            activeTab === 'kundli' && (
              <div>
                {user.kundli && !isEditingKundli ? (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 flex justify-between items-center">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        Kundli Information
                      </h3>
                      {canEditUsers && (
                        <button
                          onClick={() => {
                            setKundliForm({ ...user.kundli });
                            setIsEditingKundli(true);
                          }}
                          className="flex items-center gap-2 rounded bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark transition"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          Edit Kundli
                        </button>
                      )}
                    </div>
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Birth Date
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.kundli.birth_date ? formatDateX(user.kundli.birth_date, false) : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Birth Time
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.kundli.birth_time || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Birth Place
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.kundli.birth_place || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark-4 dark:text-dark-6 uppercase">
                            City / State / Country
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {[user.kundli.birth_city, user.kundli.birth_state, user.kundli.birth_country].filter(Boolean).join(', ') || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Rashi
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.kundli.rashi || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Nakshatra
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.kundli.nakshatra || 'N/A'}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                              Charan
                            </label>
                            <p className="text-body-sm font-medium text-dark dark:text-white">
                              {user.kundli.charan || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                              Gana
                            </label>
                            <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                              {user.kundli.gana || 'N/A'}
                            </p>
                          </div>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Manglik Status
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {formatEnumValue(user.kundli.is_manglik)}
                          </p>
                        </div>
                        {user.kundli.manglik_details && (
                          <div className="col-span-full">
                            <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                              Manglik Details
                            </label>
                            <p className="text-body-sm font-medium text-dark dark:text-white">
                              {user.kundli.manglik_details}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : user.kundli || isEditingKundli ? (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3 flex justify-between items-center bg-primary/5">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        ✏️ Edit Kundli Details
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                        <div className="col-span-full mb-2">
                          <p className="text-xs text-dark-4 dark:text-dark-6 italic">
                            Saare fields carefully fill karein, ye matchmaking score ko directly impact karte hain.
                          </p>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase transition-all">
                            Birth Date <span className="text-red">*</span>
                          </label>
                          <input
                            type="date"
                            value={kundliForm.birth_date ? (kundliForm.birth_date.includes('T') ? kundliForm.birth_date.split('T')[0] : kundliForm.birth_date) : ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, birth_date: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Birth Time
                          </label>
                          <input
                            type="time"
                            value={kundliForm.birth_time || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, birth_time: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Birth Place / Landmark
                          </label>
                          <input
                            type="text"
                            value={kundliForm.birth_place || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, birth_place: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Birth City
                          </label>
                          <input
                            type="text"
                            value={kundliForm.birth_city || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, birth_city: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Birth State
                          </label>
                          <input
                            type="text"
                            value={kundliForm.birth_state || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, birth_state: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Birth Country
                          </label>
                          <input
                            type="text"
                            value={kundliForm.birth_country || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, birth_country: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Rashi
                          </label>
                          <input
                            type="text"
                            value={kundliForm.rashi || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, rashi: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Nakshatra
                          </label>
                          <input
                            type="text"
                            value={kundliForm.nakshatra || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, nakshatra: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Charan
                          </label>
                          <select
                            value={kundliForm.charan || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, charan: parseInt(e.target.value) })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          >
                            <option value="">Select Charan</option>
                            {[1, 2, 3, 4].map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Gana
                          </label>
                          <select
                            value={kundliForm.gana || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, gana: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-2.5 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                          >
                            <option value="">Select Gana</option>
                            <option value="dev">Dev</option>
                            <option value="manushya">Manushya</option>
                            <option value="rakshas">Rakshas</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-3">
                          <label className="text-xs font-bold text-dark dark:text-white uppercase">
                            Manglik Status
                          </label>
                          <select
                            value={kundliForm.is_manglik || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, is_manglik: e.target.value })}
                            className="rounded-lg border border-stroke bg-transparent px-3 py-1.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white dark:focus:border-primary"
                          >
                            <option value="">Select Status</option>
                            <option value="manglik">Manglik</option>
                            <option value="non_manglik">Non-Manglik</option>
                            <option value="anshik_manglik">Anshik Manglik</option>
                            <option value="prefer_not_to_say">Prefer not to say</option>
                          </select>
                        </div>

                        <div className="col-span-full">
                          <label className="mb-1.5 block text-xs font-bold text-dark dark:text-white uppercase">
                            Manglik Details / Doshas (Optional)
                          </label>
                          <textarea
                            value={kundliForm.manglik_details || ''}
                            onChange={(e) => setKundliForm({ ...kundliForm, manglik_details: e.target.value })}
                            className="w-full rounded-lg border border-stroke px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                            rows={3}
                            placeholder="Describe manglik status details..."
                          />
                        </div>

                        <div className="col-span-full flex gap-3 pt-4 border-t border-stroke dark:border-dark-3">
                          <button
                            onClick={() => setIsEditingKundli(false)}
                            disabled={actionLoading}
                            className="flex-1 rounded-lg border border-stroke px-4 py-2.5 font-bold text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleSaveKundli}
                            disabled={actionLoading}
                            className="flex-1 rounded-lg bg-primary px-4 py-2.5 font-bold text-white hover:bg-opacity-90 transition shadow-md disabled:opacity-50"
                          >
                            {actionLoading ? 'Updating...' : 'Save Kundli Details'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card p-12 text-center">
                    <p className="text-body-sm text-dark-4 dark:text-dark-6 mb-4">
                      No kundli data available
                    </p>
                    {canEditUsers && (
                      <button
                        onClick={() => {
                          setKundliForm({});
                          setIsEditingKundli(true);
                        }}
                        className="rounded bg-primary px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-dark transition shadow-md"
                      >
                        + Create Kundli Record
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          }

          {/* Preferences Tab */}
          {
            activeTab === 'preferences' && (
              <div>
                {user.preferences ? (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        Partner Preferences
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Age Range
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.preferences.min_age} - {user.preferences.max_age} years
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Height Range
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.preferences.min_height_cm} - {user.preferences.max_height_cm} cm
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Gender
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white capitalize">
                            {user.preferences.preferred_gender || "Any"}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Cities
                          </label>
                          {renderTags(user.preferences.preferred_cities, 'cities')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Countries
                          </label>
                          {renderTags(user.preferences.preferred_countries, 'countries')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred States
                          </label>
                          {renderTags(user.preferences.preferred_states, 'states')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Education
                          </label>
                          {renderTags(user.preferences.preferred_education, 'education')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Profession
                          </label>
                          {renderTags(user.preferences.preferred_profession, 'profession')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Minimum Income
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.preferences.min_income ? `₹ ${Number(user.preferences.min_income).toLocaleString('en-IN')}` : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Marital Status
                          </label>
                          {renderTags(user.preferences.preferred_marital_status, 'marital_status')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Religion
                          </label>
                          {renderTags(user.preferences.preferred_religion, 'religion')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Community
                          </label>
                          {renderTags(user.preferences.preferred_community, 'community')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Caste
                          </label>
                          {renderTags(user.preferences.preferred_caste, 'caste')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Mother Tongue
                          </label>
                          {renderTags(user.preferences.preferred_mother_tongue, 'mother_tongue')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Diet
                          </label>
                          {renderTags(user.preferences.preferred_diet, 'diet')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Smoking
                          </label>
                          {renderTags(user.preferences.preferred_smoking, 'smoking')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Drinking
                          </label>
                          {renderTags(user.preferences.preferred_drinking, 'drinking')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Pet Friendly
                          </label>
                          {renderTags(user.preferences.preferred_pet_friendly, 'pet_friendly')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Energy Style
                          </label>
                          {renderTags(user.preferences.preferred_energy_style, 'energy_style')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Family Type
                          </label>
                          {renderTags(user.preferences.preferred_family_type, 'family_type')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Preferred Family Values
                          </label>
                          {renderTags(user.preferences.preferred_family_values, 'family_values')}
                        </div>
                        <div>
                          <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                            Require Kundli Match
                          </label>
                          <p className="text-body-sm font-medium text-dark dark:text-white">
                            {user.preferences.require_kundli_match ? 'Yes' : 'No'}
                          </p>
                        </div>
                        {!!user.preferences.require_kundli_match && (
                          <div>
                            <label className="mb-2 block text-body-sm font-medium text-dark-4 dark:text-dark-6">
                              Minimum Kundli Score
                            </label>
                            <p className="text-body-sm font-medium text-dark dark:text-white">
                              {user.preferences.min_kundli_score || 'N/A'}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card p-12 text-center">
                    <p className="text-body-sm text-dark-4 dark:text-dark-6">
                      No preferences set yet
                    </p>
                  </div>
                )}
              </div>
            )
          }

          {/* Subscriptions Tab */}
          {
            activeTab === 'subscriptions' && (
              <div>
                {user.subscriptions && user.subscriptions.length > 0 ? (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                      <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        Subscriptions ({user.subscriptions.length})
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="space-y-4">
                        {user.subscriptions.map((sub) => (
                          <div key={sub.subscription_id} className="rounded-xl border border-stroke dark:border-dark-3 bg-gray-2 dark:bg-dark-2 p-5">
                            <div className="flex items-start justify-between gap-4 mb-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-3">
                                  <h4 className="text-lg font-bold text-dark dark:text-white">
                                    {sub.plan_name}
                                  </h4>
                                  <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${sub.status === 'active'
                                    ? 'bg-green/10 text-green border border-green/20'
                                    : sub.status === 'cancelled'
                                      ? 'bg-red/10 text-red border border-red/20'
                                      : sub.status === 'expired'
                                        ? 'bg-orange/10 text-orange border border-orange/20'
                                        : 'bg-yellow/10 text-yellow-dark border border-yellow/20'
                                    }`}>
                                    {sub.status.charAt(0).toUpperCase() + sub.status.slice(1)}
                                  </span>
                                </div>
                                <p className="text-sm text-dark-4 dark:text-dark-6 mb-4">
                                  {sub.plan_description}
                                </p>

                                {/* Subscription Details Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div className="flex items-start gap-2">
                                    <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <div>
                                      <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">{getSubscriptionAmountLabel(sub)}</p>
                                      <p className="text-sm font-bold text-dark dark:text-white">
                                        {sub.currency} {sub.amount_paid}
                                      </p>
                                    </div>
                                  </div>

                                  {getSuccessfulPaymentDate(sub) && (
                                    <div className="flex items-start gap-2">
                                      <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                      </svg>
                                      <div>
                                        <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">Payment Date & Time</p>
                                        <p className="text-sm font-bold text-dark dark:text-white">
                                          {formatDateX(getSuccessfulPaymentDate(sub))}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                  <div className="flex items-start gap-2">
                                    <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <div>
                                      <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">Duration</p>
                                      <p className="text-sm font-bold text-dark dark:text-white">
                                        {sub.duration_days} days
                                      </p>
                                    </div>
                                  </div>

                                  {sub.start_date && (
                                    <div className="flex items-start gap-2">
                                      <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                      </svg>
                                      <div>
                                        <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">Start Date</p>
                                        <p className="text-sm font-bold text-dark dark:text-white">
                                          {formatDateX(sub.start_date)}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                  {sub.end_date && (
                                    <div className="flex items-start gap-2">
                                      <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                      </svg>
                                      <div>
                                        <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">End Date</p>
                                        <p className="text-sm font-bold text-dark dark:text-white">
                                          {formatDateX(sub.end_date)}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                  {sub.payment_method && (
                                    <div className="flex items-start gap-2">
                                      <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                      </svg>
                                      <div>
                                        <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">Payment Method</p>
                                        <p className="text-sm font-bold text-dark dark:text-white capitalize">
                                          {sub.payment_method}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                  {sub.transaction_id && (
                                    <div className="flex items-start gap-2">
                                      <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                                      </svg>
                                      <div>
                                        <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">Transaction ID</p>
                                        <p className="text-sm font-mono font-bold text-dark dark:text-white">
                                          {sub.transaction_id}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                  {sub.promo_code && (
                                    <div className="flex items-start gap-2">
                                      <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                      </svg>
                                      <div>
                                        <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">Promo Code</p>
                                        <p className="text-sm font-mono font-bold text-primary">
                                          {sub.promo_code}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                  {shouldShowSubscriptionCreatedAt(sub) && (
                                    <div className="flex items-start gap-2">
                                      <svg className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                      </svg>
                                      <div>
                                        <p className="text-xs text-dark-4 dark:text-dark-6 font-medium">{getSubscriptionCreatedAtLabel(sub)}</p>
                                        <p className="text-sm font-bold text-dark dark:text-white">
                                          {formatDateX(sub.created_at)}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                </div>
                              </div>

                              {/* View Button */}
                              {canManageSubscriptions && (
                                <div className="flex flex-col gap-2">
                                  <Link
                                    href={`/admin/subscriptions/${sub.subscription_id}`}
                                    className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark transition-all shadow-sm hover:shadow-md flex-shrink-0"
                                  >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                    View Details
                                  </Link>
                                  {sub.status === 'active' && (
                                    <button
                                      onClick={() => {
                                        setSelectedSubId(sub.subscription_id);
                                        if (sub.end_date) {
                                          setNewEndDate(sub.end_date.split('T')[0]);
                                        }
                                        setShowExtendModal(true);
                                      }}
                                      className="flex items-center gap-2 rounded-lg bg-green px-4 py-2 text-sm font-semibold text-white hover:bg-green-dark transition-all shadow-sm hover:shadow-md"
                                    >
                                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                      </svg>
                                      Extend
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card p-12 text-center">
                    <p className="text-body-sm text-dark-4 dark:text-dark-6">
                      No subscriptions found
                    </p>
                  </div>
                )}
              </div>
            )
          }
        </div>
      </div>

      {/* Approve Modal */}
      {canApproveUsers && (
        <ConfirmationModal
          open={showApproveModal}
          title="Approve User"
          message={`Are you sure you want to approve ${user.full_name || user.email}? This will send login credentials to the user.`}
          type="info"
          confirmText="Approve"
          cancelText="Cancel"
          onConfirm={handleApprove}
          onCancel={() => setShowApproveModal(false)}
          loading={actionLoading}
        />
      )}

      {/* Reject Modal */}
      {canRejectUsers && (
        <BaseModal
          isOpen={showRejectModal}
          onClose={() => {
            setShowRejectModal(false);
            setRejectionReason('');
          }}
          title="Reject User"
        >
          <p className="mb-4 text-body-sm text-dark-4 dark:text-dark-6">
            Please provide a reason for rejecting {user.full_name || user.email}:
          </p>
          <textarea
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Enter rejection reason..."
            className="mb-4 w-full rounded-lg border border-stroke px-4 py-3 text-body-sm outline-none focus-visible:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            rows={4}
          />
          <div className="flex gap-3">
            <button
              onClick={() => {
                setShowRejectModal(false);
                setRejectionReason('');
              }}
              disabled={actionLoading}
              className="flex-1 rounded-lg border border-stroke px-4 py-2.5 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              onClick={handleReject}
              disabled={actionLoading || !rejectionReason.trim()}
              className="flex-1 rounded-lg bg-red px-4 py-2.5 font-medium text-white hover:bg-red-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {actionLoading ? 'Processing...' : 'Reject'}
            </button>
          </div>
        </BaseModal>
      )}

      {/* Delete Photo Modal */}
      {canDeletePhotos && (
        <ConfirmationModal
          open={showDeletePhotoModal}
          title="Delete Photo"
          message="Are you sure you want to delete this photo? This action cannot be undone."
          type="danger"
          confirmText="Delete Photo"
          onConfirm={handleDeletePhoto}
          onCancel={() => {
            setShowDeletePhotoModal(false);
            setPhotoToDelete(null);
          }}
          loading={actionLoading}
        />
      )}

      {/* Approve Photos Modal */}
      {canApprovePhotos && (
        <ConfirmationModal
          open={showApprovePhotosModal}
          title="Approve Photos"
          message={`Are you sure you want to approve the new photos for ${user.full_name || user.email}?`}
          type="info"
          confirmText="Approve Photos"
          cancelText="Cancel"
          onConfirm={handleApprovePhotos}
          onCancel={() => setShowApprovePhotosModal(false)}
          loading={actionLoading}
        />
      )}

      {/* Verification Reset Modal */}
      <ConfirmationModal
        open={showResetModal}
        title="Reset Verification"
        message={`Are you sure you want to RESET ${verificationType} verification for this user? They will need to perform this step again.`}
        type="danger"
        confirmText="Reset Now"
        onConfirm={confirmResetAction}
        onCancel={() => setShowResetModal(false)}
        loading={actionLoading}
      />

      {/* Verification Bypass Modal */}
      <BaseModal
        isOpen={showBypassModal}
        onClose={() => {
          setShowBypassModal(false);
          setBypassError(null);
        }}
        title="Bypass Verification"
        containerClassName="max-w-lg"
      >
        <div className="space-y-4">
          <p className="text-body-sm text-dark-4 dark:text-dark-6">
            Are you sure you want to bypass {verificationType} verification for this user?
          </p>

          {verificationType === 'aadhaar' && (
            <div className="rounded-lg border border-stroke bg-gray-50 p-4 dark:border-dark-3 dark:bg-dark-2">
              <div className="mb-4">
                <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
                  Full Name
                </label>
                <input
                  value={aadhaarBypassProfile.full_name}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    setBypassError(null);
                    setAadhaarBypassProfile(prev => ({ ...prev, full_name: e.target.value }));
                  }}
                  className="w-full rounded-lg border border-stroke bg-white px-4 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white"
                  placeholder="Enter Aadhaar full name"
                />
              </div>
              <div className="mb-4">
                <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
                  DOB
                </label>
                <input
                  type="date"
                  value={aadhaarBypassProfile.date_of_birth}
                  min="1900-01-01"
                  max={maxAadhaarBypassDob}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const value = e.target.value;
                    setAadhaarBypassProfile(prev => ({ ...prev, date_of_birth: value }));
                    setBypassError(value && !isAtLeast21(value)
                      ? 'User must be at least 21 years old for Aadhaar bypass.'
                      : null);
                  }}
                  className={`w-full rounded-lg border bg-white px-4 py-2.5 text-sm text-dark outline-none focus:border-primary dark:bg-gray-dark dark:text-white ${
                    aadhaarBypassProfile.date_of_birth && !isAtLeast21(aadhaarBypassProfile.date_of_birth)
                      ? 'border-red'
                      : 'border-stroke dark:border-dark-3'
                  }`}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
                  Gender
                </label>
                <select
                  value={aadhaarBypassProfile.gender}
                  onChange={(e: ChangeEvent<HTMLSelectElement>) => setAadhaarBypassProfile(prev => ({
                    ...prev,
                    gender: e.target.value as AadhaarBypassProfileInput['gender'],
                  }))}
                  className="w-full rounded-lg border border-stroke bg-white px-4 py-2.5 text-sm text-dark outline-none focus:border-primary dark:border-dark-3 dark:bg-gray-dark dark:text-white"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
          )}

          {bypassError && (
            <div className="rounded-lg border border-red/30 bg-red/10 px-4 py-3 text-sm font-medium text-red">
              {bypassError}
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => {
                setShowBypassModal(false);
                setBypassError(null);
              }}
              disabled={actionLoading}
              className="flex-1 rounded-lg border border-stroke px-4 py-2.5 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              onClick={confirmBypassAction}
              disabled={actionLoading || (verificationType === 'aadhaar' && (
                !aadhaarBypassProfile.full_name.trim() ||
                !aadhaarBypassProfile.date_of_birth ||
                !isAtLeast21(aadhaarBypassProfile.date_of_birth)
              ))}
              className="flex-1 rounded-lg bg-yellow-dark px-4 py-2.5 font-medium text-white hover:bg-yellow-dark-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {actionLoading ? 'Processing...' : 'Bypass Now'}
            </button>
          </div>
        </div>
      </BaseModal>
      {canRejectPhotos && (
        <BaseModal
          isOpen={showRejectPhotosModal}
          onClose={() => {
            setShowRejectPhotosModal(false);
            setRejectionReason('');
          }}
          title="Reject Photos"
        >
          <p className="mb-4 text-body-sm text-dark-4 dark:text-dark-6">
            Please provide a reason for rejecting the photos for {user.full_name || user.email}:
          </p>
          <textarea
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Enter rejection reason..."
            className="mb-4 w-full rounded-lg border border-stroke px-4 py-3 text-body-sm outline-none focus-visible:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
            rows={4}
          />
          <div className="flex gap-3">
            <button
              onClick={() => {
                setShowRejectPhotosModal(false);
                setRejectionReason('');
              }}
              disabled={actionLoading}
              className="flex-1 rounded-lg border border-stroke px-4 py-2.5 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              onClick={handleRejectPhotos}
              disabled={actionLoading || !rejectionReason.trim()}
              className="flex-1 rounded-lg bg-red px-4 py-2.5 font-medium text-white hover:bg-red-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {actionLoading ? 'Processing...' : 'Reject Photos'}
            </button>
          </div>
        </BaseModal>
      )}

      {/* Toast */}
      {toast.open && (
        <Toast
          open={toast.open}
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(prev => ({ ...prev, open: false }))}
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleCropFileChange}
      />

      {canEditUsers && (
        <BaseModal
          isOpen={showCropPrimaryModal}
          onClose={closeCropPrimaryModal}
          title="Edit & Crop Primary Image"
        >
          {cropSourceImage && (
            <>
              <p className="mb-3 text-body-sm text-dark-4 dark:text-dark-6">
                Crop area jo dikh raha hai wahi primary image me save hoga.
              </p>
              <div className="relative h-72 w-full overflow-hidden rounded-lg bg-black/80">
                <Cropper
                  image={cropSourceImage}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="rect"
                  showGrid={true}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={(_, croppedPixels) => setCroppedAreaPixels(croppedPixels)}
                />
              </div>
              <div className="mt-4">
                <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
                  Zoom
                </label>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div className="mt-5 flex gap-3">
                <button
                  onClick={closeCropPrimaryModal}
                  disabled={actionLoading}
                  className="flex-1 rounded-lg border border-stroke px-4 py-2.5 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveCroppedPrimaryPhoto}
                  disabled={actionLoading}
                  className="flex-1 rounded-lg bg-primary px-4 py-2.5 font-medium text-white hover:bg-primary/90 transition disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Save Primary Photo'}
                </button>
              </div>
            </>
          )}
        </BaseModal>
      )}

      {/* Image Preview Modal */}
      {previewImage && (
        <ImagePreviewModal
          isOpen={!!previewImage}
          onClose={() => setPreviewImage(null)}
          imageUrl={previewImage}
        />
      )}

      {/* Increase Verification Attempts Modal */}
      <BaseModal
        isOpen={showIncreaseAttemptsModal}
        onClose={() => {
          setShowIncreaseAttemptsModal(false);
          setOverrideReason('');
        }}
        title="Override Verification Attempts"
      >
        <div className="space-y-4">
          <p className="text-sm text-dark-4 dark:text-dark-6">
            User has used <strong>{user?.verification_attempts || 0}</strong> out of <strong>{user?.max_verification_attempts || 5}</strong> attempts.
            Increasing the max limit will allow the user to try again immediately.
          </p>

          <div>
            <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
              Increase Max Attempts By
            </label>
            <div className="flex gap-4">
              {[3, 5].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setIncrementAmount(amt)}
                  className={`flex-1 rounded-lg border py-3 text-sm font-bold transition ${incrementAmount === amt
                    ? 'bg-primary border-primary text-white shadow-lg'
                    : 'border-stroke text-dark-4 hover:border-primary dark:border-dark-3 dark:text-dark-6'
                    }`}
                >
                  +{amt} Attempts
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-dark dark:text-white">
              Reason for Override <span className="text-red">*</span>
            </label>
            <textarea
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="e.g., User reported network issues, Ticket #12345"
              className="w-full rounded-lg border border-stroke px-4 py-3 text-sm outline-none focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
              rows={3}
            />
            {overrideReason.trim().length > 0 && overrideReason.trim().length < 5 && (
              <p className="mt-1 text-xs text-red">Reason must be at least 5 characters long</p>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => {
                setShowIncreaseAttemptsModal(false);
                setOverrideReason('');
              }}
              disabled={actionLoading}
              className="flex-1 rounded-lg border border-stroke px-4 py-2.5 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleIncreaseAttempts}
              disabled={actionLoading || overrideReason.trim().length < 5}
              className="flex-1 rounded-lg bg-primary px-4 py-2.5 font-medium text-white hover:bg-primary-dark transition shadow-md disabled:opacity-50"
            >
              {actionLoading ? 'Updating...' : 'Increase Attempts'}
            </button>
          </div>
        </div>
      </BaseModal>

      {/* Extend Validity Modal */}
      <BaseModal
        isOpen={showExtendModal}
        title="Extend Subscription Validity"
        onClose={() => setShowExtendModal(false)}
      >
        <div className="space-y-4">
          <p className="text-body-sm text-dark-5">
            Select a new end date to manually extend or reduce the validity of this subscription.
          </p>
          <div>
            <label className="mb-2 block text-body-sm font-medium text-dark">
              New End Date
            </label>
            <input
              type="date"
              value={newEndDate}
              onChange={(e) => setNewEndDate(e.target.value)}
              className="w-full rounded-lg border border-stroke bg-transparent px-4 py-2.5 text-dark outline-none focus:border-primary focus-visible:shadow-none dark:border-dark-3 dark:text-white dark:focus:border-primary"
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setShowExtendModal(false)}
              className="rounded-lg border border-stroke px-4 py-2 text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2"
              disabled={actionLoading}
            >
              Cancel
            </button>
            <button
              onClick={handleExtendValidity}
              disabled={actionLoading || !newEndDate}
              className="rounded-lg bg-primary px-4 py-2 text-white hover:bg-primary-dark disabled:opacity-50"
            >
              {actionLoading ? 'Updating...' : 'Update Validity'}
            </button>
          </div>
        </div>
      </BaseModal>
    </>
  );
}
