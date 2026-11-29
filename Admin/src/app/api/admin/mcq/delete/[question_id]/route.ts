import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { mockQuestions } from "../../data";

export async function DELETE(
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

        // Remove from array
        mockQuestions.splice(questionIndex, 1);

        return successResponse(null, "MCQ question deleted successfully");

    } catch (error: any) {
        return errorResponse(error.message || "Failed to delete MCQ question", 500);
    }
}
