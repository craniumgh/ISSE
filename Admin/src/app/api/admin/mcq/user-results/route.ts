import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";
import { mockUserResults } from "../data";

export async function GET(request: NextRequest) {
    try {
        const admin = authenticateAdmin(request);
        if (!admin) {
            return unauthorizedResponse("Unauthorized access");
        }

        const { searchParams } = new URL(request.url);
        const hasAnswersParam = searchParams.get("has_answers");
        const page = parseInt(searchParams.get("page") || "1");
        const limit = parseInt(searchParams.get("limit") || "10");

        let filteredResults = [...mockUserResults];

        if (hasAnswersParam === "true") {
            filteredResults = filteredResults.filter(u => u.total_answers > 0);
        }

        const total = filteredResults.length;
        const startIndex = (page - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedResults = filteredResults.slice(startIndex, endIndex);

        return successResponse({
            results: paginatedResults,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        }, "User results fetched successfully");

    } catch (error: any) {
        return errorResponse(error.message || "Failed to fetch user results", 500);
    }
}
