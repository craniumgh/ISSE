import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    // Authenticate admin
    const admin = authenticateAdmin(request);
    if (!admin) {
      return unauthorizedResponse("Please login to access this resource");
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("start_date");
    const endDate = searchParams.get("end_date");

    // Mock statistics data (in production, calculate from database)
    const statistics = {
      total_matches: 500,
      total_mutual_matches: 50,
      average_compatibility_score: "82.50",
      matches_by_status: [
        {
          match_status: "pending",
          count: 300,
        },
        {
          match_status: "accepted",
          count: 150,
        },
        {
          match_status: "rejected",
          count: 50,
        },
      ],
      matches_by_day: [
        {
          match_day: "monday",
          count: 150,
        },
        {
          match_day: "wednesday",
          count: 200,
        },
        {
          match_day: "friday",
          count: 150,
        },
      ],
      recent_batches: [
        {
          batch_number: 20251127,
          count: 100,
          match_date: "2025-11-27",
        },
        {
          batch_number: 20251125,
          count: 95,
          match_date: "2025-11-25",
        },
        {
          batch_number: 20251122,
          count: 90,
          match_date: "2025-11-22",
        },
      ],
      date_range: {
        start_date: startDate || "2025-11-01",
        end_date: endDate || "2025-11-30",
      },
    };

    return successResponse(statistics, "Match statistics fetched successfully");
  } catch (error: any) {
    return errorResponse(error.message || "Failed to fetch match statistics", 500);
  }
}
