import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { mockQuestions } from "../../data";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ question_id: string }> }
) {
    try {
        const admin = authenticateAdmin(request);
        if (!admin) {
            return unauthorizedResponse("Unauthorized access");
        }

        const { question_id } = await params;
        const id = parseInt(question_id);

        const question = mockQuestions.find((q) => q.id === id);

        if (!question) {
            return notFoundResponse("MCQ question not found");
        }

        // Format response to match docs (1/0 for boolean)
        const formattedQuestion = {
            ...question,
            is_active: question.is_active ? 1 : 0,
            is_required: question.is_required ? 1 : 0,
            // Ensure "1.00" string format as per example in docs? Docs said "scoring_weight": "1.00" in one place, but value in another?
            // In Get By ID docs: didn't explicitly show scoring_weight in the example inside `data`, but let's assume it should follow list format or raw.
            // Actually, let's keep it consistent with the list endpoint.
        }

        return successResponse(formattedQuestion, "MCQ question fetched successfully");
    } catch (error: any) {
        return errorResponse(error.message || "Failed to fetch MCQ question", 500);
    }
}
