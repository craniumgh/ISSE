import { NextRequest } from "next/server";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/api-response";
import { authenticateAdmin } from "@/lib/auth";

// Mock match logs data
const mockMatchLogs = [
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
    created_at: "2025-11-27T09:00:00.000Z",
    user_email: "user1@example.com",
    matched_user_email: "user2@example.com",
    user_name: "Jane Doe",
    matched_user_name: "John Doe",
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
    created_at: "2025-11-27T09:05:00.000Z",
    user_email: "user1@example.com",
    matched_user_email: "user3@example.com",
    user_name: "Jane Doe",
    matched_user_name: "Alice Smith",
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
    created_at: "2025-11-25T09:00:00.000Z",
    user_email: "user2@example.com",
    matched_user_email: "user4@example.com",
    user_name: "John Doe",
    matched_user_name: "Bob Johnson",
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
    created_at: "2025-11-22T09:00:00.000Z",
    user_email: "user3@example.com",
    matched_user_email: "user5@example.com",
    user_name: "Alice Smith",
    matched_user_name: "Charlie Brown",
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
    created_at: "2025-11-27T09:10:00.000Z",
    user_email: "user4@example.com",
    matched_user_email: "user1@example.com",
    user_name: "Bob Johnson",
    matched_user_name: "Jane Doe",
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
    const batchNumber = searchParams.get("batch_number");
    const matchDate = searchParams.get("match_date");
    const limit = parseInt(searchParams.get("limit") || "100");

    // Filter match logs
    let filteredLogs = [...mockMatchLogs];

    if (batchNumber) {
      const batchNum = parseInt(batchNumber);
      filteredLogs = filteredLogs.filter((log) => log.batch_number === batchNum);
    }

    if (matchDate) {
      filteredLogs = filteredLogs.filter((log) => log.match_date === matchDate);
    }

    // Sort by created_at (newest first)
    filteredLogs.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    // Limit results
    const total = filteredLogs.length;
    const paginatedLogs = filteredLogs.slice(0, limit);

    return successResponse(
      {
        total,
        logs: paginatedLogs,
      },
      "Match logs fetched successfully"
    );
  } catch (error: any) {
    return errorResponse(error.message || "Failed to fetch match logs", 500);
  }
}
