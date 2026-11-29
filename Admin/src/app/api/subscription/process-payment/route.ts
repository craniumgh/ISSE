import { NextRequest, NextResponse } from "next/server";
import { successResponse, errorResponse } from "@/lib/api-response";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "https://app.dhol.ai:4000";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        // Call the actual backend API to process the payment
        const response = await fetch(`${BACKEND_URL}/api/subscription/process-payment`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });

        const data = await response.json();

        if (response.ok && data.success) {
            return successResponse(data.data, data.message || "Payment processed successfully");
        }

        return errorResponse(data.message || "Failed to process payment", response.status || 400);

    } catch (error: any) {
        console.error('Process Payment API error:', error);
        return errorResponse(error.message || "Unable to connect to server. Please try again.", 500);
    }
}
