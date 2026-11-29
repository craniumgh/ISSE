import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";
import {
    MCQQuestion,
    MCQUserResult,
    UserMCQDetails,
    MCQInsights,
    MCQStatistic,
    MCQCommonTrait
} from "@/types/mcq";

export const mcqService = {
    // Questions
    getQuestions: async (params?: { is_active?: boolean; category?: string; page?: number; limit?: number }): Promise<ApiResponse<MCQQuestion[]>> => {
        return await apiClient.get(API_ENDPOINTS.MCQ_QUESTIONS, params);
    },

    getQuestionById: async (id: string | number): Promise<ApiResponse<MCQQuestion>> => {
        return await apiClient.get(API_ENDPOINTS.MCQ_QUESTION_DETAILS(Number(id)));
    },

    addQuestion: async (question: Partial<MCQQuestion>): Promise<ApiResponse<{ question_id: number }>> => {
        return await apiClient.post(API_ENDPOINTS.MCQ_ADD, question);
    },

    editQuestion: async (id: string | number, question: Partial<MCQQuestion>): Promise<ApiResponse<null>> => {
        return await apiClient.put(API_ENDPOINTS.MCQ_EDIT(Number(id)), question);
    },

    deleteQuestion: async (id: string | number): Promise<ApiResponse<null>> => {
        return await apiClient.delete(API_ENDPOINTS.MCQ_DELETE(Number(id)));
    },

    // User Results
    getUserResults: async (params?: { has_answers?: boolean; page?: number; limit?: number }): Promise<ApiResponse<MCQUserResult[]>> => {
        return await apiClient.get(API_ENDPOINTS.MCQ_USER_RESULTS, params);
    },

    getUserMCQDetails: async (userId: string | number): Promise<ApiResponse<UserMCQDetails>> => {
        return await apiClient.get(API_ENDPOINTS.MCQ_USER_DETAILS(Number(userId)));
    },

    // Analytics
    getInsights: async (): Promise<ApiResponse<MCQInsights>> => {
        return await apiClient.get(API_ENDPOINTS.MCQ_INSIGHTS);
    },

    getStatistics: async (): Promise<ApiResponse<MCQStatistic[]>> => {
        return await apiClient.get(API_ENDPOINTS.MCQ_STATISTICS);
    },

    getCommonTraits: async (): Promise<ApiResponse<MCQCommonTrait[]>> => {
        return await apiClient.get(API_ENDPOINTS.MCQ_COMMON_TRAITS);
    }
};
