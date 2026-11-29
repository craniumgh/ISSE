import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { UserMCQDetails } from "@/types/mcq";
import { mockUserResults, mockQuestions } from "../../data";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ user_id: string }> }
) {
    try {
        const admin = authenticateAdmin(request);
        if (!admin) {
            return unauthorizedResponse("Unauthorized access");
        }

        const { user_id } = await params;
        const id = parseInt(user_id);
        const userSummary = mockUserResults.find((u) => u.user_id === id);

        if (!userSummary) {
            // For mock purposes, if user not found in summary list, we return 404.
            // In real app, might just check user table first.
            return notFoundResponse("User results not found");
        }

        // Generate mock detailed answers based on questions
        const mockAnswers = mockQuestions.map((q, index) => ({
            answer_id: index + 1,
            user_id: id,
            question_id: q.id,
            selected_option: q.options[0].option, // Mock selecting first option
            option_value: q.options[0].value,
            option_text: q.options[0].text,
            answered_at: new Date().toISOString(),
            question_text: q.question_text,
            question_text_en: q.question_text_en || q.question_text,
            category: q.category,
            question_options: q.options
        }));

        const responseData: UserMCQDetails = {
            answers: mockAnswers,
            summary: {
                user_id: id,
                total_questions_answered: userSummary.total_answers,
                compatibility_tags: userSummary.compatibility_tags || [],
                personality_score: 85, // Mock score
                last_calculated_at: userSummary.last_calculated_at,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            },
            total_answers: userSummary.total_answers
        };

        return successResponse(responseData, "User MCQ details fetched successfully");

    } catch (error: any) {
        return errorResponse(error.message || "Failed to fetch user MCQ details", 500);
    }
}
