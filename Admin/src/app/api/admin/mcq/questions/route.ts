import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { mockQuestions } from "../data";

export const dynamic = "force-dynamic"; // Ensure no caching

export async function GET(request: NextRequest) {
    try {
        const admin = authenticateAdmin(request);
        if (!admin) {
            return unauthorizedResponse("Unauthorized access");
        }

        const { searchParams } = new URL(request.url);
        const isActiveParam = searchParams.get("is_active");
        const categoryParam = searchParams.get("category");
        const page = parseInt(searchParams.get("page") || "1");
        const limit = parseInt(searchParams.get("limit") || "10");

        let filteredQuestions = [...mockQuestions];

        if (isActiveParam !== null) {
            const isActive = isActiveParam === "true";
            filteredQuestions = filteredQuestions.filter(q => q.is_active === isActive);
        }

        if (categoryParam) {
            filteredQuestions = filteredQuestions.filter(q => q.category === categoryParam);
        }

        // Sort by ID descending (Last Created First) - Most robust method for "Newsest"
        filteredQuestions.sort((a, b) => {
            const idA = a.id || a.question_id || 0;
            const idB = b.id || b.question_id || 0;
            return idB - idA;
        });

        const total = filteredQuestions.length;
        const startIndex = (page - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedQuestions = filteredQuestions.slice(startIndex, endIndex);

        // Map boolean fields to 1/0 if needed by frontend (based on docs example "is_active": 1)
        const formattedQuestions = paginatedQuestions.map(q => ({
            ...q,
            is_active: q.is_active ? 1 : 0,
            is_required: q.is_required ? 1 : 0,
            scoring_weight: Number(q.scoring_weight).toFixed(2)
        }));

        return successResponse({
            questions: formattedQuestions,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        }, "MCQ questions fetched successfully");

    } catch (error: any) {
        return errorResponse(error.message || "Failed to fetch MCQ questions", 500);
    }
}
