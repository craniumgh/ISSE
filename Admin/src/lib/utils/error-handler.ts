import { ApiError } from '@/services/api/config';

/**
 * Extract error message from various error formats
 */
export function getErrorMessage(error: any): string {
    // If it's an ApiError with message
    if (error?.message) {
        return error.message;
    }

    // If it's a response object with message
    if (error?.response?.data?.message) {
        return error.response.data.message;
    }

    // If it's a string
    if (typeof error === 'string') {
        return error;
    }

    // If it has errors array (validation errors)
    if (error?.errors && Array.isArray(error.errors)) {
        return error.errors.map((e: any) => e.message || e).join(', ');
    }

    // Default fallback
    return 'An unexpected error occurred';
}

/**
 * Extract status code from error
 */
export function getErrorStatus(error: any): number {
    return error?.status || error?.response?.status || 500;
}

/**
 * Check if error is a specific status code
 */
export function isErrorStatus(error: any, status: number): boolean {
    return getErrorStatus(error) === status;
}

/**
 * Format API error for display
 */
export function formatApiError(error: any): {
    message: string;
    status: number;
    type: 'error' | 'warning';
} {
    const status = getErrorStatus(error);
    const message = getErrorMessage(error);

    return {
        message,
        status,
        type: status >= 500 ? 'error' : 'warning',
    };
}
