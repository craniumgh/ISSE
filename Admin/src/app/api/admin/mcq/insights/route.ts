import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { mockUserResults, mockQuestions } from "../data";

export async function GET(request: NextRequest) {
    try {
        const admin = authenticateAdmin(request);
        if (!admin) {
            return unauthorizedResponse("Unauthorized access");
        }

        // Generate mock stats
        const stats = {
            answer_statistics: mockQuestions.map(q => ({
                question_id: q.id,
                question_text: q.question_text,
                option_a_count: Math.floor(Math.random() * 50) + 10,
                option_b_count: Math.floor(Math.random() * 50) + 10
            })),
            common_traits: [
                { trait: "introvert", count: 80 },
                { trait: "outdoorsy", count: 65 }
            ],
            total_users_with_answers: 150,
            total_active_questions: mockQuestions.filter(q => q.is_active).length,
            average_answers_per_user: 18.5
        };

        return successResponse(stats, "MCQ insights fetched successfully");

    } catch (error: any) {
        return errorResponse(error.message || "Failed to fetch MCQ insights", 500);
    }
}
