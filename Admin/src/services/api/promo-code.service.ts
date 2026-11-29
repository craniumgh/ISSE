import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

// Types
export interface PromoCode {
    promo_id: number;
    promo_code: string;
    discount_type: 'percentage' | 'fixed';
    discount_value: string | number;
    max_discount_amount: string | number | null;
    valid_from: string;
    valid_until: string;
    max_uses: number | null;
    uses_per_user: number;
    current_uses: number;
    applicable_plans: string;
    is_active: number | boolean;
    created_at: string;
    updated_at: string;
}

export interface CreatePromoCodeData {
    promo_code: string;
    discount_type: 'percentage' | 'fixed';
    discount_value: number;
    max_discount_amount?: number | null;
    valid_from: string;
    valid_until: string;
    max_uses?: number | null;
    uses_per_user?: number;
    applicable_plans?: string;
    is_active?: boolean;
}

export interface UpdatePromoCodeData {
    promo_code?: string;
    discount_type?: 'percentage' | 'fixed';
    discount_value?: number;
    max_discount_amount?: number | null;
    valid_from?: string;
    valid_until?: string;
    max_uses?: number | null;
    uses_per_user?: number;
    applicable_plans?: string;
    is_active?: boolean;
}

// Promo Code Service
export const promoCodeService = {
    // Get all promo codes
    getAll: async (params?: { status?: string; search?: string }): Promise<ApiResponse<PromoCode[]>> => {
        return await apiClient.get(API_ENDPOINTS.PROMO_CODES_LIST, params);
    },

    // Get promo code by id
    getById: async (promoId: number): Promise<ApiResponse<PromoCode>> => {
        return await apiClient.get(API_ENDPOINTS.PROMO_CODE_DETAILS(promoId));
    },

    // Create promo code
    create: async (data: CreatePromoCodeData): Promise<ApiResponse<{ promo_id: number }>> => {
        return await apiClient.post(API_ENDPOINTS.PROMO_CODE_CREATE, data);
    },

    // Update promo code
    update: async (promoId: number, data: UpdatePromoCodeData): Promise<ApiResponse> => {
        return await apiClient.put(API_ENDPOINTS.PROMO_CODE_UPDATE(promoId), data);
    },

    // Delete promo code
    delete: async (promoId: number): Promise<ApiResponse> => {
        return await apiClient.delete(API_ENDPOINTS.PROMO_CODE_DELETE(promoId));
    },

    // Toggle status
    toggleStatus: async (promoId: number, isActive: boolean): Promise<ApiResponse> => {
        return await apiClient.put(API_ENDPOINTS.PROMO_CODE_UPDATE(promoId), {
            is_active: isActive,
        });
    },
};
