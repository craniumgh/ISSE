'use client';

import { useEffect, useState } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { mcqService } from '@/services/api/mcq.service';
import { MCQInsights, MCQStatistic } from '@/types/mcq';

export default function MCQInsightsPage() {
    const [insights, setInsights] = useState<MCQInsights | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchInsights = async () => {
        setLoading(true);
        try {
            const response = await mcqService.getInsights();
            if (response.success && response.data) {
                setInsights(response.data);
            }
        } catch (error) {
            console.error("Failed to fetch insights:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchInsights();
    }, []);

    // Group statistics by question
    const groupedStats = (insights?.answer_statistics || []).reduce((acc, stat) => {
        if (!acc[stat.question_id]) {
            acc[stat.question_id] = {
                question_text: stat.question_text,
                category: stat.category,
                options: []
            };
        }
        acc[stat.question_id].options.push(stat);
        return acc;
    }, {} as Record<number, { question_text: string, category: string, options: MCQStatistic[] }>);

    if (loading) return (
        <div className="flex h-screen items-center justify-center">
            <div className="h-16 w-16 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
        </div>
    );

    if (!insights) return <div className="p-10 text-center text-danger dark:text-red-400">Failed to load insights.</div>;

    return (
        <>
            <Breadcrumb pageName="MCQ Insights" />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-4 2xl:gap-7.5 mb-6">
                <StatCard title="Total Responded Users" value={insights.total_users_with_answers ?? 0} />
                <StatCard title="Active Questions" value={insights.total_active_questions ?? 0} />
                <StatCard title="Avg Answers/User" value={(insights.average_answers_per_user ?? 0).toFixed(1)} />
                <StatCard title="Engagement Rate" value={`${Math.min(100, ((insights.average_answers_per_user ?? 0) / (insights.total_active_questions || 1)) * 100).toFixed(0)}%`} />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6 xl:gap-7.5">
                {/* Response Breakdown */}
                <div className="rounded-[10px] border border-stroke bg-white p-7.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <h4 className="mb-6 text-xl font-semibold text-black dark:text-white">Response Breakdown</h4>
                    <div className="flex flex-col gap-4">
                        <div className="border-b border-stroke pb-2 dark:border-dark-3">
                            <h5 className="text-sm font-medium text-black dark:text-white">Question</h5>
                        </div>
                        {groupedStats && Object.entries(groupedStats).map(([qId, data]) => (
                            <div key={qId} className="flex min-h-[140px] flex-col border-b border-stroke pb-4 last:border-0 last:pb-0 dark:border-dark-3">
                                <p className="text-sm font-medium text-black dark:text-white">{data.question_text}</p>
                                <span className="mt-2 inline-flex w-fit rounded bg-gray-2 px-2 py-0.5 text-[10px] font-medium uppercase text-dark-5 dark:bg-dark-2">
                                    {data.category.replace('_', ' ')}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Top Selections */}
                <div className="rounded-[10px] border border-stroke bg-white p-7.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                    <h4 className="mb-6 text-xl font-semibold text-black dark:text-white">Top Selections</h4>
                    <div className="flex flex-col gap-4">
                        <div className="border-b border-stroke pb-2 dark:border-dark-3">
                            <h5 className="text-sm font-medium text-black dark:text-white">Top Options</h5>
                        </div>
                        {groupedStats && Object.entries(groupedStats).map(([qId, data]) => (
                            <div key={qId} className="flex min-h-[140px] flex-col justify-center gap-3 border-b border-stroke pb-4 last:border-0 last:pb-0 dark:border-dark-3">
                                {data.options
                                    .sort((a, b) => b.answer_count - a.answer_count)
                                    .slice(0, 3)
                                    .map((opt, idx) => (
                                        <div key={idx} className="flex flex-col gap-1">
                                            <div className="flex justify-between text-[11px]">
                                                <span className="max-w-[150px] truncate font-medium text-black dark:text-white">
                                                    {opt.option_value || `Option ${opt.selected_option}`}
                                                </span>
                                                <span className="font-bold text-dark-5">{opt.percentage}%</span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-2 dark:bg-dark-2">
                                                <div
                                                    className={`h-full ${idx === 0 ? 'bg-primary' : 'bg-dark-4'}`}
                                                    style={{ width: `${opt.percentage}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
}

function StatCard({ title, value }: { title: string; value: string | number }) {
    return (
        <div className="rounded-[10px] border border-stroke bg-white py-6 px-7.5 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
            <div className="mt-4 flex items-end justify-between">
                <div>
                    <h4 className="text-title-md font-bold text-black dark:text-white">
                        {value}
                    </h4>
                    <span className="text-sm font-medium text-dark-4 dark:text-dark-6">{title}</span>
                </div>
            </div>
        </div>
    );
}
