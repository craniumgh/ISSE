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

    // In production: Update user status to 'approved' or 'active' in database, send notification
    const response = {
      user_id,
      status: "approved",
      unblocked_at: new Date().toISOString(),
      unblocked_by: admin.id,
      message: "User unblocked successfully",
    };

    return successResponse(response, "User unblocked successfully");
  } catch (error: any) {
    return errorResponse(error.message || "Failed to unblock user", 500);
  }
}
