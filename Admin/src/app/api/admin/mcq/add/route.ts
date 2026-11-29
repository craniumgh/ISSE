import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { mockQuestions, getNextQuestionId } from "../data";

export async function POST(request: NextRequest) {
    try {
        const admin = authenticateAdmin(request);
        if (!admin) {
            return unauthorizedResponse("Unauthorized access");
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

        // Simple validation
        if (!question_text || !options || options.length < 2) {
            return errorResponse("Invalid input: Question text and at least 2 options are required.", 400);
        }

        const newId = getNextQuestionId();
        const newQuestion = {
            id: newId,
            question_id: newId,
            question_text,
            question_text_en: question_text_en || "",
            category: category || "other",
            options,
            display_order: display_order || mockQuestions.length + 1,
            is_active: is_active ?? true,
            is_required: is_required ?? true,
            scoring_weight: scoring_weight ?? 1.0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        };

        mockQuestions.push(newQuestion);

        return successResponse(
            {
                question_id: newQuestion.id,
            },
            "MCQ question created successfully",
            201
        );

    } catch (error: any) {
        return errorResponse(error.message || "Failed to create MCQ question", 500);
    }
}
