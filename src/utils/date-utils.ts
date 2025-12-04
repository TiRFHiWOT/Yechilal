import { SpendingPeriod } from "../types";

export interface DateRange {
  start: Date;
  end: Date;
}

/**
 * Get the start and end of today (00:00:00 to 23:59:59)
 */
export function getTodayRange(): DateRange {
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );
  const end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  );
  return { start, end };
}

/**
 * Get the start (Monday) and end (Sunday) of the current week
 */
export function getCurrentWeekRange(): DateRange {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
  const monday = new Date(now.setDate(diff));
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  return { start: monday, end: sunday };
}

/**
 * Get the start (1st day) and end (last day) of the current month
 */
export function getCurrentMonthRange(): DateRange {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
    23,
    59,
    59,
    999
  );
  return { start, end };
}

/**
 * Get the start (Jan 1) and end (Dec 31) of the current year
 */
export function getCurrentYearRange(): DateRange {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  return { start, end };
}

/**
 * Get date range for a given period
 */
export function getDateRangeForPeriod(period: SpendingPeriod): DateRange {
  switch (period) {
    case "daily":
      return getTodayRange();
    case "weekly":
      return getCurrentWeekRange();
    case "monthly":
      return getCurrentMonthRange();
    case "annual":
      return getCurrentYearRange();
    default:
      return getTodayRange();
  }
}

/**
 * Check if a date is within a date range
 */
export function isDateInRange(date: Date, range: DateRange): boolean {
  return date >= range.start && date <= range.end;
}

/**
 * Format date range for display
 */
export function formatDateRange(range: DateRange): string {
  const startStr = range.start.toLocaleDateString();
  const endStr = range.end.toLocaleDateString();
  return `${startStr} - ${endStr}`;
}


