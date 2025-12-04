/**
 * Categories that are exempt from daily limits
 * These large one-time payments only count toward weekly/monthly/annual limits
 */
export const EXEMPT_FROM_DAILY_LIMIT = [
  "rent",
  "school_fees",
  "insurance",
  "utilities",
];

/**
 * Check if a category is exempt from daily limits
 */
export function isExemptFromDailyLimit(category?: string): boolean {
  if (!category) return false;
  return EXEMPT_FROM_DAILY_LIMIT.includes(category.toLowerCase());
}

