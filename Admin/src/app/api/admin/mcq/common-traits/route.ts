import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";

export async function GET(request: NextRequest) {
    try {
        const admin = authenticateAdmin(request);
        if (!admin) {
            return unauthorizedResponse("Unauthorized access");
        }

        // Mock common traits
        const traits = [
            { trait: "introvert", count: 80 },
            { trait: "outdoorsy", count: 65 },
            { trait: "creative", count: 55 },
            { trait: "ambitious", count: 40 }
        ];

        return successResponse(traits, "Common traits fetched successfully");

    } catch (error: any) {
        return errorResponse(error.message || "Failed to fetch common traits", 500);
    }
}
