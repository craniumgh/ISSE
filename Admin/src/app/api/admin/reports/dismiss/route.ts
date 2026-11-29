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
    const { report_id, admin_notes } = body;

    // Validation
    if (!report_id) {
      return errorResponse("Report ID is required");
    }

    // In production: Update report status to 'dismissed' in database
    const response = {
      report_id,
      status: "dismissed",
      admin_notes: admin_notes || "",
      dismissed_by: admin.id,
      dismissed_at: new Date().toISOString(),
    };

    return successResponse(response, "Report dismissed successfully");
  } catch (error: any) {
    return errorResponse(error.message || "Failed to dismiss report", 500);
  }
}
