'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { promoCodeService, UpdatePromoCodeData, PromoCode } from '@/services/api/promo-code.service';
import { subscriptionService, SubscriptionPlan } from '@/services/api/subscription.service';
import { Toast } from '@/components/ui/Toast';
import dayjs from 'dayjs';

export default function EditPromoCode({ params }: { params: Promise<{ id: string }> }) {
    const { id: promoId } = use(params);
    const router = useRouter();
    const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);
    const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
        open: false,
        message: '',
        type: 'info',
    });

    const [formData, setFormData] = useState<UpdatePromoCodeData & { promo_code: string }>({
        promo_code: '',
        discount_type: 'percentage',
        discount_value: 0,
        max_discount_amount: null,
        valid_from: '',
        valid_until: '',
        max_uses: null,
        uses_per_user: 1,
        applicable_plans: '',
        is_active: true,
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [plansRes, promoRes] = await Promise.all([
                    subscriptionService.getPlans(),
                    promoCodeService.getById(parseInt(promoId))
                ]);

                if (plansRes.success && plansRes.data) {
                    setPlans(plansRes.data);
                }

                if (promoRes.success && promoRes.data) {
                    const promo = promoRes.data;
                    setFormData({
                        promo_code: promo.promo_code,
                        discount_type: promo.discount_type,
                        discount_value: typeof promo.discount_value === 'string' ? parseFloat(promo.discount_value) : promo.discount_value,
                        max_discount_amount: promo.max_discount_amount ? (typeof promo.max_discount_amount === 'string' ? parseFloat(promo.max_discount_amount) : promo.max_discount_amount) : null,
                        valid_from: dayjs(promo.valid_from).format('YYYY-MM-DD'),
                        valid_until: dayjs(promo.valid_until).format('YYYY-MM-DD'),
                        max_uses: promo.max_uses,
                        uses_per_user: promo.uses_per_user,
                        applicable_plans: promo.applicable_plans || '',
                        is_active: !!promo.is_active,
                    });
                } else {
                    setToast({ open: true, message: promoRes.message || 'Failed to fetch promo details', type: 'error' });
                }
            } catch (err: any) {
                console.error('Failed to fetch data', err);
                setToast({ open: true, message: 'An error occurred while fetching data', type: 'error' });
            } finally {
                setInitialLoading(false);
            }
        };
        fetchData();
    }, [promoId]);

    const handlePlanToggle = (planId: number) => {
        const currentPlans = formData.applicable_plans ? formData.applicable_plans.split(',').filter(Boolean) : [];
        const planIdStr = planId.toString();

        let newPlans: string[];
        if (currentPlans.includes(planIdStr)) {
            newPlans = currentPlans.filter((id: string) => id !== planIdStr);
        } else {
            newPlans = [...currentPlans, planIdStr];
        }

        setFormData({ ...formData, applicable_plans: newPlans.join(',') });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            setLoading(true);
            const response = await promoCodeService.update(parseInt(promoId), formData);

            if (response.success) {
                setToast({ open: true, message: 'Promo code updated successfully!', type: 'success' });
                setTimeout(() => router.push('/admin/promo-codes'), 1500);
            } else {
                setToast({ open: true, message: response.message || 'Failed to update promo code', type: 'error' });
            }
        } catch (err: any) {
            setToast({ open: true, message: err.message || 'An error occurred', type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    if (initialLoading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="h-16 w-16 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-4xl">
            <Breadcrumb pageName="Edit Promo Code" />

            <div className="rounded-2xl bg-white p-8 shadow-lg dark:bg-gray-dark md:p-12">
                <div className="mb-10 border-b border-stroke pb-6 dark:border-strokedark flex justify-between items-end">
                    <div>
                        <h3 className="text-heading-4 font-bold text-dark dark:text-white">Edit Promo: <span className="text-primary">{formData.promo_code}</span></h3>
                        <p className="mt-2 text-dark-5">Modify the existing coupon settings. Changes will apply immediately upon saving.</p>
                    </div>
                    <div className={`px-4 py-2 rounded-full text-sm font-bold shadow-sm ${formData.is_active ? 'bg-green/10 text-green border border-green/20' : 'bg-red/10 text-red border border-red/20'}`}>
                        {formData.is_active ? '● Active' : '○ Inactive'}
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
                        <div className="space-y-3">
                            <label className="block text-sm font-bold text-dark dark:text-white">Promo Code <span className="text-red-500">*</span></label>
                            <input
                                type="text"
                                value={formData.promo_code}
                                onChange={(e) => setFormData({ ...formData, promo_code: e.target.value.toUpperCase() })}
                                placeholder="e.g. FESTIVE50"
                                className="w-full rounded-xl border-2 border-stroke bg-gray-50 px-5 py-4 outline-none focus:border-primary focus:bg-white dark:border-strokedark dark:bg-dark-2 dark:focus:border-primary transition-all text-lg font-bold tracking-wider"
                                required
                            />
                        </div>

                        <div className="space-y-3">
                            <label className="block text-sm font-bold text-dark dark:text-white">Discount Type <span className="text-red-500">*</span></label>
                            <div className="relative">
                                <select
                                    value={formData.discount_type}
                                    onChange={(e) => setFormData({ ...formData, discount_type: e.target.value as 'percentage' | 'fixed' })}
                                    className="w-full rounded-xl border-2 border-stroke bg-gray-50 px-5 py-4 outline-none focus:border-primary focus:bg-white dark:border-strokedark dark:bg-dark-2 dark:focus:border-primary transition-all appearance-none cursor-pointer"
                                >
                                    <option value="percentage">Percentage (%)</option>
                                    <option value="fixed">Fixed Amount (₹)</option>
                                </select>
                                <div className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2">
                                    <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24"><path d="M7 10l5 5 5-5H7z" /></svg>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <label className="block text-sm font-bold text-dark dark:text-white">Discount Value <span className="text-red-500">*</span></label>
                            <div className="relative">
                                <input
                                    type="number"
                                    value={formData.discount_value}
                                    onChange={(e) => setFormData({ ...formData, discount_value: parseFloat(e.target.value) || 0 })}
                                    className="w-full rounded-xl border-2 border-stroke bg-gray-50 px-5 py-4 outline-none focus:border-primary focus:bg-white dark:border-strokedark dark:bg-dark-2 dark:focus:border-primary transition-all text-lg font-bold"
                                    required
                                    min="0"
                                />
                                <span className="absolute right-5 top-1/2 -translate-y-1/2 font-black text-primary text-xl">
                                    {formData.discount_type === 'percentage' ? '%' : '₹'}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <label className="block text-sm font-bold text-dark dark:text-white">Max Discount Amount (₹)</label>
                            <input
                                type="number"
                                value={formData.max_discount_amount || ''}
                                onChange={(e) => setFormData({ ...formData, max_discount_amount: e.target.value ? parseFloat(e.target.value) : null })}
                                placeholder="No limit"
                                className="w-full rounded-xl border-2 border-stroke bg-gray-50 px-5 py-4 outline-none focus:border-primary focus:bg-white dark:border-strokedark dark:bg-dark-2 dark:focus:border-primary transition-all"
                            />
                        </div>

                        <div className="space-y-3">
                            <label className="block text-sm font-bold text-dark dark:text-white">Valid From <span className="text-red-500">*</span></label>
                            <input
                                type="date"
                                value={formData.valid_from}
                                onChange={(e) => setFormData({ ...formData, valid_from: e.target.value })}
                                className="w-full rounded-xl border-2 border-stroke bg-gray-50 px-5 py-4 outline-none focus:border-primary focus:bg-white dark:border-strokedark dark:bg-dark-2 dark:focus:border-primary transition-all shadow-input"
                                required
                            />
                        </div>

                        <div className="space-y-3">
                            <label className="block text-sm font-bold text-dark dark:text-white">Valid Until <span className="text-red-500">*</span></label>
                            <input
                                type="date"
                                value={formData.valid_until}
                                onChange={(e) => setFormData({ ...formData, valid_until: e.target.value })}
                                className="w-full rounded-xl border-2 border-stroke bg-gray-50 px-5 py-4 outline-none focus:border-primary focus:bg-white dark:border-strokedark dark:bg-dark-2 dark:focus:border-primary transition-all shadow-input"
                                required
                            />
                        </div>

                        <div className="space-y-3">
                            <label className="block text-sm font-bold text-dark dark:text-white">Max Total Uses</label>
                            <input
                                type="number"
                                value={formData.max_uses || ''}
                                onChange={(e) => setFormData({ ...formData, max_uses: e.target.value ? parseInt(e.target.value) : null })}
                                placeholder="Unlimited"
                                className="w-full rounded-xl border-2 border-stroke bg-gray-50 px-5 py-4 outline-none focus:border-primary focus:bg-white dark:border-strokedark dark:bg-dark-2 dark:focus:border-primary transition-all"
                            />
                        </div>

                        <div className="space-y-3">
                            <label className="block text-sm font-bold text-dark dark:text-white">Uses Per User</label>
                            <input
                                type="number"
                                value={formData.uses_per_user}
                                onChange={(e) => setFormData({ ...formData, uses_per_user: parseInt(e.target.value) || 1 })}
                                className="w-full rounded-xl border-2 border-stroke bg-gray-50 px-5 py-4 outline-none focus:border-primary focus:bg-white dark:border-strokedark dark:bg-dark-2 dark:focus:border-primary transition-all"
                                min="1"
                                required
                            />
                        </div>
                    </div>

                    <div className="rounded-2xl border-2 border-stroke bg-gray-50 p-8 dark:border-strokedark dark:bg-dark-2 shadow-inner">
                        <label className="mb-6 block text-lg font-bold text-dark dark:text-white">Applicable Subscription Plans</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {plans.map((p) => (
                                <label key={p.plan_id} className={`flex items-center space-x-4 cursor-pointer group rounded-xl border-2 p-4 transition-all ${(formData.applicable_plans || '').split(',').includes(p.plan_id.toString()) ? 'border-primary bg-primary/5 shadow-md' : 'border-transparent bg-white dark:bg-dark hover:border-primary/30'}`}>
                                    <div className="relative flex items-center">
                                        <input
                                            type="checkbox"
                                            checked={(formData.applicable_plans || '').split(',').includes(p.plan_id.toString())}
                                            onChange={() => handlePlanToggle(p.plan_id)}
                                            className="peer h-6 w-6 cursor-pointer appearance-none rounded-lg border-2 border-stroke bg-white checked:border-primary checked:bg-primary focus:outline-none dark:border-strokedark dark:bg-dark transition-all shadow-sm"
                                        />
                                        <svg
                                            className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 fill-white opacity-0 peer-checked:opacity-100 transition-opacity"
                                            viewBox="0 0 20 20"
                                        >
                                            <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
                                        </svg>
                                    </div>
                                    <div className="flex flex-col">
                                        <span className={`text-sm font-bold transition-colors ${(formData.applicable_plans || '').split(',').includes(p.plan_id.toString()) ? 'text-primary' : 'text-dark dark:text-white'}`}>
                                            {p.plan_name}
                                        </span>
                                        <span className="text-[11px] text-dark-5">₹{p.price} / {p.duration_days} days</span>
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center gap-5 py-4">
                        <div className="relative inline-flex items-center">
                            <input
                                type="checkbox"
                                id="is_active"
                                checked={formData.is_active}
                                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                                className="peer h-8 w-8 cursor-pointer appearance-none rounded-xl border-2 border-stroke bg-white checked:border-primary checked:bg-primary focus:outline-none dark:border-strokedark dark:bg-dark transition-all shadow-md"
                            />
                            <svg
                                className="pointer-events-none absolute left-1 top-1 h-6 w-6 fill-white opacity-0 peer-checked:opacity-100 transition-opacity"
                                viewBox="0 0 20 20"
                            >
                                <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
                            </svg>
                        </div>
                        <div>
                            <label htmlFor="is_active" className="text-lg font-black text-dark dark:text-white cursor-pointer select-none">Keep this promo active</label>
                            <p className="text-sm text-dark-5">Unchecking this will immediately disable the coupon for all users.</p>
                        </div>
                    </div>

                    <div className="flex gap-6 pt-10 border-t border-stroke dark:border-strokedark">
                        <button
                            type="button"
                            onClick={() => router.push('/admin/promo-codes')}
                            className="flex-1 rounded-2xl border-2 border-stroke px-8 py-5 font-black text-dark-3 hover:bg-gray-100 hover:text-dark dark:border-strokedark dark:text-dark-6 dark:hover:bg-dark-3 dark:hover:text-white transition-all shadow-xl"
                        >
                            Cancel & Back
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-[1.5] rounded-2xl bg-primary px-8 py-5 font-black text-white shadow-2xl shadow-primary/30 hover:bg-primary/90 hover:shadow-primary/50 transition-all disabled:opacity-50 disabled:shadow-none active:scale-[0.98]"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center gap-3">
                                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                    Updating Coupon...
                                </span>
                            ) : (
                                "Apply Changes & Save"
                            )}
                        </button>
                    </div>
                </form>
            </div>

            <Toast
                open={toast.open}
                message={toast.message}
                type={toast.type}
                onClose={() => setToast({ ...toast, open: false })}
            />
        </div>
    );
}
