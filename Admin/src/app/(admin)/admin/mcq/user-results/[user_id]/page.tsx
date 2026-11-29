'use client';

import { useEffect, useState, use } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { mcqService } from '@/services/api/mcq.service';
import { UserMCQDetails } from '@/types/mcq';
import { FiArrowLeft, FiCheckCircle } from 'react-icons/fi';
import Link from 'next/link';

export default function UserMCQDetailPage({ params }: { params: Promise<{ user_id: string }> }) {
    const { user_id } = use(params);
    const [details, setDetails] = useState<UserMCQDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchDetails = async () => {
            setLoading(true);
            try {
                const response = await mcqService.getUserMCQDetails(Number(user_id));
                if (response.success && response.data) {
                    setDetails(response.data);
                } else {
                    setError(response.message || "Failed to fetch details");
                }
            } catch (err) {
                setError("An error occurred while fetching details");
            } finally {
                setLoading(false);
            }
        };

        fetchDetails();
    }, [user_id]);

    if (loading) return (
        <div className="flex h-screen items-center justify-center">
            <div className="h-16 w-16 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
        </div>
    );

    if (error || !details) return (
        <div className="p-10 text-center text-red-600 dark:text-red-400">
            {error || "User details not found."}
        </div>
    );

    return (
        <>
            <div className="mb-6 flex items-center justify-between">
                <Breadcrumb pageName="User MCQ Detail" />
                <Link
                    href="/admin/mcq/user-results"
                    className="flex items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-black shadow-1 hover:bg-gray-2 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-2 transition"
                >
                    <FiArrowLeft size={16} /> Back to List
                </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                <div className="xl:col-span-1">
                    <div className="rounded-[10px] border border-stroke bg-white p-7.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                        <h4 className="mb-4 text-xl font-semibold text-black dark:text-white">User Summary</h4>
                        <div className="flex flex-col gap-3">

                            <div>
                                <span className="text-sm text-dark-4 dark:text-dark-6">Personality Score</span>
                                <p className="font-medium text-black dark:text-white">{details.summary.personality_score}</p>
                            </div>
                            <div>
                                <span className="text-sm text-dark-4 dark:text-dark-6">Submission Date</span>
                                <p className="font-medium text-black dark:text-white">
                                    {details.summary.last_calculated_at ? new Date(details.summary.last_calculated_at).toLocaleString() : 'N/A'}
                                </p>
                            </div>
                            <div>
                                <span className="text-sm text-dark-4 dark:text-dark-6">Total Answers</span>
                                <p className="font-medium text-black dark:text-white">{details.summary.total_questions_answered}</p>
                            </div>
                            <div>
                                <span className="text-sm text-dark-4 dark:text-dark-6">Compatibility Tags</span>
                                <div className="mt-1 flex flex-wrap gap-2">
                                    {(details.summary.compatibility_tags || []).length > 0 ? (
                                        details.summary.compatibility_tags.map(tag => (
                                            <span key={tag} className="rounded bg-primary bg-opacity-10 px-2 py-0.5 text-xs font-medium text-primary capitalize">
                                                {tag}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-xs text-dark-5">No tags calculated yet.</span>
                                    )}
                                </div>
                            </div>
                            {details.summary.personality_summary && (
                                <div className="mt-3 border-t border-stroke pt-3 dark:border-dark-3">
                                    <span className="text-sm text-dark-4 dark:text-dark-6">AI Summary</span>
                                    <p className="mt-1 text-sm text-black dark:text-white leading-relaxed">
                                        {details.summary.personality_summary}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="xl:col-span-2">
                    <div className="rounded-[10px] border border-stroke bg-white p-7.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                        <h4 className="mb-6 text-xl font-semibold text-black dark:text-white">Answers History</h4>
                        <div className="flex flex-col gap-6">
                            {details.answers.map((answer, index) => (
                                <div key={answer.answer_id} className="border-b border-stroke pb-6 last:border-0 last:pb-0 dark:border-dark-3">
                                    <div className="flex gap-4">
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary bg-opacity-10 text-primary font-bold">
                                            {index + 1}
                                        </div>
                                        <div className="flex flex-col w-full">
                                            <div className="flex justify-between items-start mb-2">
                                                <p className="font-medium text-black dark:text-white">{answer.question_text}</p>
                                                <span className="text-[10px] text-dark-5 bg-gray-2 dark:bg-dark-2 px-2 py-0.5 rounded uppercase">
                                                    {answer.category.replace('_', ' ')}
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {(answer.question_options || []).map((opt) => (
                                                    <div key={opt.option} className="flex items-center">
                                                        <span className={`flex w-full items-center gap-3 rounded-lg border px-4 py-2 text-sm transition ${answer.selected_option === opt.option
                                                            ? 'border-primary bg-primary bg-opacity-10 text-primary font-semibold'
                                                            : 'border-stroke dark:border-dark-3 text-dark-4 dark:text-dark-6'
                                                            }`}>
                                                            <span className="font-bold">{opt.option}:</span> {opt.text}
                                                            {answer.selected_option === opt.option && <FiCheckCircle className="ml-auto" />}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
