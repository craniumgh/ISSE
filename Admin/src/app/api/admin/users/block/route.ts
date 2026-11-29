import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    // Authenticate admin
    const admin = authenticateAdmin(request);
    if (!admin) {
      return unauthorizedResponse("Please login to access this resource");
    }

    const body = await request.json();
    const { user_id } = body;

    // Validation
    if (!user_id) {
      return errorResponse("User ID is required");
    }

    // In production: Update user status to 'blocked' in database, send notification
    const response = {
      user_id,
      status: "blocked",
      blocked_at: new Date().toISOString(),
      blocked_by: admin.id,
      message: "User blocked successfully",
    };

    return successResponse(response, "User blocked successfully");
  } catch (error: any) {
    return errorResponse(error.message || "Failed to block user", 500);
  }
}
