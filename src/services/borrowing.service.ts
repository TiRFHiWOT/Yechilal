import { supabase } from "../config/supabase";
import { SpendingPeriod } from "../types";
import { getDateRangeForPeriod } from "../utils/date-utils";

export interface Borrowing {
  id: string;
  userId: string;
  fromPeriod: SpendingPeriod;
  fromDate: string;
  amount: number;
  borrowedAt: string;
  weekId: string;
}

/**
 * Get ISO week number (YYYY-WW format)
 * Uses ISO 8601 week numbering (week starts on Monday)
 */
function getWeekId(date: Date): string {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  // Set to nearest Thursday (ISO week starts on Monday)
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  // Get first day of year
  const yearStart = new Date(d.getFullYear(), 0, 1);
  // Calculate week number
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${d.getFullYear()}-W${weekNo.toString().padStart(2, "0")}`;
}

/**
 * Get date for next period
 */
function getNextPeriodDate(period: SpendingPeriod): Date {
  const now = new Date();
  const next = new Date(now);

  switch (period) {
    case "daily":
      next.setDate(now.getDate() + 1);
      break;
    case "weekly":
      // Next Monday
      const daysUntilMonday = (8 - now.getDay()) % 7 || 7;
      next.setDate(now.getDate() + daysUntilMonday);
      break;
    case "monthly":
      next.setMonth(now.getMonth() + 1, 1);
      break;
    case "annual":
      next.setFullYear(now.getFullYear() + 1, 0, 1);
      break;
  }

  return next;
}

export const borrowingService = {
  /**
   * Get borrowing count for current week
   */
  async getBorrowingCountThisWeek(userId: string): Promise<number> {
    const weekId = getWeekId(new Date());
    const { data, error } = await supabase
      .from("borrowings")
      .select("id")
      .eq("user_id", userId)
      .eq("week_id", weekId);

    if (error) throw error;
    return data?.length || 0;
  },

  /**
   * Check if user can borrow
   */
  async canBorrow(
    userId: string,
    amount: number,
    period: SpendingPeriod
  ): Promise<{
    allowed: boolean;
    reason?: string;
    remainingBorrows?: number;
    canBorrow?: boolean;
  }> {
    // Check weekly limit (max 3 per week)
    const count = await this.getBorrowingCountThisWeek(userId);
    if (count >= 3) {
      return {
        allowed: false,
        canBorrow: false,
        reason: "Maximum 3 borrows per week reached",
        remainingBorrows: 0,
      };
    }

    // Check if borrowing from next period is valid
    const nextDate = getNextPeriodDate(period);
    const today = new Date();
    if (nextDate <= today) {
      return {
        allowed: false,
        canBorrow: false,
        reason: "Cannot borrow from past periods",
      };
    }

    // Check available funds in next period
    const remainingInfo = await this.getNextPeriodRemainingBudget(
      userId,
      period
    );
    if (remainingInfo.remaining <= 0) {
      return {
        allowed: false,
        canBorrow: false,
        reason: "No funds available in next period",
        remainingBorrows: 3 - count,
      };
    }

    if (amount > remainingInfo.remaining) {
      return {
        allowed: false,
        canBorrow: false,
        reason: `Amount exceeds available funds (${remainingInfo.remaining.toFixed(
          2
        )} ETB)`,
        remainingBorrows: 3 - count,
      };
    }

    // Note: Allow multiple borrows from same period (up to weekly limit)
    // The unique constraint prevents duplicate borrows for same period+date

    return {
      allowed: true,
      canBorrow: true,
      remainingBorrows: 3 - count,
    };
  },

  /**
   * Get borrowing for a specific period and date
   */
  async getBorrowingForPeriod(
    userId: string,
    period: SpendingPeriod,
    date: string
  ): Promise<Borrowing | null> {
    const { data, error } = await supabase
      .from("borrowings")
      .select("*")
      .eq("user_id", userId)
      .eq("from_period", period)
      .eq("from_date", date)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    return {
      id: data.id,
      userId: data.user_id,
      fromPeriod: data.from_period as SpendingPeriod,
      fromDate: data.from_date,
      amount: parseFloat(data.amount),
      borrowedAt: data.borrowed_at,
      weekId: data.week_id,
    };
  },

  /**
   * Get all borrowings for a user
   */
  async getUserBorrowings(userId: string): Promise<Borrowing[]> {
    const { data, error } = await supabase
      .from("borrowings")
      .select("*")
      .eq("user_id", userId)
      .order("borrowed_at", { ascending: false });

    if (error) throw error;

    return (data || []).map((item) => ({
      id: item.id,
      userId: item.user_id,
      fromPeriod: item.from_period as SpendingPeriod,
      fromDate: item.from_date,
      amount: parseFloat(item.amount),
      borrowedAt: item.borrowed_at,
      weekId: item.week_id,
    }));
  },

  /**
   * Borrow from next period
   */
  async borrowFromNextPeriod(
    userId: string,
    amount: number,
    period: SpendingPeriod
  ): Promise<Borrowing> {
    // Check if borrowing is allowed
    const canBorrowResult = await this.canBorrow(userId, amount, period);
    if (!canBorrowResult.allowed) {
      throw new Error(canBorrowResult.reason || "Borrowing not allowed");
    }

    const nextDate = getNextPeriodDate(period);
    const weekId = getWeekId(new Date());

    const { data, error } = await supabase
      .from("borrowings")
      .insert([
        {
          user_id: userId,
          from_period: period,
          from_date: nextDate.toISOString().split("T")[0],
          amount,
          week_id: weekId,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return {
      id: data.id,
      userId: data.user_id,
      fromPeriod: data.from_period as SpendingPeriod,
      fromDate: data.from_date,
      amount: parseFloat(data.amount),
      borrowedAt: data.borrowed_at,
      weekId: data.week_id,
    };
  },

  /**
   * Get total borrowed amount for a period and date
   */
  async getBorrowedAmount(
    userId: string,
    period: SpendingPeriod,
    date: string
  ): Promise<number> {
    const borrowing = await this.getBorrowingForPeriod(userId, period, date);
    return borrowing ? borrowing.amount : 0;
  },

  /**
   * Delete borrowing (for testing/reset)
   */
  async deleteBorrowing(borrowingId: string): Promise<void> {
    const { error } = await supabase
      .from("borrowings")
      .delete()
      .eq("id", borrowingId);

    if (error) throw error;
  },

  /**
   * Get remaining budget for next period (after borrowings and expected spending)
   */
  async getNextPeriodRemainingBudget(
    userId: string,
    period: SpendingPeriod
  ): Promise<{
    remaining: number;
    nextPeriodLimit: number;
    alreadyBorrowed: number;
    expectedSpending: number;
  }> {
    // Import budget service dynamically to avoid circular dependency
    const { budgetService } = await import("./budget.service");
    const { expenseTrackingService } = await import(
      "./expense-tracking.service"
    );

    // Get next period date
    const nextDate = getNextPeriodDate(period);
    const nextDateStr = nextDate.toISOString().split("T")[0];

    // Get budget for next period
    const budget = await budgetService.getUserBudget(userId);
    if (!budget) {
      return {
        remaining: 0,
        nextPeriodLimit: 0,
        alreadyBorrowed: 0,
        expectedSpending: 0,
      };
    }

    // Get limit for next period
    let nextPeriodLimit = 0;
    switch (period) {
      case "daily":
        nextPeriodLimit = budget.dailyLimit || 0;
        break;
      case "weekly":
        nextPeriodLimit = budget.weeklyLimit || 0;
        break;
      case "monthly":
        nextPeriodLimit = budget.monthlyLimit || 0;
        break;
      case "annual":
        nextPeriodLimit = budget.annualLimit || 0;
        break;
    }

    // Get already borrowed amount for next period
    const borrowing = await this.getBorrowingForPeriod(
      userId,
      period,
      nextDateStr
    );
    const alreadyBorrowed = borrowing ? borrowing.amount : 0;

    // Get expected spending for next period (from expected_category_spending)
    // Note: Expected spending is for tracking/planning only, not a reservation
    // So we don't subtract it from available borrowing amount
    const expectedSpendingList =
      await budgetService.getUserExpectedCategorySpending(userId);
    const expectedForPeriod = expectedSpendingList.filter(
      (e) => e.period === period
    );
    const expectedSpending = expectedForPeriod.reduce(
      (sum, e) => sum + e.expectedAmount,
      0
    );

    // Calculate remaining
    // Only subtract already borrowed amounts, not expected spending
    // Expected spending is just a planning tool, not a reserved amount
    const remaining = Math.max(0, nextPeriodLimit - alreadyBorrowed);

    return {
      remaining,
      nextPeriodLimit,
      alreadyBorrowed,
      expectedSpending,
    };
  },
};
