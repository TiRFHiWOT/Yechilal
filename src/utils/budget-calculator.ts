/**
 * Budget calculation utilities
 * Calculates period limits from each other with buffers for weekends and unexpected expenses
 */

export interface PeriodLimits {
  dailyLimit?: number;
  weeklyLimit?: number;
  monthlyLimit?: number;
  annualLimit?: number;
}

/**
 * Calculate other period limits from daily limit
 * Accounts for weekends (5 weekdays) and adds 20% buffer for unexpected expenses
 */
export function calculateFromDaily(dailyLimit: number): PeriodLimits {
  const weekdayDaily = dailyLimit; // Average daily including weekends
  const weekendBuffer = 1.2; // 20% buffer for weekends and unexpected expenses

  return {
    dailyLimit,
    weeklyLimit: Math.round(dailyLimit * 7 * weekendBuffer * 100) / 100,
    monthlyLimit: Math.round(dailyLimit * 30.44 * weekendBuffer * 100) / 100, // Average days per month
    annualLimit: Math.round(dailyLimit * 365 * weekendBuffer * 100) / 100,
  };
}

/**
 * Calculate other period limits from weekly limit
 */
export function calculateFromWeekly(weeklyLimit: number): PeriodLimits {
  const weekendBuffer = 1.2;
  const daily = weeklyLimit / 7;

  return {
    dailyLimit: Math.round((daily / weekendBuffer) * 100) / 100,
    weeklyLimit,
    monthlyLimit: Math.round(weeklyLimit * 4.33 * weekendBuffer * 100) / 100, // Average weeks per month
    annualLimit: Math.round(weeklyLimit * 52 * weekendBuffer * 100) / 100,
  };
}

/**
 * Calculate other period limits from monthly limit
 */
export function calculateFromMonthly(monthlyLimit: number): PeriodLimits {
  const weekendBuffer = 1.2;
  const daily = monthlyLimit / 30.44; // Average days per month

  return {
    dailyLimit: Math.round((daily / weekendBuffer) * 100) / 100,
    weeklyLimit: Math.round((monthlyLimit / 4.33 / weekendBuffer) * 100) / 100,
    monthlyLimit,
    annualLimit: Math.round(monthlyLimit * 12 * weekendBuffer * 100) / 100,
  };
}

/**
 * Calculate other period limits from annual limit
 */
export function calculateFromAnnual(annualLimit: number): PeriodLimits {
  const weekendBuffer = 1.2;
  const daily = annualLimit / 365;

  return {
    dailyLimit: Math.round((daily / weekendBuffer) * 100) / 100,
    weeklyLimit: Math.round((annualLimit / 52 / weekendBuffer) * 100) / 100,
    monthlyLimit: Math.round((annualLimit / 12 / weekendBuffer) * 100) / 100,
    annualLimit,
  };
}

/**
 * Calculate all period limits when one is set
 */
export function calculatePeriodLimits(limits: PeriodLimits): PeriodLimits {
  // If daily is set, calculate from daily
  if (
    limits.dailyLimit &&
    !limits.weeklyLimit &&
    !limits.monthlyLimit &&
    !limits.annualLimit
  ) {
    return calculateFromDaily(limits.dailyLimit);
  }

  // If weekly is set, calculate from weekly
  if (
    limits.weeklyLimit &&
    !limits.dailyLimit &&
    !limits.monthlyLimit &&
    !limits.annualLimit
  ) {
    return calculateFromWeekly(limits.weeklyLimit);
  }

  // If monthly is set, calculate from monthly
  if (
    limits.monthlyLimit &&
    !limits.dailyLimit &&
    !limits.weeklyLimit &&
    !limits.annualLimit
  ) {
    return calculateFromMonthly(limits.monthlyLimit);
  }

  // If annual is set, calculate from annual
  if (
    limits.annualLimit &&
    !limits.dailyLimit &&
    !limits.weeklyLimit &&
    !limits.monthlyLimit
  ) {
    return calculateFromAnnual(limits.annualLimit);
  }

  // If multiple are set, prioritize in order: daily > weekly > monthly > annual
  if (limits.dailyLimit) {
    return calculateFromDaily(limits.dailyLimit);
  }
  if (limits.weeklyLimit) {
    return calculateFromWeekly(limits.weeklyLimit);
  }
  if (limits.monthlyLimit) {
    return calculateFromMonthly(limits.monthlyLimit);
  }
  if (limits.annualLimit) {
    return calculateFromAnnual(limits.annualLimit);
  }

  return limits;
}

