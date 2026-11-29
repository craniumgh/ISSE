'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { teaService, TeaInquiry } from '@/services/api/tea.service';
import { Toast } from '@/components/ui/Toast';
import { BaseModal } from '@/components/ui/BaseModal';
import { usePermission } from '@/hooks/usePermission';
import { useAuth } from '@/contexts/AuthContext';

export default function InquiryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const inquiryId = Number(params?.id);

  const { isLoading: isAuthLoading } = useAuth();
  const canViewInquiries = usePermission('view_inquiries');
  const canManageInquiries = usePermission('manage_inquiries');

  const [inquiry, setInquiry] = useState<TeaInquiry | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'success',
  });

  const fetchInquiryDetail = useCallback(async () => {
    if (!inquiryId || isNaN(inquiryId)) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const response = await teaService.getInquiryById(inquiryId);
      if (response.success && response.data) {
        setInquiry(response.data);
      } else {
        setInquiry(null);
      }
    } catch (error: any) {
      setInquiry(null);
      setToast({
        open: true,
        message: error.message || 'Failed to fetch inquiry details',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [inquiryId]);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!canViewInquiries) {
      router.push('/admin/dashboard');
      return;
    }
    fetchInquiryDetail();
  }, [fetchInquiryDetail, canViewInquiries, isAuthLoading, router]);

  const handleDeleteInquiry = async () => {
    if (!inquiry) return;
    try {
      setIsDeleting(true);
      const response = await teaService.deleteInquiry(inquiry.id);
      if (response.success) {
        setToast({
          open: true,
          message: 'Inquiry deleted successfully',
          type: 'success',
        });
        setTimeout(() => {
          router.push('/admin/inquiries');
        }, 1000);
      } else {
        setToast({
          open: true,
          message: response.message || 'Failed to delete inquiry',
          type: 'error',
        });
      }
    } catch (error: any) {
      setToast({
        open: true,
        message: error.message || 'An error occurred while deleting inquiry',
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <>
      <Breadcrumb pageName={inquiry ? `📞 Inquiry #${inquiry.id}` : "📞 Inquiry Details"} />

      {/* Top Header / Action Bar */}
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/admin/inquiries"
          className="inline-flex items-center gap-2 rounded-lg border border-stroke bg-white px-4 py-2.5 text-sm font-medium text-dark shadow-1 transition hover:bg-gray-2 dark:border-dark-3 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-3"
        >
          <svg className="fill-current" width="16" height="16" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M19 9.375H4.825L10.4 3.8L9.225 2.625L1.6 10.25L9.225 17.875L10.4 16.7L4.825 11.125H19V9.375Z" fill="" />
          </svg>
          Back to Customer Inquiries
        </Link>

        {inquiry && canManageInquiries && (
          <button
            onClick={() => setShowDeleteModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-red bg-opacity-10 px-4 py-2.5 text-sm font-medium text-red transition hover:bg-opacity-20"
          >
            <svg className="fill-current" width="16" height="16" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M13.75 4.5H11.5V3.75C11.5 3.06016 10.9398 2.5 10.25 2.5H7.75C7.06016 2.5 6.5 3.06016 6.5 3.75V4.5H4.25C3.83594 4.5 3.5 4.83594 3.5 5.25C3.5 5.66406 3.83594 6 4.25 6H4.625V14.25C4.625 15.2156 5.40937 16 6.375 16H11.625C12.5906 16 13.375 15.2156 13.375 14.25V6H13.75C14.1641 6 14.5 5.66406 14.5 5.25C14.5 4.83594 14.1641 4.5 13.75 4.5ZM7.75 3.75H10.25V4.5H7.75V3.75ZM12.125 14.25C12.125 14.5258 11.9008 14.75 11.625 14.75H6.375C6.09922 14.75 5.875 14.5258 5.875 14.25V6H12.125V14.25Z" fill="" />
            </svg>
            Delete Inquiry
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark">
          <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
        </div>
      ) : !inquiry ? (
        <div className="rounded-[10px] border border-stroke bg-white p-12 text-center shadow-1 dark:border-dark-3 dark:bg-gray-dark">
          <div className="mb-4 text-4xl">🔍</div>
          <h3 className="text-xl font-bold text-dark dark:text-white mb-2">Inquiry Not Found</h3>
          <p className="text-dark-5 dark:text-dark-6 mb-6">The inquiry you are looking for does not exist or has been removed.</p>
          <Link
            href="/admin/inquiries"
            className="inline-flex rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-opacity-90 transition"
          >
            Return to Inquiries List
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Column: Customer Metadata */}
          <div className="lg:col-span-1 space-y-6">
            <div className="rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
              <h3 className="text-lg font-bold text-dark dark:text-white border-b border-stroke pb-3 mb-4 dark:border-dark-3">
                Customer Profile
              </h3>

              <div className="space-y-4">
                <div>
                  <span className="block text-xs font-semibold uppercase text-dark-5 dark:text-dark-6">
                    Customer Name
                  </span>
                  <span className="text-base font-semibold text-dark dark:text-white">
                    {inquiry.name}
                  </span>
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase text-dark-5 dark:text-dark-6">
                    Email Address
                  </span>
                  <a
                    href={`mailto:${inquiry.email}?subject=Re: ${encodeURIComponent(inquiry.subject || 'Roy\'s Tea Inquiry')}`}
                    className="text-sm font-medium text-primary hover:underline break-all inline-flex items-center gap-1 mt-0.5"
                  >
                    {inquiry.email}
                    <svg className="fill-current w-3.5 h-3.5" viewBox="0 0 20 20">
                      <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                      <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                    </svg>
                  </a>
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase text-dark-5 dark:text-dark-6">
                    Received Date & Time
                  </span>
                  <span className="text-sm font-medium text-dark dark:text-white">
                    {new Date(inquiry.created_at).toLocaleString(undefined, {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit'
                    })}
                  </span>
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase text-dark-5 dark:text-dark-6">
                    Inquiry Reference Code
                  </span>
                  <span className="inline-block mt-1 font-mono text-xs font-bold px-2.5 py-1 bg-gray-2 text-dark rounded dark:bg-dark-2 dark:text-white">
                    #INQ-{inquiry.id}
                  </span>
                </div>
              </div>

              {/* Quick Reply Button */}
              <div className="mt-6 pt-4 border-t border-stroke dark:border-dark-3">
                <a
                  href={`mailto:${inquiry.email}?subject=Re: ${encodeURIComponent(inquiry.subject || 'Roy\'s Tea Inquiry')}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-1 hover:bg-opacity-90 transition"
                >
                  <svg className="fill-current w-4 h-4" viewBox="0 0 20 20">
                    <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                    <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                  </svg>
                  Reply via Email
                </a>
              </div>
            </div>
          </div>

          {/* Right Column: Inquiry Subject & Full Message Body */}
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke pb-4 mb-5 dark:border-dark-3">
                <div>
                  <span className="text-xs font-semibold uppercase text-dark-5 dark:text-dark-6 block mb-1">
                    Subject / Category
                  </span>
                  <h2 className="text-xl font-bold text-dark dark:text-white">
                    {inquiry.subject || "General Inquiry"}
                  </h2>
                </div>
                <span className={`inline-block px-3 py-1 text-xs font-semibold rounded-full ${
                  inquiry.subject?.includes("Corporate") 
                    ? "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300"
                    : inquiry.subject?.includes("Wholesale")
                    ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                    : inquiry.subject?.includes("Spice")
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
                    : "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                }`}>
                  {inquiry.subject || "General"}
                </span>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase text-dark-5 dark:text-dark-6 mb-3">
                  Message Payload
                </span>
                <div className="rounded-xl border border-stroke bg-gray-2 p-5 text-dark leading-relaxed dark:border-dark-3 dark:bg-dark-2 dark:text-white text-base whitespace-pre-wrap min-h-[220px]">
                  {inquiry.message}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <BaseModal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} containerClassName="p-6 max-w-md">
          <h3 className="mb-3 text-lg font-bold text-dark dark:text-white">
            Confirm Delete Inquiry
          </h3>
          <p className="mb-6 text-sm text-dark-5 dark:text-dark-6">
            Are you sure you want to delete this customer inquiry? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setShowDeleteModal(false)}
              disabled={isDeleting}
              className="rounded-lg border border-stroke px-4 py-2 text-sm font-semibold hover:bg-gray-2 dark:border-dark-3 dark:hover:bg-dark-3"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteInquiry}
              disabled={isDeleting}
              className="rounded-lg bg-red px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {isDeleting ? 'Deleting...' : 'Delete Inquiry'}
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
