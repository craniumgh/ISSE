import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";

// Mock match details data
const mockMatchDetails = {
  1: {
    match: {
      match_id: 1,
      user_id: 1,
      matched_user_id: 2,
      match_date: "2025-11-27",
      match_day: "wednesday",
      batch_number: 20251127,
      compatibility_score: 85,
      combined_score: 88,
      match_factors: {
        age_match: true,
        religion_match: true,
        city_match: true,
        education_match: true,
      },
      match_status: "pending",
      created_at: "2025-11-27T09:00:00.000Z",
    },
    user1: {
      user_id: 1,
      email: "user1@example.com",
      mobile_number: "9876543210",
      profile: {
        full_name: "Jane Doe",
        age: 25,
        city: "Mumbai",
        gender: "female",
        religion: "Hindu",
        profession: "Engineer",
        highest_education: "B.Tech",
      },
    },
    user2: {
      user_id: 2,
      email: "user2@example.com",
      mobile_number: "9876543211",
      profile: {
        full_name: "John Doe",
        age: 28,
        city: "Mumbai",
        gender: "male",
        religion: "Hindu",
        profession: "Doctor",
        highest_education: "MBBS",
      },
    },
    actions: [
      {
        action_id: 1,
        match_id: 1,
        user_id: 1,
        action_type: "viewed",
        created_at: "2025-11-27T09:05:00.000Z",
      },
    ],
  },
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Authenticate admin
    const admin = authenticateAdmin(request);
    if (!admin) {
      return unauthorizedResponse("Please login to access this resource");
    }

    const { id } = await params;
    const matchId = parseInt(id);

    // Validation
    if (isNaN(matchId)) {
      return errorResponse("Invalid match ID", 400);
    }

    // Get match details (in production, fetch from database)
    const matchDetails = mockMatchDetails[matchId as keyof typeof mockMatchDetails];

    if (!matchDetails) {
      return notFoundResponse("Match not found");
    }

    return successResponse(matchDetails, "Match details fetched successfully");
  } catch (error: any) {
    return errorResponse(error.message || "Failed to fetch match details", 500);
  }
}
