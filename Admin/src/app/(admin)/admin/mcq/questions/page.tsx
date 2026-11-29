'use client';

import { Suspense, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { mcqService } from '@/services/api/mcq.service';
import { MCQQuestion } from '@/types/mcq';
import { Toast } from '@/components/ui/Toast';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { FiEdit, FiTrash2, FiPlus, FiChevronLeft, FiChevronRight } from 'react-icons/fi';

export default function MCQQuestionsPage() {
    return (
        <Suspense fallback={
            <div className="flex h-screen items-center justify-center">
                <div className="h-16 w-16 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            </div>
        }>
            <MCQQuestionsContent />
        </Suspense>
    );
}

function MCQQuestionsContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const [questions, setQuestions] = useState<MCQQuestion[]>([]);
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [selectedQuestion, setSelectedQuestion] = useState<MCQQuestion | null>(null);

    // Pagination state
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0
    });

    const fetchQuestions = useCallback(async (page: number = pagination.page) => {
        setLoading(true);
        try {
            const response = await mcqService.getQuestions({
                page,
                limit: pagination.limit
            }) as any;

            if (response.success && response.data) {
                // Handle both direct array (old) and paginated object (new)
                if (Array.isArray(response.data)) {
                    setQuestions(response.data);
                    setPagination(prev => ({ ...prev, total: response.data.length, totalPages: 1 }));
                } else if (response.data.questions) {
                    setQuestions(response.data.questions);
                    setPagination({
                        page: response.data.page,
                        limit: response.data.limit,
                        total: response.data.total,
                        totalPages: response.data.totalPages
                    });
                }
            }
        } catch (error) {
            console.error("Failed to fetch questions:", error);
            setToast({ message: "Failed to fetch questions", type: "error" });
        } finally {
            setLoading(false);
        }
    }, [pagination.page, pagination.limit]);

    useEffect(() => {
        const successCode = searchParams.get('success');
        if (successCode) {
            const messages: Record<string, string> = {
                added: "Question added successfully!",
                updated: "Question updated successfully!",
                deleted: "Question deleted successfully!"
            };

            if (messages[successCode]) {
                setToast({ message: messages[successCode], type: "success" });

                // Cleanup URL
                const params = new URLSearchParams(searchParams.toString());
                params.delete('success');
                const newUrl = params.toString() ? `/admin/mcq/questions?${params.toString()}` : '/admin/mcq/questions';
                router.replace(newUrl);
            }
        }
    }, [searchParams, router]);

    useEffect(() => {
        fetchQuestions();
    }, [fetchQuestions]);

    const handleDeleteClick = (question: MCQQuestion) => {
        setSelectedQuestion(question);
        setShowDeleteModal(true);
    };

    const confirmDelete = async () => {
        if (!selectedQuestion) return;
        try {
            const response = await mcqService.deleteQuestion(selectedQuestion.question_id || selectedQuestion.id);
            if (response.success) {
                setToast({ message: "Question deleted successfully", type: "success" });
                fetchQuestions();
            } else {
                setToast({ message: response.message || "Failed to delete", type: "error" });
            }
        } catch (error) {
            setToast({ message: "An error occurred", type: "error" });
        } finally {
            setShowDeleteModal(false);
            setSelectedQuestion(null);
        }
    };

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= pagination.totalPages) {
            setPagination(prev => ({ ...prev, page: newPage }));
        }
    };

    return (
        <>
            <Breadcrumb pageName="MCQ Questions" />

            <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                <div className="flex justify-between items-center p-4 sm:p-6 border-b border-stroke dark:border-dark-3">
                    <h4 className="text-xl font-semibold text-black dark:text-white">
                        Questions List
                    </h4>
                    <Link
                        href="/admin/mcq/questions/add"
                        className="inline-flex items-center justify-center gap-2.5 rounded-md bg-primary py-2 px-6 text-center font-medium text-white hover:bg-opacity-90 lg:px-8 xl:px-10"
                    >
                        <FiPlus /> Add New Question
                    </Link>
                </div>

                <div className="p-4 sm:p-7.5">
                    <div className="max-w-full overflow-x-auto">
                        <table className="w-full table-auto">
                            <thead>
                                <tr className="border-b border-stroke dark:border-dark-3">
                                    <th className="px-4 py-3 text-left text-sm font-medium text-black dark:text-white">S.No</th>
                                    <th className="px-4 py-3 text-left text-sm font-medium text-black dark:text-white">Question</th>
                                    <th className="px-4 py-3 text-left text-sm font-medium text-black dark:text-white">Category</th>
                                    <th className="px-4 py-3 text-left text-sm font-medium text-black dark:text-white">Status</th>
                                    <th className="px-4 py-3 text-right text-sm font-medium text-black dark:text-white">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan={5} className="py-10 text-center text-black dark:text-white">
                                            <div className="flex flex-col items-center justify-center">
                                                <div className="h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                                                <p className="mt-4 text-dark-5">Loading questions...</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (questions || []).length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-body-sm text-dark-4 dark:text-dark-6">
                                            No questions found.
                                        </td>
                                    </tr>
                                ) : (
                                    questions.map((question: any) => {
                                        // Extremely robust ID resolution to handle various backend formats
                                        const qId = question.question_id || question.id || question.questionId || question.ID || question._id;
                                        return (
                                            <tr key={qId} className="border-b border-stroke dark:border-dark-3 hover:bg-gray-2 dark:hover:bg-dark-2">
                                                <td className="px-4 py-3">
                                                    <p className="text-sm text-black dark:text-white">
                                                        {(pagination.page - 1) * pagination.limit + questions.indexOf(question) + 1}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="text-sm text-black dark:text-white">{question.question_text}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="text-sm text-black dark:text-white capitalize">{(question.category || '').replace('_', ' ')}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${question.is_active ? "bg-green-light-7 text-green" : "bg-red-light-5 text-red"
                                                        }`}>
                                                        {question.is_active ? "Active" : "Inactive"}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center justify-end space-x-3.5">
                                                        <Link href={`/admin/mcq/questions/edit/${qId}`} className="hover:text-primary">
                                                            <FiEdit size={18} />
                                                        </Link>
                                                        <button className="hover:text-danger" onClick={() => handleDeleteClick(question)}>
                                                            <FiTrash2 size={18} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination UI */}
                    {!loading && pagination.totalPages > 1 && (
                        <div className="mt-6 flex flex-col items-center justify-between gap-4 sm:flex-row">
                            <p className="text-sm font-medium text-black dark:text-white">
                                Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} entries
                            </p>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => handlePageChange(pagination.page - 1)}
                                    disabled={pagination.page === 1}
                                    className="flex h-9 w-9 items-center justify-center rounded-md border border-stroke bg-white text-black hover:bg-gray-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-dark-3 dark:bg-dark-2 dark:text-white dark:hover:bg-dark-3"
                                >
                                    <FiChevronLeft />
                                </button>
                                {[...Array(pagination.totalPages)].map((_, i) => {
                                    const pageNum = i + 1;
                                    // Show first, last, and pages around current
                                    if (
                                        pageNum === 1 ||
                                        pageNum === pagination.totalPages ||
                                        (pageNum >= pagination.page - 1 && pageNum <= pagination.page + 1)
                                    ) {
                                        return (
                                            <button
                                                key={pageNum}
                                                onClick={() => handlePageChange(pageNum)}
                                                className={`flex h-9 w-9 items-center justify-center rounded-md border text-sm font-medium transition ${pagination.page === pageNum
                                                    ? 'border-primary bg-primary text-white'
                                                    : 'border-stroke bg-white text-black hover:bg-gray-2 dark:border-dark-3 dark:bg-dark-2 dark:text-white dark:hover:bg-dark-3'
                                                    }`}
                                            >
                                                {pageNum}
                                            </button>
                                        );
                                    } else if (
                                        pageNum === pagination.page - 2 ||
                                        pageNum === pagination.page + 2
                                    ) {
                                        return <span key={pageNum} className="px-1 text-dark-4 dark:text-dark-6">...</span>;
                                    }
                                    return null;
                                })}
                                <button
                                    onClick={() => handlePageChange(pagination.page + 1)}
                                    disabled={pagination.page === pagination.totalPages}
                                    className="flex h-9 w-9 items-center justify-center rounded-md border border-stroke bg-white text-black hover:bg-gray-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-dark-3 dark:bg-dark-2 dark:text-white dark:hover:bg-dark-3"
                                >
                                    <FiChevronRight />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <ConfirmationModal
                open={showDeleteModal}
                onCancel={() => setShowDeleteModal(false)}
                onConfirm={confirmDelete}
                type="danger"
                title="Delete Question"
                message={`Are you sure you want to delete question ID ${selectedQuestion?.question_id || selectedQuestion?.id}? This action cannot be undone.`}
            />

            {toast && (
                <Toast
                    open={!!toast}
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}
        </>
    );
}
