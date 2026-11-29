import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";

// Mock mutual matches data
const mockMutualMatches = [
  {
    mutual_match_id: 1,
    user1_id: 1,
    user2_id: 2,
    user1_email: "user1@example.com",
    user2_email: "user2@example.com",
    user1_name: "Jane Doe",
    user2_name: "John Doe",
    matched_at: "2025-11-27T10:00:00.000Z",
    chat_enabled: true,
    last_message_at: "2025-11-27T11:00:00.000Z",
  },
  {
    mutual_match_id: 2,
    user1_id: 3,
    user2_id: 4,
    user1_email: "user3@example.com",
    user2_email: "user4@example.com",
    user1_name: "Alice Smith",
    user2_name: "Bob Johnson",
    matched_at: "2025-11-25T14:30:00.000Z",
    chat_enabled: true,
    last_message_at: "2025-11-26T09:15:00.000Z",
  },
  {
    mutual_match_id: 3,
    user1_id: 5,
    user2_id: 1,
    user1_email: "user5@example.com",
    user2_email: "user1@example.com",
    user1_name: "Charlie Brown",
    user2_name: "Jane Doe",
    matched_at: "2025-11-22T16:45:00.000Z",
    chat_enabled: true,
    last_message_at: null,
  },
  {
    mutual_match_id: 4,
    user1_id: 2,
    user2_id: 5,
    user1_email: "user2@example.com",
    user2_email: "user5@example.com",
    user1_name: "John Doe",
    user2_name: "Charlie Brown",
    matched_at: "2025-11-20T10:20:00.000Z",
    chat_enabled: true,
    last_message_at: "2025-11-21T15:30:00.000Z",
  },
];

export async function GET(request: NextRequest) {
  try {
    // Authenticate admin
    const admin = authenticateAdmin(request);
    if (!admin) {
      return unauthorizedResponse("Please login to access this resource");
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");
    const startDate = searchParams.get("start_date");
    const endDate = searchParams.get("end_date");

    // Filter mutual matches
    let filteredMatches = [...mockMutualMatches];

    if (startDate) {
      filteredMatches = filteredMatches.filter(
        (m) => new Date(m.matched_at) >= new Date(startDate)
      );
    }

    if (endDate) {
      filteredMatches = filteredMatches.filter(
        (m) => new Date(m.matched_at) <= new Date(endDate)
      );
    }

    // Sort by matched_at (newest first)
    filteredMatches.sort(
      (a, b) => new Date(b.matched_at).getTime() - new Date(a.matched_at).getTime()
    );

    // Pagination
    const total = filteredMatches.length;
    const startIndex = offset;
    const endIndex = offset + limit;
    const paginatedMatches = filteredMatches.slice(startIndex, endIndex);

    return successResponse(
      {
        total,
        limit,
        offset,
        matches: paginatedMatches,
      },
      "Mutual matches fetched successfully"
    );
  } catch (error: any) {
    return errorResponse(error.message || "Failed to fetch mutual matches", 500);
  }
}
