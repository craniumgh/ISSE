/**
 * matchUtils.js
 * Shared utility functions for match-related controllers.
 */

/**
 * Parses match_factors from DB — handles Buffer, string, or object types.
 * Extracted from matchController to avoid 3x code duplication (LOW-2).
 * @param {any} value - raw match_factors from DB row
 * @returns {object} parsed factors or {}
 */
export const parseMatchFactors = (value) => {
    if (value === null || value === undefined) return {};

    if (Buffer.isBuffer(value)) {
        try {
            return JSON.parse(value.toString());
        } catch {
            return {};
        }
    }

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            try {
                return JSON.parse(trimmed);
            } catch {
                return {};
            }
        }
        return {};
    }

    if (typeof value === 'object' && !Array.isArray(value)) {
        return value;
    }

    return {};
};
