/**
 * Date-only helpers.
 *
 * Contract:
 * - DOB is stored/returned as `YYYY-MM-DD` (timezone-free).
 * - If a client sends an ISO timestamp (often from `toISOString()`), we normalize the
 *   date component in a fixed target timezone (default IST +05:30) to avoid day shifts.
 */

export const DEFAULT_USER_TZ_OFFSET_MINUTES = 330; // IST

export const normalizeDobToYmd = (input, tzOffsetMinutes = DEFAULT_USER_TZ_OFFSET_MINUTES) => {
  if (input === undefined || input === null) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    const shiftedMs = input.getTime() + (Number(tzOffsetMinutes) || 0) * 60 * 1000;
    const shifted = new Date(shiftedMs);
    const yyyy = shifted.getUTCFullYear();
    const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(shifted.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  const raw = String(input).trim();
  if (!raw) return null;

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // Already `YYYY-MM-DD`.
  const exactYmd = raw.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (exactYmd) return exactYmd[1];

  // Parse as an instant, then shift to target timezone and read date parts.
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    const shiftedMs = parsed.getTime() + (Number(tzOffsetMinutes) || 0) * 60 * 1000;
    const shifted = new Date(shiftedMs);
    const yyyy = shifted.getUTCFullYear();
    const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(shifted.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  // Last-resort: if it starts with YYYY-MM-DD but is unparseable (rare), keep prefix.
  const ymdPrefix = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (ymdPrefix) return ymdPrefix[1];

  return null;
};

