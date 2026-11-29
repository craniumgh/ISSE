'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { documentService, Document } from '@/services/api/document.service';
import { Toast } from '@/components/ui/Toast';
import { Pagination } from '@/components/ui/Pagination';
import { FiCheck, FiX, FiEye } from 'react-icons/fi';
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal';
import Link from 'next/link';

export default function PendingDocuments() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'info',
  });
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await documentService.getPendingDocuments();

      if (response.success && response.data) {
        setDocuments(response.data);
      } else {
        setError(response.message || 'Failed to fetch documents');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching documents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleApprove = async (docId: number) => {
    try {
      const response = await documentService.approveDocument(docId);
      if (response.success) {
        setToast({ open: true, message: 'Document approved successfully', type: 'success' });
        fetchDocuments();
      } else {
        setToast({ open: true, message: response.message || 'Failed to approve document', type: 'error' });
      }
    } catch (err: any) {
      setToast({ open: true, message: err.message || 'An error occurred', type: 'error' });
    }
  };

  // Paginated results
  const paginatedDocs = documents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalPages = Math.ceil(documents.length / itemsPerPage);

  return (
    <>
      <Breadcrumb pageName="📄 Pending Documents" />

      <div className="rounded-[10px] border border-stroke bg-white p-4 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card md:p-6 xl:p-7.5">
        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="rounded-lg bg-red-50 p-4 border border-red-200 dark:bg-red-900/20 dark:border-red-800 mb-6">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <div className="overflow-x-auto">
            <table className="w-full table-auto">
              <thead>
                <tr className="border-b border-stroke text-left dark:border-dark-3 bg-gray-2 dark:bg-dark-2">
                  <th className="px-4 py-4 text-sm font-medium text-dark dark:text-white">User</th>
                  <th className="px-4 py-4 text-sm font-medium text-dark dark:text-white">Document Type</th>
                  <th className="px-4 py-4 text-sm font-medium text-dark dark:text-white">Number</th>
                  <th className="px-4 py-4 text-sm font-medium text-dark dark:text-white">Uploaded</th>
                  <th className="px-4 py-4 text-sm font-medium text-dark dark:text-white text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedDocs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-dark-5">No pending documents found.</td>
                  </tr>
                ) : (
                  paginatedDocs.map((doc) => (
                    <tr key={doc.id} className="border-b border-stroke dark:border-dark-3 hover:bg-gray-2 dark:hover:bg-dark-2">
                      <td className="px-4 py-4">
                        <div className="font-medium text-dark dark:text-white">{doc.user_name}</div>
                        <div className="text-xs text-dark-5">{doc.user_email}</div>
                      </td>
                      <td className="px-4 py-4 text-sm text-dark dark:text-white">
                        <span className="capitalize">{doc.document_type.replace('_', ' ')}</span>
                      </td>
                      <td className="px-4 py-4 text-sm font-mono text-dark dark:text-white">
                        {doc.document_number}
                      </td>
                      <td className="px-4 py-4 text-xs text-dark-5">
                        {new Date(doc.uploaded_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(doc.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-md bg-green bg-opacity-10 text-green hover:bg-opacity-20 transition"
                            title="Approve"
                          >
                            <FiCheck size={16} />
                          </button>
                          <button
                            className="flex h-8 w-8 items-center justify-center rounded-md bg-red bg-opacity-10 text-red hover:bg-opacity-20 transition"
                            title="Reject"
                          >
                            <FiX size={16} />
                          </button>
                          <button
                            onClick={() => {
                              const fullUrl = doc.document_url.startsWith('http') 
                                ? doc.document_url 
                                : `${process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000"}/${doc.document_url.startsWith('/') ? doc.document_url.slice(1) : doc.document_url}`;
                              setPreviewImage(fullUrl);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-md bg-primary bg-opacity-10 text-primary hover:bg-opacity-20 transition"
                            title="View"
                          >
                            <FiEye size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && documents.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            totalItems={documents.length}
            itemsPerPage={itemsPerPage}
          />
        )}
      </div>

      {/* Toast */}
      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, open: false })}
      />

      {/* Image Preview Modal */}
      {previewImage && (
        <ImagePreviewModal
          isOpen={!!previewImage}
          onClose={() => setPreviewImage(null)}
          imageUrl={previewImage}
          altText="Document Preview"
        />
      )}
    </>
  );
}
