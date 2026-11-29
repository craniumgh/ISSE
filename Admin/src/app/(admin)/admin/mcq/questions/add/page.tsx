'use client';

import { use, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { mcqService } from '@/services/api/mcq.service';
import { MCQQuestion, MCQOption } from '@/types/mcq';
import { FiArrowLeft, FiSave, FiPlus, FiTrash2 } from 'react-icons/fi';
import Link from 'next/link';
import { Toast } from '@/components/ui/Toast';
import { useToast } from '@/hooks/useToast';

export default function AddEditMCQPage({ params }: { params?: Promise<{ question_id: string }> }) {
    const router = useRouter();
    const { toast, showSuccess, showError, hideToast } = useToast();
    const resolvedParams = params ? use(params) : null;
    const isEdit = !!resolvedParams?.question_id;

    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);

    const [formData, setFormData] = useState<Partial<MCQQuestion>>({
        question_text: '',
        category: 'lifestyle',
        is_active: true,
        is_required: true,
        display_order: 1,
        scoring_weight: "1.00",
        options: [
            { option: '1', text: '', value: '' },
            { option: '2', text: '', value: '' }
        ]
    });

    const fetchQuestion = useCallback(async () => {
        if (!isEdit || !resolvedParams?.question_id) return;

        setLoading(true);
        try {
            const response = await mcqService.getQuestionById(resolvedParams.question_id);
            if (response.success && response.data) {
                const data = response.data;
                // Ensure options is an array
                if (data.options && !Array.isArray(data.options)) {
                    // If it was the old object format, convert it
                    const optsObj = data.options as any;
                    data.options = Object.keys(optsObj).map(key => ({
                        option: key,
                        text: optsObj[key],
                        value: (data as any).trait_mapping?.[key] || ''
                    }));
                }

                // Handle is_active as number or boolean and map backend fields to form fields
                setFormData({
                    ...data,
                    question_text: data.question_text_en || data.question_text, // Map from backend format
                    is_active: data.is_active === 1 || data.is_active === true,
                    is_required: data.is_required === 1 || data.is_required === true,
                });
            } else {
                showError((response as any).message || response.message || "Failed to fetch question");
            }
        } catch (error: any) {
            console.error("Error fetching question:", error);
            showError(error);
        } finally {
            setLoading(false);
        }
    }, [isEdit, resolvedParams?.question_id, showError]);

    useEffect(() => {
        if (isEdit && resolvedParams?.question_id) {
            fetchQuestion();
        }
    }, [isEdit, resolvedParams?.question_id, fetchQuestion]);

    const handleOptionChange = (index: number, field: keyof MCQOption, value: string) => {
        const newOptions = [...(formData.options || [])];
        newOptions[index] = { ...newOptions[index], [field]: value };
        setFormData({ ...formData, options: newOptions });
    };

    const addOption = () => {
        const nextId = (formData.options?.length || 0) + 1;
        setFormData({
            ...formData,
            options: [...(formData.options || []), { option: String(nextId), text: '', value: '' }]
        });
    };

    const removeOption = (index: number) => {
        const newOptions = (formData.options || []).filter((_, i) => i !== index);
        // Re-index options
        const reindexed = newOptions.map((opt, i) => ({ ...opt, option: String(i + 1) }));
        setFormData({ ...formData, options: reindexed });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            // Check if we have at least 2 options
            if ((formData.options || []).length < 2) {
                showError("At least 2 options are required");
                setSaving(false);
                return;
            }

            // Remove fields that shouldn't be in the payload and map to backend format
            const { id, question_id, created_at, updated_at, question_text, ...rest } = formData as any;
            const payload = {
                ...rest,
                question_text: question_text, // Backend requires question_text
                question_text_en: question_text, // Backend also requires question_text_en
                is_active: !!formData.is_active,
                is_required: !!formData.is_required,
                scoring_weight: formData.scoring_weight || "1.00"
            };

            const qId = resolvedParams?.question_id;
            const response = isEdit && qId
                ? await mcqService.editQuestion(qId, payload as MCQQuestion)
                : await mcqService.addQuestion(payload as MCQQuestion);

            if (response.success || (response as any).status === 'success' || (response as any).statusCode === 200 || (response as any).statusCode === 201) {
                router.push(`/admin/mcq/questions?success=${isEdit ? 'updated' : 'added'}`);
            } else {
                showError((response as any).message || "Failed to save");
            }
        } catch (error: any) {
            console.error("Error saving question:", error);
            showError(error);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return (
        <div className="flex h-screen items-center justify-center">
            <div className="h-16 w-16 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
        </div>
    );

    return (
        <>
            <div className="mb-6 flex items-center justify-between">
                <Breadcrumb pageName={isEdit ? "Edit MCQ Question" : "Add MCQ Question"} />
                <Link
                    href="/admin/mcq/questions"
                    className="flex items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-black shadow-1 hover:bg-gray-2 dark:bg-gray-dark dark:text-white dark:hover:bg-dark-2 transition"
                >
                    <FiArrowLeft /> Back to List
                </Link>
            </div>

            <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                <div className="border-b border-stroke p-4 px-6.5 dark:border-dark-3">
                    <h3 className="font-semibold text-black dark:text-white">
                        Question Details
                    </h3>
                </div>
                <form onSubmit={handleSubmit} className="p-6.5">
                    <div className="mb-4.5">
                        <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                            Question Text <span className="text-meta-1">*</span>
                        </label>
                        <textarea
                            rows={3}
                            placeholder="Enter the question text"
                            className="w-full rounded-lg border-[1.5px] border-stroke bg-transparent px-5 py-3 text-black outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-dark-3 dark:bg-dark-2 dark:text-white dark:focus:border-primary"
                            value={formData.question_text}
                            onChange={(e) => setFormData({ ...formData, question_text: e.target.value })}
                            required
                        />
                    </div>

                    <div className="mb-4.5 grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div>
                            <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                                Category
                            </label>
                            <select
                                className="w-full rounded-lg border-[1.5px] border-stroke bg-transparent px-5 py-3 text-black outline-none transition focus:border-primary active:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                value={formData.category}
                                onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                            >
                                <option value="relationship_values">Relationship Values</option>
                                <option value="marriage_mindset">Marriage Mindset</option>
                                <option value="partner_traits">Partner Traits</option>
                                <option value="conflict_resolution">Conflict Resolution</option>
                                <option value="lifestyle">Lifestyle</option>
                                <option value="communication">Communication</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div className="flex gap-6">
                            <div className="flex flex-col">
                                <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                                    Status
                                </label>
                                <div className="flex items-center gap-4 py-3">
                                    <label className="relative flex cursor-pointer select-none items-center gap-2">
                                        <input
                                            type="checkbox"
                                            className="h-5 w-5 rounded border-stroke"
                                            checked={!!formData.is_active}
                                            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                                        />
                                        <span className="text-black dark:text-white text-sm">Active</span>
                                    </label>
                                </div>
                            </div>
                            <div className="flex flex-col">
                                <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                                    Required
                                </label>
                                <div className="flex items-center gap-4 py-3">
                                    <label className="relative flex cursor-pointer select-none items-center gap-2">
                                        <input
                                            type="checkbox"
                                            className="h-5 w-5 rounded border-stroke"
                                            checked={!!formData.is_required}
                                            onChange={(e) => setFormData({ ...formData, is_required: e.target.checked })}
                                        />
                                        <span className="text-black dark:text-white text-sm">Yes</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="mb-8 rounded-lg border border-stroke p-4 dark:border-dark-3">
                        <div className="flex justify-between items-center mb-4">
                            <h4 className="font-semibold text-black dark:text-white">Options & Mappings</h4>
                            <button
                                type="button"
                                onClick={addOption}
                                className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                            >
                                <FiPlus /> Add Option
                            </button>
                        </div>

                        <div className="space-y-4">
                            {(formData.options || []).map((opt, index) => (
                                <div key={index} className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end border-b border-stroke pb-4 last:border-0 last:pb-0 dark:border-dark-3">
                                    <div className="md:col-span-1">
                                        <label className="mb-2 block text-xs font-bold text-dark-4 dark:text-dark-6 uppercase">
                                            #{opt.option}
                                        </label>
                                        <div className="h-10 flex items-center justify-center bg-gray-2 dark:bg-dark-2 rounded-lg text-sm font-bold text-black dark:text-white">
                                            {opt.option}
                                        </div>
                                    </div>
                                    <div className="md:col-span-6">
                                        <label className="mb-2 block text-xs font-medium text-dark-4 dark:text-dark-6">
                                            Option Text
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Option description"
                                            className="w-full rounded-lg border-[1.5px] border-stroke bg-transparent px-4 py-2 text-sm text-black outline-none transition focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                            value={opt.text}
                                            onChange={(e) => handleOptionChange(index, 'text', e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="md:col-span-4">
                                        <label className="mb-2 block text-xs font-medium text-dark-4 dark:text-dark-6">
                                            Trait Mapping
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Value/Trait"
                                            className="w-full rounded-lg border-[1.5px] border-stroke bg-transparent px-4 py-2 text-sm text-black outline-none transition focus:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                            value={opt.value}
                                            onChange={(e) => handleOptionChange(index, 'value', e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="md:col-span-1 flex justify-center">
                                        <button
                                            type="button"
                                            onClick={() => removeOption(index)}
                                            className="p-2 text-danger hover:bg-red-light bg-opacity-10 rounded-lg transition"
                                            title="Remove Option"
                                            disabled={(formData.options?.length || 0) <= 2}
                                        >
                                            <FiTrash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={saving}
                        className="flex w-full justify-center gap-2 rounded-lg bg-primary p-3 font-medium text-white hover:bg-opacity-90 transition disabled:bg-opacity-70"
                    >
                        {saving ? (
                            <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                        ) : (
                            <>
                                <FiSave size={20} />
                                {isEdit ? 'Update Question' : 'Save Question'}
                            </>
                        )}
                    </button>
                </form>
            </div>

            <Toast
                open={toast.open}
                message={toast.message}
                type={toast.type}
                onClose={hideToast}
            />
        </>
    );
}
