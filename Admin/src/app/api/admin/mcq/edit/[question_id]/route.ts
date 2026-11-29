import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { mockQuestions } from "../../data";

export async function PUT(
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
        const questionIndex = mockQuestions.findIndex((q) => q.id === id);

        if (questionIndex === -1) {
            return notFoundResponse("MCQ question not found");
        }

        const body = await request.json();
        const {
            question_text,
            question_text_en,
            category,
            options,
            display_order,
            is_active,
            is_required,
            scoring_weight
        } = body;

        // Update fields if provided
        const question = mockQuestions[questionIndex];
        if (question_text !== undefined) question.question_text = question_text;
        if (question_text_en !== undefined) question.question_text_en = question_text_en;
        if (category !== undefined) question.category = category;
        if (options !== undefined) question.options = options;
        if (display_order !== undefined) question.display_order = display_order;
        if (is_active !== undefined) question.is_active = is_active;
        if (is_required !== undefined) question.is_required = is_required;
        if (scoring_weight !== undefined) question.scoring_weight = scoring_weight;

        question.updated_at = new Date().toISOString();

        return successResponse(null, "MCQ question updated successfully");

    } catch (error: any) {
        return errorResponse(error.message || "Failed to update MCQ question", 500);
    }
}
