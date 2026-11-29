import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";

// Mock matches data
const mockMatches = [
  {
    match_id: 1,
    user_id: 1,
    matched_user_id: 2,
    match_date: "2025-11-27",
    match_day: "wednesday",
    batch_number: 20251127,
    compatibility_score: 85,
    combined_score: 88,
    match_status: "pending",
    user_email: "user1@example.com",
    matched_user_email: "user2@example.com",
    user_name: "Jane Doe",
    matched_user_name: "John Doe",
    created_at: "2025-11-27T09:00:00.000Z",
  },
  {
    match_id: 2,
    user_id: 1,
    matched_user_id: 3,
    match_date: "2025-11-27",
    match_day: "wednesday",
    batch_number: 20251127,
    compatibility_score: 78,
    combined_score: 80,
    match_status: "accepted",
    user_email: "user1@example.com",
    matched_user_email: "user3@example.com",
    user_name: "Jane Doe",
    matched_user_name: "Alice Smith",
    created_at: "2025-11-27T09:00:00.000Z",
  },
  {
    match_id: 3,
    user_id: 2,
    matched_user_id: 4,
    match_date: "2025-11-25",
    match_day: "monday",
    batch_number: 20251125,
    compatibility_score: 92,
    combined_score: 95,
    match_status: "rejected",
    user_email: "user2@example.com",
    matched_user_email: "user4@example.com",
    user_name: "John Doe",
    matched_user_name: "Bob Johnson",
    created_at: "2025-11-25T09:00:00.000Z",
  },
  {
    match_id: 4,
    user_id: 3,
    matched_user_id: 5,
    match_date: "2025-11-22",
    match_day: "friday",
    batch_number: 20251122,
    compatibility_score: 88,
    combined_score: 90,
    match_status: "pending",
    user_email: "user3@example.com",
    matched_user_email: "user5@example.com",
    user_name: "Alice Smith",
    matched_user_name: "Charlie Brown",
    created_at: "2025-11-22T09:00:00.000Z",
  },
  {
    match_id: 5,
    user_id: 4,
    matched_user_id: 1,
    match_date: "2025-11-27",
    match_day: "wednesday",
    batch_number: 20251127,
    compatibility_score: 75,
    combined_score: 77,
    match_status: "accepted",
    user_email: "user4@example.com",
    matched_user_email: "user1@example.com",
    user_name: "Bob Johnson",
    matched_user_name: "Jane Doe",
    created_at: "2025-11-27T09:00:00.000Z",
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
    const userId = searchParams.get("user_id");
    const matchDate = searchParams.get("match_date");
    const matchDay = searchParams.get("match_day");
    const matchStatus = searchParams.get("match_status");
    const batchNumber = searchParams.get("batch_number");
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");

    // Filter matches
    let filteredMatches = [...mockMatches];

    if (userId) {
      const userIdNum = parseInt(userId);
      filteredMatches = filteredMatches.filter(
        (m) => m.user_id === userIdNum || m.matched_user_id === userIdNum
      );
    }

    if (matchDate) {
      filteredMatches = filteredMatches.filter((m) => m.match_date === matchDate);
    }

    if (matchDay) {
      filteredMatches = filteredMatches.filter(
        (m) => m.match_day.toLowerCase() === matchDay.toLowerCase()
      );
    }

    if (matchStatus) {
      filteredMatches = filteredMatches.filter((m) => m.match_status === matchStatus);
    }

    if (batchNumber) {
      const batchNum = parseInt(batchNumber);
      filteredMatches = filteredMatches.filter((m) => m.batch_number === batchNum);
    }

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
      "Matches fetched successfully"
    );
  } catch (error: any) {
    return errorResponse(error.message || "Failed to fetch matches", 500);
  }
}
