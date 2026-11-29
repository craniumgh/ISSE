'use client';

import { useEffect, useState, useCallback } from 'react';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { faqService, FAQ, FAQStatistics, CreateFAQData, UpdateFAQData } from '@/services/api/faq.service';
import { Toast } from '@/components/ui/Toast';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { BaseModal } from '@/components/ui/BaseModal';

const CATEGORIES = [
    { value: 'general', label: 'General Questions' },
    { value: 'subscription', label: 'Subscription & Payments' },
    { value: 'matches', label: 'Matches & Compatibility' },
    { value: 'profile', label: 'Profile & Account' },
    { value: 'technical', label: 'Technical Support' },
];

export default function FAQManagementPage() {
    const [faqs, setFaqs] = useState<FAQ[]>([]);
    const [statistics, setStatistics] = useState<FAQStatistics | null>(null);
    const [loading, setLoading] = useState(true);
    const [statsLoading, setStatsLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<string>('');
    const [selectedStatus, setSelectedStatus] = useState<string>('');
    const [searchQuery, setSearchQuery] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingFAQ, setEditingFAQ] = useState<FAQ | null>(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deletingFAQ, setDeletingFAQ] = useState<FAQ | null>(null);
    const [expandedFAQId, setExpandedFAQId] = useState<number | null>(null);

    const [formData, setFormData] = useState<CreateFAQData>({
        question: '',
        answer: '',
        category: 'general',
        display_order: 1,
        is_active: 1,
    });

    const [formErrors, setFormErrors] = useState<{ question?: string; answer?: string; display_order?: string }>({});

    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'success',
    });

    // Fetch FAQs
    const fetchFAQs = useCallback(async () => {
        try {
            setLoading(true);
            const filters: any = {};
            if (selectedCategory) filters.category = selectedCategory;
            if (selectedStatus !== '') filters.is_active = parseInt(selectedStatus);
            if (searchQuery) filters.search = searchQuery;

            const response = await faqService.getFAQs(filters);
            if (response.success && response.data) {
                // Access nested faqs array
                const faqsData = (response.data as any).faqs || response.data;
                if (Array.isArray(faqsData)) {
                    setFaqs(faqsData);
                } else {
                    setFaqs([]);
                }
            } else {
                setFaqs([]);
            }
        } catch (error: any) {
            setFaqs([]);
            setToast({
                open: true,
                message: error.message || 'Failed to fetch FAQs',
                type: 'error',
            });
        } finally {
            setLoading(false);
        }
    }, [selectedCategory, selectedStatus, searchQuery]);

    // Fetch Statistics
    const fetchStatistics = useCallback(async () => {
        try {
            setStatsLoading(true);
            const response = await faqService.getFAQStatistics();
            if (response.success && response.data) {
                // Check if statistics is nested
                const statsData = (response.data as any).statistics || response.data;
                setStatistics({
                    total_faqs: statsData.total || 0,
                    active_faqs: statsData.active || 0,
                    inactive_faqs: statsData.inactive || 0,
                    categories: statsData.categories || []
                });
            }
        } catch (error: any) {
            console.error('Failed to fetch statistics', error);
        } finally {
            setStatsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchFAQs();
        fetchStatistics();
    }, [fetchFAQs, fetchStatistics]);

    // Handle Create/Update FAQ
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        console.log('[FAQ] Submit button clicked. Form data:', formData);

        // Guard against double submission
        if (submitting) {
            console.warn('[FAQ] Already submitting, ignoring duplicate click.');
            return;
        }

        // --- Validation ---
        console.log('[FAQ] Running validation...');
        const errors: { question?: string; answer?: string; display_order?: string } = {};

        if (!formData.question.trim()) {
            console.warn('[FAQ] Validation failed: Question is empty.');
            errors.question = 'Question is required';
        } else if (formData.question.trim().length < 3) {
            console.warn('[FAQ] Validation failed: Question too short.');
            errors.question = 'Question must be at least 3 characters long';
        }

        if (!formData.answer.trim()) {
            console.warn('[FAQ] Validation failed: Answer is empty.');
            errors.answer = 'Answer is required';
        } else if (formData.answer.trim().length < 5) {
            console.warn('[FAQ] Validation failed: Answer too short.');
            errors.answer = 'Answer must be at least 5 characters long';
        }

        // Explicit NaN check — parseInt('') returns NaN which bypasses < 1 comparison
        if (isNaN(formData.display_order) || formData.display_order < 1) {
            console.warn('[FAQ] Validation failed: Display order invalid:', formData.display_order);
            errors.display_order = 'Display order must be a number of at least 1';
        }

        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            return;
        }

        setFormErrors({});
        console.log('[FAQ] Validation passed. Triggering API request...');

        try {
            setSubmitting(true);

            if (editingFAQ) {
                console.log('[FAQ] Updating FAQ ID:', editingFAQ.faq_id);
                const response = await faqService.updateFAQ(editingFAQ.faq_id, formData);
                console.log('[FAQ] Update response:', response);
                if (response.success) {
                    setToast({ open: true, message: 'FAQ updated successfully', type: 'success' });
                } else {
                    console.error('[FAQ] Update failed:', response.message);
                    setToast({ open: true, message: response.message || 'Failed to update FAQ', type: 'error' });
                    return;
                }
            } else {
                console.log('[FAQ] Creating new FAQ...');
                const response = await faqService.createFAQ(formData);
                console.log('[FAQ] Create response:', response);
                if (response.success) {
                    setToast({ open: true, message: 'FAQ created successfully', type: 'success' });
                } else {
                    console.error('[FAQ] Create failed:', response.message);
                    setToast({ open: true, message: response.message || 'Failed to create FAQ', type: 'error' });
                    return;
                }
            }

            // Success cleanup
            setShowModal(false);
            setEditingFAQ(null);
            setFormErrors({});
            setFormData({ question: '', answer: '', category: 'general', display_order: 1, is_active: 1 });
            fetchFAQs();
            fetchStatistics();
        } catch (error: any) {
            console.error('[FAQ] Exception during submit:', error);
            setToast({ open: true, message: error.message || 'Operation failed', type: 'error' });
        } finally {
            setSubmitting(false);
        }
    };

    // Handle Edit
    const handleEdit = (faq: FAQ) => {
        setEditingFAQ(faq);
        setFormData({
            question: faq.question,
            answer: faq.answer,
            category: faq.category,
            display_order: faq.display_order,
            is_active: faq.is_active,
        });
        setShowModal(true);
    };

    // Handle Delete
    const handleDelete = async () => {
        if (!deletingFAQ) return;

        try {
            const response = await faqService.deleteFAQ(deletingFAQ.faq_id);
            if (response.success) {
                setToast({
                    open: true,
                    message: 'FAQ deleted successfully',
                    type: 'success',
                });
                fetchFAQs();
                fetchStatistics();
            }
        } catch (error: any) {
            setToast({
                open: true,
                message: error.message || 'Failed to delete FAQ',
                type: 'error',
            });
        } finally {
            setShowDeleteModal(false);
            setDeletingFAQ(null);
        }
    };

    // Handle Toggle Status
    const handleToggleStatus = async (faq: FAQ) => {
        try {
            const newStatus = faq.is_active === 1 ? 0 : 1;
            const response = await faqService.toggleFAQStatus(faq.faq_id, newStatus);
            if (response.success) {
                setToast({
                    open: true,
                    message: `FAQ ${newStatus === 1 ? 'activated' : 'deactivated'} successfully`,
                    type: 'success',
                });
                fetchFAQs();
                fetchStatistics();
            }
        } catch (error: any) {
            setToast({
                open: true,
                message: error.message || 'Failed to update status',
                type: 'error',
            });
        }
    };

    // Get category label
    const getCategoryLabel = (category: string) => {
        return CATEGORIES.find(c => c.value === category)?.label || category;
    };

    return (
        <>
            <Breadcrumb pageName="📚 FAQ Management" />

            {/* Statistics Cards */}
            <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark dark:shadow-card">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-body-sm font-medium text-dark-4 dark:text-dark-6">Total FAQs</p>
                            <h3 className="mt-2 text-heading-5 font-bold text-dark dark:text-white">
                                {statsLoading ? '...' : statistics?.total_faqs || 0}
                            </h3>
                        </div>
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                            <svg className="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                    </div>
                </div>

                <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark dark:shadow-card">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-body-sm font-medium text-dark-4 dark:text-dark-6">Active FAQs</p>
                            <h3 className="mt-2 text-heading-5 font-bold text-green">
                                {statsLoading ? '...' : statistics?.active_faqs || 0}
                            </h3>
                        </div>
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green/10">
                            <svg className="h-6 w-6 text-green" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                    </div>
                </div>

                <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark dark:shadow-card">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-body-sm font-medium text-dark-4 dark:text-dark-6">Inactive FAQs</p>
                            <h3 className="mt-2 text-heading-5 font-bold text-orange">
                                {statsLoading ? '...' : statistics?.inactive_faqs || 0}
                            </h3>
                        </div>
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange/10">
                            <svg className="h-6 w-6 text-orange" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                            </svg>
                        </div>
                    </div>
                </div>

                <div className="rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark dark:shadow-card">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-body-sm font-medium text-dark-4 dark:text-dark-6">Categories</p>
                            <h3 className="mt-2 text-heading-5 font-bold text-blue">
                                {statsLoading ? '...' : statistics?.categories?.length || 0}
                            </h3>
                        </div>
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue/10">
                            <svg className="h-6 w-6 text-blue" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                            </svg>
                        </div>
                    </div>
                </div>
            </div>

            {/* Filters and Create Button */}
            <div className="mb-6 rounded-[10px] border border-stroke bg-white p-6 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex flex-1 flex-col gap-4 md:flex-row">
                        {/* Search */}
                        <div className="flex-1">
                            <input
                                type="text"
                                placeholder="Search FAQs..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full rounded-lg border border-stroke px-4 py-2.5 text-body-sm outline-none focus-visible:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                            />
                        </div>

                        {/* Category Filter */}
                        <select
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                            className="rounded-lg border border-stroke px-4 py-2.5 text-body-sm outline-none focus-visible:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                        >
                            <option value="">All Categories</option>
                            {CATEGORIES.map(cat => (
                                <option key={cat.value} value={cat.value}>{cat.label}</option>
                            ))}
                        </select>

                        {/* Status Filter */}
                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className="rounded-lg border border-stroke px-4 py-2.5 text-body-sm outline-none focus-visible:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                        >
                            <option value="">All Status</option>
                            <option value="1">Active</option>
                            <option value="0">Inactive</option>
                        </select>
                    </div>

                    {/* Create Button */}
                    <button
                        onClick={() => {
                            console.log('[FAQ] Open create modal clicked. Current FAQ count:', faqs.length);
                            setEditingFAQ(null);
                            setFormData({
                                question: '',
                                answer: '',
                                category: 'general',
                                // Use faqs.length safely; if empty/not loaded, default to 1
                                display_order: faqs.length > 0 ? faqs.length + 1 : 1,
                                is_active: 1,
                            });
                            setShowModal(true);
                        }}
                        className="rounded-lg bg-primary px-6 py-2.5 font-semibold text-white hover:bg-primary-dark transition"
                    >
                        + Create FAQ
                    </button>
                </div>
            </div>

            {/* FAQ List */}
            <div className="rounded-[10px] border border-stroke bg-white shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card">
                <div className="border-b border-stroke px-6 py-4 dark:border-dark-3">
                    <h3 className="text-heading-6 font-bold text-dark dark:text-white">
                        FAQs ({faqs.length})
                    </h3>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <div className="text-center">
                            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                            <p className="mt-4 text-dark-5">Loading FAQs...</p>
                        </div>
                    </div>
                ) : faqs.length === 0 ? (
                    <div className="p-12 text-center">
                        <p className="text-body-sm text-dark-4 dark:text-dark-6">No FAQs found</p>
                    </div>
                ) : (
                    <div className="p-6">
                        <div className="space-y-4">
                            {faqs.map((faq) => (
                                <div key={faq.faq_id} className="rounded-lg border border-stroke dark:border-dark-3 bg-gray-2 dark:bg-dark-2 p-5">
                                    <div className="flex items-start justify-between gap-4 mb-3">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <h4 className="text-lg font-bold text-dark dark:text-white">
                                                    {faq.question}
                                                </h4>
                                                <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold bg-blue-100 text-blue-700 border border-blue-200">
                                                    {getCategoryLabel(faq.category)}
                                                </span>
                                                <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${faq.is_active === 1
                                                    ? 'bg-green/10 text-green border border-green/20'
                                                    : 'bg-orange/10 text-orange border border-orange/20'
                                                    }`}>
                                                    {faq.is_active === 1 ? 'Active' : 'Inactive'}
                                                </span>
                                            </div>

                                            {expandedFAQId === faq.faq_id ? (
                                                <p className="text-sm text-dark-4 dark:text-dark-6 whitespace-pre-wrap">
                                                    {faq.answer}
                                                </p>
                                            ) : (
                                                <p className="text-sm text-dark-4 dark:text-dark-6 line-clamp-2">
                                                    {faq.answer}
                                                </p>
                                            )}

                                            <button
                                                onClick={() => setExpandedFAQId(expandedFAQId === faq.faq_id ? null : faq.faq_id)}
                                                className="mt-2 text-xs text-primary hover:underline"
                                            >
                                                {expandedFAQId === faq.faq_id ? 'Show Less' : 'Read More'}
                                            </button>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {/* Toggle Status */}
                                            <button
                                                onClick={() => handleToggleStatus(faq)}
                                                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${faq.is_active === 1
                                                    ? 'bg-orange/10 text-orange hover:bg-orange/20'
                                                    : 'bg-green/10 text-green hover:bg-green/20'
                                                    }`}
                                                title={faq.is_active === 1 ? 'Deactivate' : 'Activate'}
                                            >
                                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    {faq.is_active === 1 ? (
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                                    ) : (
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                    )}
                                                </svg>
                                            </button>

                                            {/* Edit Button */}
                                            <button
                                                onClick={() => handleEdit(faq)}
                                                className="rounded-lg bg-blue/10 text-blue px-3 py-2 text-sm font-medium hover:bg-blue/20 transition"
                                            >
                                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                </svg>
                                            </button>

                                            {/* Delete Button */}
                                            <button
                                                onClick={() => {
                                                    setDeletingFAQ(faq);
                                                    setShowDeleteModal(true);
                                                }}
                                                className="rounded-lg bg-red/10 text-red px-3 py-2 text-sm font-medium hover:bg-red/20 transition"
                                            >
                                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="text-xs text-dark-4 dark:text-dark-6">
                                        Display Order: {faq.display_order}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Create/Edit Modal */}
            <BaseModal
                isOpen={showModal}
                onClose={() => {
                    setShowModal(false);
                    setEditingFAQ(null);
                    setFormErrors({});
                }}
                containerClassName="p-8"
            >
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-dark dark:text-white">
                        {editingFAQ ? '📝 Edit FAQ' : '✨ Create New FAQ'}
                    </h3>
                </div>

                {Object.keys(formErrors).length > 0 && (
                    <div className="mb-6 rounded-lg bg-red-light-5 p-4 border border-red dark:bg-red-900/20">
                        <div className="flex items-center gap-3 text-red font-medium">
                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>Please fix the errors below to continue</span>
                        </div>
                        <ul className="mt-2 list-disc list-inside text-xs text-red opacity-80 pl-8">
                            {Object.values(formErrors).map((err, i) => (
                                <li key={i}>{err}</li>
                            ))}
                        </ul>
                    </div>
                )}

                <form onSubmit={(e) => { e.preventDefault(); handleSubmit(e); }}>
                    <div className="space-y-6">
                        {/* Question */}
                        <div>
                            <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">
                                Question *
                            </label>
                            <textarea
                                value={formData.question}
                                onChange={(e) => {
                                    setFormData({ ...formData, question: e.target.value });
                                    if (formErrors.question) setFormErrors(prev => ({ ...prev, question: undefined }));
                                }}
                                required
                                rows={2}
                                className={`w-full rounded-lg border px-4 py-3 text-body-sm outline-none focus-visible:border-primary dark:bg-dark-2 dark:text-white transition-all ${formErrors.question ? 'border-red bg-red-light-5/10' : 'border-stroke dark:border-dark-3'
                                    }`}
                                placeholder="Enter FAQ question (min. 3 characters)"
                            />
                            {formErrors.question && (
                                <p className="mt-1 text-xs font-medium text-red">{formErrors.question}</p>
                            )}
                        </div>

                        {/* Answer */}
                        <div>
                            <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">
                                Answer *
                            </label>
                            <textarea
                                value={formData.answer}
                                onChange={(e) => {
                                    setFormData({ ...formData, answer: e.target.value });
                                    if (formErrors.answer) setFormErrors(prev => ({ ...prev, answer: undefined }));
                                }}
                                required
                                rows={5}
                                className={`w-full rounded-lg border px-4 py-3 text-body-sm outline-none focus-visible:border-primary dark:bg-dark-2 dark:text-white transition-all ${formErrors.answer ? 'border-red bg-red-light-5/10' : 'border-stroke dark:border-dark-3'
                                    }`}
                                placeholder="Enter FAQ answer (min. 5 characters)"
                            />
                            {formErrors.answer && (
                                <p className="mt-1 text-xs font-medium text-red">{formErrors.answer}</p>
                            )}
                        </div>

                        {/* Category and Display Order */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">
                                    Category *
                                </label>
                                <select
                                    value={formData.category}
                                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                    required
                                    className="w-full rounded-lg border border-stroke px-4 py-3 text-body-sm outline-none focus-visible:border-primary dark:border-dark-3 dark:bg-dark-2 dark:text-white"
                                >
                                    {CATEGORIES.map(cat => (
                                        <option key={cat.value} value={cat.value}>{cat.label}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-body-sm font-medium text-dark dark:text-white">
                                    Display Order *
                                </label>
                                <input
                                    type="number"
                                    value={isNaN(formData.display_order) ? '' : formData.display_order}
                                    onChange={(e) => {
                                        const parsed = Number(e.target.value);
                                        setFormData({ ...formData, display_order: e.target.value === '' ? NaN : parsed });
                                        if (formErrors.display_order) setFormErrors(prev => ({ ...prev, display_order: undefined }));
                                    }}
                                    required
                                    min={1}
                                    className={`w-full rounded-lg border px-4 py-3 text-body-sm outline-none focus-visible:border-primary dark:bg-dark-2 dark:text-white ${formErrors.display_order ? 'border-red' : 'border-stroke dark:border-dark-3'
                                        }`}
                                />
                                {formErrors.display_order && (
                                    <p className="mt-1 text-xs font-medium text-red">{formErrors.display_order}</p>
                                )}
                            </div>
                        </div>

                        {/* Active Status */}
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="is_active"
                                checked={formData.is_active === 1}
                                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked ? 1 : 0 })}
                                className="h-5 w-5 rounded border-stroke"
                            />
                            <label htmlFor="is_active" className="text-body-sm font-medium text-dark dark:text-white">
                                Active
                            </label>
                        </div>
                    </div>

                    <div className="mt-6 flex gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setShowModal(false);
                                setEditingFAQ(null);
                            }}
                            className="flex-1 rounded-lg border border-stroke px-4 py-2.5 font-medium text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3 transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={(e) => {
                                console.log('[FAQ] Submit button clicked manually');
                                handleSubmit(e as any);
                            }}
                            disabled={submitting}
                            className="flex-1 rounded-lg bg-primary px-4 py-2.5 font-bold text-white shadow-md hover:bg-primary-dark transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed hover:shadow-lg"
                        >
                            {submitting ? (
                                <span className="inline-flex items-center justify-center gap-2">
                                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-solid border-white border-r-transparent" />
                                    {editingFAQ ? 'Updating...' : 'Creating...'}
                                </span>
                            ) : (
                                editingFAQ ? 'Update FAQ' : 'Create FAQ'
                            )}
                        </button>
                    </div>
                </form>
            </BaseModal>

            {/* Delete Confirmation Modal */}
            <ConfirmationModal
                open={showDeleteModal}
                title="Delete FAQ"
                message={`Are you sure you want to delete this FAQ? This action cannot be undone.`}
                type="danger"
                confirmText="Delete"
                cancelText="Cancel"
                onConfirm={handleDelete}
                onCancel={() => {
                    setShowDeleteModal(false);
                    setDeletingFAQ(null);
                }}
            />

            {/* Toast */}
            <Toast
                open={toast.open}
                message={toast.message}
                type={toast.type}
                onClose={() => setToast({ ...toast, open: false })}
            />
        </>
    );
}
