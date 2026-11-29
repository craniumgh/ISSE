import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { mockQuestions } from "../data";

export async function GET(request: NextRequest) {
    try {
        const admin = authenticateAdmin(request);
        if (!admin) {
            return unauthorizedResponse("Unauthorized access");
        }

        // Mock stats per question
        const statistics = mockQuestions.map(q => ({
            question_id: q.id,
            question_text: q.question_text,
            option_a_count: Math.floor(Math.random() * 50) + 10,
            option_b_count: Math.floor(Math.random() * 50) + 10
        }));

        return successResponse(statistics, "Answer statistics fetched successfully");

    } catch (error: any) {
        return errorResponse(error.message || "Failed to fetch answer statistics", 500);
    }
}
