'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { promoCodeService, PromoCode } from '@/services/api/promo-code.service';
import { subscriptionService, SubscriptionPlan } from '@/services/api/subscription.service';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Toast } from '@/components/ui/Toast';
import dayjs from 'dayjs';

export default function PromoCodes() {
    const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
    const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState<number | null>(null);
    const [confirmationModal, setConfirmationModal] = useState<{
        open: boolean;
        title: string;
        message: string;
        type: 'danger' | 'warning' | 'info';
        onConfirm: () => void;
    }>({
        open: false,
        title: '',
        message: '',
        type: 'warning',
        onConfirm: () => { },
    });
    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'info',
    });

    // Fetch data
    const fetchData = async () => {
        try {
            setLoading(true);
            setError(null);
            const [promoRes, plansRes] = await Promise.all([
                promoCodeService.getAll(),
                subscriptionService.getPlans()
            ]);

            if (promoRes.success && promoRes.data) {
                setPromoCodes(promoRes.data);
            } else {
                setError(promoRes.message || 'Failed to fetch promo codes');
            }

            if (plansRes.success && plansRes.data) {
                setPlans(plansRes.data);
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred while fetching data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // Handle delete
    const handleDelete = (promoId: number) => {
        setConfirmationModal({
            open: true,
            title: 'Delete Promo Code',
            message: 'Are you sure you want to delete this promo code?',
            type: 'danger',
            onConfirm: async () => {
                setConfirmationModal({ ...confirmationModal, open: false });
                try {
                    setActionLoading(promoId);
                    const response = await promoCodeService.delete(promoId);
                    if (response.success) {
                        setToast({ open: true, message: 'Deleted successfully!', type: 'success' });
                        fetchData();
                    } else {
                        setToast({ open: true, message: response.message || 'Failed to delete', type: 'error' });
                    }
                } catch (err: any) {
                    setToast({ open: true, message: err.message || 'An error occurred', type: 'error' });
                } finally {
                    setActionLoading(null);
                }
            },
        });
    };

    // Handle toggle status
    const handleToggleStatus = (promo: PromoCode) => {
        const newStatus = !promo.is_active;
        const action = newStatus ? 'activate' : 'deactivate';

        setConfirmationModal({
            open: true,
            title: `${action.charAt(0).toUpperCase() + action.slice(1)} Promo Code`,
            message: `Are you sure you want to ${action} this promo code?`,
            type: newStatus ? 'info' : 'warning',
            onConfirm: async () => {
                setConfirmationModal({ ...confirmationModal, open: false });
                try {
                    setActionLoading(promo.promo_id);
                    const response = await promoCodeService.toggleStatus(promo.promo_id, newStatus);
                    if (response.success) {
                        setToast({ open: true, message: `Promo code ${action}d successfully!`, type: 'success' });
                        fetchData();
                    } else {
                        setToast({ open: true, message: response.message || 'Failed', type: 'error' });
                    }
                } catch (err: any) {
                    setToast({ open: true, message: err.message || 'An error occurred', type: 'error' });
                } finally {
                    setActionLoading(null);
                }
            },
        });
    };

    const getPlanNames = (planIdsStr: string) => {
        if (!planIdsStr) return 'All Plans';
        const ids = planIdsStr.split(',').map(id => id.trim());
        return plans
            .filter(p => ids.includes(p.plan_id.toString()))
            .map(p => p.plan_name)
            .join(', ') || 'Unknown Plans';
    };

    return (
        <>
            <Breadcrumb pageName="🎫 Promo Codes" />

            <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold text-dark dark:text-white">Manage Coupons & Discounts</h2>
                <Link
                    href="/admin/promo-codes/create"
                    className="rounded-lg bg-primary px-6 py-3 text-white font-medium hover:bg-primary-dark transition shadow-lg shadow-primary/20"
                >
                    + Create New Promo
                </Link>
            </div>

            {loading && (
                <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                        <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
                        <p className="mt-4 text-dark-5">Loading promo codes...</p>
                    </div>
                </div>
            )}

            {error && !loading && (
                <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 border border-red-200 dark:border-red-800 mb-4">
                    <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                    <button onClick={fetchData} className="mt-2 text-sm text-red-600 dark:text-red-400 hover:underline">Retry</button>
                </div>
            )}

            {!loading && !error && (
                <div className="rounded-[10px] bg-white shadow-1 dark:bg-gray-dark dark:shadow-card overflow-hidden">
                    <div className="max-w-full overflow-x-auto">
                        <table className="w-full table-auto">
                            <thead>
                                <tr className="bg-gray-2 text-left dark:bg-dark-2">
                                    <th className="px-4 py-4 font-medium text-dark dark:text-white xl:pl-7.5 text-xs uppercase tracking-wider">Code</th>
                                    <th className="px-4 py-4 font-medium text-dark dark:text-white text-xs uppercase tracking-wider">Discount</th>
                                    <th className="px-4 py-4 font-medium text-dark dark:text-white text-xs uppercase tracking-wider">Validity</th>
                                    <th className="px-4 py-4 font-medium text-dark dark:text-white text-xs uppercase tracking-wider">Usage</th>
                                    <th className="px-4 py-4 font-medium text-dark dark:text-white text-xs uppercase tracking-wider">Applicable Plans</th>
                                    <th className="px-4 py-4 font-medium text-dark dark:text-white text-xs uppercase tracking-wider text-center">Status</th>
                                    <th className="px-4 py-4 font-medium text-dark dark:text-white text-xs uppercase tracking-wider text-right xl:pr-7.5">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {promoCodes.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="text-center py-12 text-dark-4 dark:text-dark-6 bg-gray-50 dark:bg-dark-3">
                                            <div className="flex flex-col items-center">
                                                <svg className="h-12 w-12 text-dark-5 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" /></svg>
                                                <p className="text-lg">No promo codes found.</p>
                                                <Link href="/admin/promo-codes/create" className="text-primary hover:underline mt-2">Create your first coupon</Link>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    promoCodes.map((promo) => (
                                        <tr key={promo.promo_id} className="border-b border-stroke dark:border-strokedark hover:bg-gray-50 dark:hover:bg-dark-3 transition-colors group">
                                            <td className="px-4 py-5 xl:pl-7.5">
                                                <span className="font-black text-primary bg-primary/10 px-4 py-2 rounded-lg text-sm border border-primary/20 shadow-sm">{promo.promo_code}</span>
                                            </td>
                                            <td className="px-4 py-5">
                                                <div className="text-dark dark:text-white font-black text-lg">
                                                    {promo.discount_type === 'percentage' ? `${promo.discount_value}%` : `₹${promo.discount_value}`}
                                                </div>
                                                {promo.max_discount_amount && (
                                                    <div className="text-[10px] text-dark-5 bg-gray-100 dark:bg-black/20 px-2 py-0.5 rounded-full inline-block mt-1">Up to ₹{promo.max_discount_amount}</div>
                                                )}
                                            </td>
                                            <td className="px-4 py-5">
                                                <div className="text-xs font-medium text-dark-5">
                                                    <div className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green"></span> {dayjs(promo.valid_from).format('DD MMM YYYY')}</div>
                                                    <div className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-red"></span> {dayjs(promo.valid_until).format('DD MMM YYYY')}</div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-5">
                                                <div className="space-y-1">
                                                    <div className="text-sm font-bold text-dark dark:text-white">
                                                        {promo.current_uses} <span className="text-dark-5 font-normal">/ {promo.max_uses || '∞'}</span>
                                                    </div>
                                                    <div className="w-24 h-1.5 bg-gray-100 dark:bg-dark-2 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full bg-primary"
                                                            style={{ width: promo.max_uses ? `${(promo.current_uses / promo.max_uses) * 100}%` : '5%' }}
                                                        ></div>
                                                    </div>
                                                    <div className="text-[10px] text-dark-5 italic">{promo.uses_per_user} per user limit</div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-5">
                                                <div className="text-[11px] font-medium text-dark-5 max-w-[150px] leading-relaxed" title={getPlanNames(promo.applicable_plans)}>
                                                    {getPlanNames(promo.applicable_plans)}
                                                </div>
                                            </td>
                                            <td className="px-4 py-5 text-center">
                                                <span className={`inline-flex rounded-full px-4 py-1.5 text-xs font-black shadow-sm border ${promo.is_active ? 'bg-green/10 text-green border-green/20' : 'bg-red/10 text-red border-red/20'}`}>
                                                    {promo.is_active ? 'ACTIVE' : 'INACTIVE'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-5 xl:pr-7.5">
                                                <div className="flex items-center justify-end space-x-2">
                                                    <Link
                                                        href={`/admin/promo-codes/edit/${promo.promo_id}`}
                                                        className="p-2.5 rounded-xl border border-stroke dark:border-strokedark hover:bg-gray-100 dark:hover:bg-dark-3 transition-all shadow-sm group/view"
                                                        title="View Details"
                                                    >
                                                        <svg className="h-5 w-5 text-dark-5 group-hover/view:text-dark dark:group-hover/view:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                        </svg>
                                                    </Link>
                                                    <Link
                                                        href={`/admin/promo-codes/edit/${promo.promo_id}`}
                                                        className="p-2.5 rounded-xl border border-stroke dark:border-strokedark hover:bg-primary hover:text-white hover:border-primary transition-all shadow-sm"
                                                        title="Edit Details"
                                                    >
                                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                        </svg>
                                                    </Link>
                                                    <button
                                                        onClick={() => handleToggleStatus(promo)}
                                                        className={`p-2.5 rounded-xl border border-stroke dark:border-strokedark transition-all shadow-sm ${promo.is_active ? 'hover:bg-amber-500 hover:text-white hover:border-amber-500' : 'hover:bg-green hover:text-white hover:border-green'}`}
                                                        title={promo.is_active ? 'Deactivate Coupon' : 'Activate Coupon'}
                                                    >
                                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                                        </svg>
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(promo.promo_id)}
                                                        className="p-2.5 rounded-xl border border-stroke dark:border-strokedark hover:bg-red hover:text-white hover:border-red transition-all shadow-sm"
                                                        title="Delete Permanently"
                                                    >
                                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                    ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <ConfirmationModal
                open={confirmationModal.open}
                title={confirmationModal.title}
                message={confirmationModal.message}
                type={confirmationModal.type}
                onConfirm={confirmationModal.onConfirm}
                onCancel={() => setConfirmationModal({ ...confirmationModal, open: false })}
                loading={actionLoading !== null}
            />

            <Toast
                open={toast.open}
                message={toast.message}
                type={toast.type}
                onClose={() => setToast({ ...toast, open: false })}
            />
        </>
    );
}
