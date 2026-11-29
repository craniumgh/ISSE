import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

// Types
export interface FAQ {
    faq_id: number;
    question: string;
    answer: string;
    category: string;
    display_order: number;
    is_active: number;
    created_at: string;
    updated_at: string;
}

export interface FAQStatistics {
    total_faqs: number;
    active_faqs: number;
    inactive_faqs: number;
    categories: {
        category: string;
        count: number;
    }[];
}

export interface FAQFilters {
    category?: string;
    is_active?: number;
    search?: string;
    limit?: number;
    offset?: number;
}

export interface CreateFAQData {
    question: string;
    answer: string;
    category: string;
    display_order: number;
    is_active: number;
}

export interface UpdateFAQData {
    question?: string;
    answer?: string;
    category?: string;
    display_order?: number;
    is_active?: number;
}

export interface ReorderFAQItem {
    faq_id: number;
    display_order: number;
}

// FAQ Service
export const faqService = {
    // Get all FAQs with optional filters
    getFAQs: async (filters?: FAQFilters): Promise<ApiResponse<FAQ[]>> => {
        return await apiClient.get(API_ENDPOINTS.FAQ_LIST, filters);
    },

    // Get FAQ by ID
    getFAQById: async (faqId: number): Promise<ApiResponse<FAQ>> => {
        return await apiClient.get(API_ENDPOINTS.FAQ_DETAILS(faqId));
    },

    // Get FAQ statistics
    getFAQStatistics: async (): Promise<ApiResponse<FAQStatistics>> => {
        return await apiClient.get(API_ENDPOINTS.FAQ_STATISTICS);
    },

    // Create new FAQ
    createFAQ: async (data: CreateFAQData): Promise<ApiResponse<FAQ>> => {
        return await apiClient.post(API_ENDPOINTS.FAQ_CREATE, data);
    },

    // Update FAQ
    updateFAQ: async (faqId: number, data: UpdateFAQData): Promise<ApiResponse<FAQ>> => {
        return await apiClient.put(API_ENDPOINTS.FAQ_UPDATE(faqId), data);
    },

    // Delete FAQ
    deleteFAQ: async (faqId: number): Promise<ApiResponse> => {
        return await apiClient.delete(API_ENDPOINTS.FAQ_DELETE(faqId));
    },

    // Toggle FAQ status
    toggleFAQStatus: async (faqId: number, isActive: number): Promise<ApiResponse<FAQ>> => {
        return await apiClient.put(API_ENDPOINTS.FAQ_TOGGLE_STATUS(faqId), { is_active: isActive });
    },

    // Reorder FAQs
    reorderFAQs: async (faqs: ReorderFAQItem[]): Promise<ApiResponse> => {
        return await apiClient.post(API_ENDPOINTS.FAQ_REORDER, { faqs });
    },
};
