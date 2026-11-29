'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { mcqService } from '@/services/api/mcq.service';
import { MCQUserResult } from '@/types/mcq';
import { Toast } from '@/components/ui/Toast';
import { FiChevronLeft, FiChevronRight, FiEye } from 'react-icons/fi';

export default function MCQUserResultsPage() {
    const [results, setResults] = useState<MCQUserResult[]>([]);
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    // Pagination state
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0
    });

    const fetchResults = useCallback(async () => {
        setLoading(true);
        try {
            const response = await mcqService.getUserResults({ page: pagination.page, limit: pagination.limit });
            if (response.success && response.data) {
                // Compatibility for both plain array and paginated object
                if (Array.isArray(response.data)) {
                    setResults(response.data);
                    setPagination(prev => ({ ...prev, total: response.data!.length, totalPages: 1 }));
                } else {
                    const { questions, total, page, totalPages } = response.data as any;
                    setResults(questions || (response.data as any).results || []);
                    setPagination(prev => ({
                        ...prev,
                        total: total || 0,
                        page: page || 1,
                        totalPages: totalPages || 1
                    }));
                }
            } else {
                setToast({ message: response.message || "Failed to fetch results", type: 'error' });
            }
        } catch (error) {
            setToast({ message: "An error occurred while fetching results", type: 'error' });
        } finally {
            setLoading(false);
        }
    }, [pagination.page, pagination.limit]);

    useEffect(() => {
        fetchResults();
    }, [fetchResults]);

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= pagination.totalPages) {
            setPagination(prev => ({ ...prev, page: newPage }));
        }
    };

    return (
        <>
            <Breadcrumb pageName="MCQ User Results" />

            <div className="rounded-[10px] border border-stroke bg-white p-4 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card md:p-6 xl:p-7.5">
                <div className="max-w-full overflow-x-auto">
                    <table className="w-full table-auto">
                        <thead>
                            <tr className="bg-gray-2 text-left dark:bg-dark-2">
                                <th className="px-4 py-4 font-medium text-black dark:text-white">User</th>
                                <th className="px-4 py-4 font-medium text-black dark:text-white">Email/Mobile</th>
                                <th className="px-4 py-4 font-medium text-black dark:text-white">Answers</th>
                                <th className="px-4 py-4 font-medium text-black dark:text-white">Score</th>

                                <th className="px-4 py-4 font-medium text-black dark:text-white">Submitted</th>
                                <th className="px-4 py-4 font-medium text-black dark:text-white text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="py-20 text-center">
                                        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
                                    </td>
                                </tr>
                            ) : results.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-20 text-center text-dark-5">No results found.</td>
                                </tr>
                            ) : (
                                results.map((result) => (
                                    <tr key={result.user_id} className="border-b border-stroke dark:border-dark-3 hover:bg-gray-2 dark:hover:bg-dark-2 transition">
                                        <td className="px-4 py-4">
                                            <p className="text-black dark:text-white font-medium">{result.full_name || 'Unnamed'}</p>
                                            <p className="text-xs text-dark-5">#{result.user_id}</p>
                                        </td>
                                        <td className="px-4 py-4">
                                            <p className="text-sm text-black dark:text-white">{result.email}</p>
                                            <p className="text-xs text-dark-5">{result.mobile_number}</p>
                                        </td>
                                        <td className="px-4 py-4">
                                            <span className="rounded-full bg-primary bg-opacity-10 px-3 py-1 text-xs font-medium text-primary">
                                                {result.total_answers}
                                            </span>
                                        </td>
                                        <td className="px-4 py-4">
                                            <p className="text-sm font-semibold text-black dark:text-white">
                                                {result.personality_score !== null ? `${result.personality_score}%` : 'N/A'}
                                            </p>
                                        </td>

                                        <td className="px-4 py-4">
                                            <p className="text-sm text-black dark:text-white">
                                                {result.last_calculated_at ? new Date(result.last_calculated_at).toLocaleDateString() : 'N/A'}
                                            </p>
                                        </td>
                                        <td className="px-4 py-4 text-center">
                                            <Link
                                                href={`/admin/mcq/user-results/${result.user_id}`}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-stroke text-primary hover:bg-primary hover:text-white dark:border-dark-3 transition"
                                                title="View Details"
                                            >
                                                <FiEye size={16} />
                                            </Link>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls */}
                {!loading && pagination.totalPages > 1 && (
                    <div className="mt-4 flex items-center justify-between border-t border-stroke pt-4 dark:border-dark-3">
                        <p className="text-sm text-dark-4 dark:text-dark-6">
                            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} results)
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => handlePageChange(pagination.page - 1)}
                                disabled={pagination.page === 1}
                                className="flex h-9 w-9 items-center justify-center rounded-md border border-stroke bg-white text-black hover:bg-gray-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-dark-3 dark:bg-dark-2 dark:text-white dark:hover:bg-dark-3"
                            >
                                <FiChevronLeft />
                            </button>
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
