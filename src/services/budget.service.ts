import { supabase } from "../config/supabase";
import { Budget, ExpectedCategorySpending, SpendingPeriod } from "../types";
import { calculatePeriodLimits } from "../utils/budget-calculator";
import { borrowingService } from "./borrowing.service";
import { getDateRangeForPeriod } from "../utils/date-utils";

export const budgetService = {
  /**
   * Get user's period-based budget (adjusted for borrowings)
   */
  async getUserBudget(userId: string): Promise<Budget | null> {
    const { data, error } = await supabase
      .from("budgets")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    // Get original limits
    const originalBudget: Budget = {
      id: data.id,
      userId: data.user_id,
      dailyLimit: data.daily_limit ? parseFloat(data.daily_limit) : undefined,
      weeklyLimit: data.weekly_limit
        ? parseFloat(data.weekly_limit)
        : undefined,
      monthlyLimit: data.monthly_limit
        ? parseFloat(data.monthly_limit)
        : undefined,
      annualLimit: data.annual_limit
        ? parseFloat(data.annual_limit)
        : undefined,
      currency: data.currency || "ETB",
      updatedAt: data.updated_at,
    };

    // Adjust for borrowings
    const now = new Date();
    const ranges = {
      daily: getDateRangeForPeriod("daily"),
      weekly: getDateRangeForPeriod("weekly"),
      monthly: getDateRangeForPeriod("monthly"),
      annual: getDateRangeForPeriod("annual"),
    };

    // Get all borrowings - we need to check borrowings from future periods that affect current period
    const borrowings = await borrowingService.getUserBorrowings(userId);

    // Filter borrowings that affect current period limits
    // Borrowings from future periods reduce those periods, which cascades down
    const activeBorrowings = borrowings.filter((b) => {
      const borrowDate = new Date(b.fromDate);
      // Include borrowings from future periods that affect current calculations
      // For daily: check if borrowing is from a future day in current week
      // For weekly: check if borrowing is from a future week in current month
      // For monthly: check if borrowing is from a future month in current year
      // For annual: check if borrowing is from next year

      if (b.fromPeriod === "daily") {
        // Borrowing from a future day affects current week
        return borrowDate > now && borrowDate <= ranges.weekly.end;
      } else if (b.fromPeriod === "weekly") {
        // Borrowing from a future week affects current month
        return borrowDate > now && borrowDate <= ranges.monthly.end;
      } else if (b.fromPeriod === "monthly") {
        // Borrowing from a future month affects current year
        return borrowDate > now && borrowDate <= ranges.annual.end;
      } else if (b.fromPeriod === "annual") {
        // Borrowing from next year
        return borrowDate > ranges.annual.end;
      }
      return false;
    });

    // Calculate adjusted limits
    let adjustedBudget = { ...originalBudget };

    for (const borrowing of activeBorrowings) {
      switch (borrowing.fromPeriod) {
        case "daily":
          if (adjustedBudget.dailyLimit) {
            adjustedBudget.dailyLimit = Math.max(
              0,
              adjustedBudget.dailyLimit - borrowing.amount
            );
          }
          // Also reduce weekly/monthly/annual
          if (adjustedBudget.weeklyLimit) {
            adjustedBudget.weeklyLimit = Math.max(
              0,
              adjustedBudget.weeklyLimit - borrowing.amount
            );
          }
          if (adjustedBudget.monthlyLimit) {
            adjustedBudget.monthlyLimit = Math.max(
              0,
              adjustedBudget.monthlyLimit - borrowing.amount
            );
          }
          if (adjustedBudget.annualLimit) {
            adjustedBudget.annualLimit = Math.max(
              0,
              adjustedBudget.annualLimit - borrowing.amount
            );
          }
          break;
        case "weekly":
          if (adjustedBudget.weeklyLimit) {
            adjustedBudget.weeklyLimit = Math.max(
              0,
              adjustedBudget.weeklyLimit - borrowing.amount
            );
          }
          // Also reduce monthly/annual
          if (adjustedBudget.monthlyLimit) {
            adjustedBudget.monthlyLimit = Math.max(
              0,
              adjustedBudget.monthlyLimit - borrowing.amount
            );
          }
          if (adjustedBudget.annualLimit) {
            adjustedBudget.annualLimit = Math.max(
              0,
              adjustedBudget.annualLimit - borrowing.amount
            );
          }
          break;
        case "monthly":
          if (adjustedBudget.monthlyLimit) {
            adjustedBudget.monthlyLimit = Math.max(
              0,
              adjustedBudget.monthlyLimit - borrowing.amount
            );
          }
          // Also reduce annual
          if (adjustedBudget.annualLimit) {
            adjustedBudget.annualLimit = Math.max(
              0,
              adjustedBudget.annualLimit - borrowing.amount
            );
          }
          break;
        case "annual":
          if (adjustedBudget.annualLimit) {
            adjustedBudget.annualLimit = Math.max(
              0,
              adjustedBudget.annualLimit - borrowing.amount
            );
          }
          break;
      }
    }

    return adjustedBudget;
  },

  /**
   * Create or update user's period-based budget
   * Automatically calculates other periods from the one that's set
   */
  async updateBudget(
    userId: string,
    limits: {
      dailyLimit?: number;
      weeklyLimit?: number;
      monthlyLimit?: number;
      annualLimit?: number;
      currency?: string;
    }
  ): Promise<Budget> {
    // Calculate all periods from the one that's set
    const calculatedLimits = calculatePeriodLimits(limits);

    const { data, error } = await supabase
      .from("budgets")
      .upsert(
        {
          user_id: userId,
          daily_limit: calculatedLimits.dailyLimit ?? null,
          weekly_limit: calculatedLimits.weeklyLimit ?? null,
          monthly_limit: calculatedLimits.monthlyLimit ?? null,
          annual_limit: calculatedLimits.annualLimit ?? null,
          currency: limits.currency || "ETB",
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "user_id",
        }
      )
      .select()
      .single();

    if (error) throw error;

    return {
      id: data.id,
      userId: data.user_id,
      dailyLimit: data.daily_limit ? parseFloat(data.daily_limit) : undefined,
      weeklyLimit: data.weekly_limit
        ? parseFloat(data.weekly_limit)
        : undefined,
      monthlyLimit: data.monthly_limit
        ? parseFloat(data.monthly_limit)
        : undefined,
      annualLimit: data.annual_limit
        ? parseFloat(data.annual_limit)
        : undefined,
      currency: data.currency || "ETB",
      updatedAt: data.updated_at,
    };
  },

  /**
   * Get all expected category spending for a user
   */
  async getUserExpectedCategorySpending(
    userId: string
  ): Promise<ExpectedCategorySpending[]> {
    const { data, error } = await supabase
      .from("expected_category_spending")
      .select("*")
      .eq("user_id", userId)
      .order("category", { ascending: true })
      .order("period", { ascending: true });

    if (error) throw error;

    return (data || []).map((item) => ({
      id: item.id,
      userId: item.user_id,
      category: item.category,
      period: item.period as SpendingPeriod,
      expectedAmount: parseFloat(item.expected_amount),
      currency: item.currency || "ETB",
      updatedAt: item.updated_at,
    }));
  },

  /**
   * Get expected spending for a specific category and period
   */
  async getExpectedCategorySpending(
    userId: string,
    category: string,
    period: SpendingPeriod
  ): Promise<ExpectedCategorySpending | null> {
    const { data, error } = await supabase
      .from("expected_category_spending")
      .select("*")
      .eq("user_id", userId)
      .eq("category", category)
      .eq("period", period)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    return {
      id: data.id,
      userId: data.user_id,
      category: data.category,
      period: data.period as SpendingPeriod,
      expectedAmount: parseFloat(data.expected_amount),
      currency: data.currency || "ETB",
      updatedAt: data.updated_at,
    };
  },

  /**
   * Create or update expected category spending
   */
  async updateExpectedCategorySpending(
    userId: string,
    category: string,
    period: SpendingPeriod,
    expectedAmount: number,
    currency: string = "ETB"
  ): Promise<ExpectedCategorySpending> {
    const { data, error } = await supabase
      .from("expected_category_spending")
      .upsert(
        {
          user_id: userId,
          category,
          period,
          expected_amount: expectedAmount,
          currency,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "user_id,category,period",
        }
      )
      .select()
      .single();

    if (error) throw error;

    return {
      id: data.id,
      userId: data.user_id,
      category: data.category,
      period: data.period as SpendingPeriod,
      expectedAmount: parseFloat(data.expected_amount),
      currency: data.currency || "ETB",
      updatedAt: data.updated_at,
    };
  },

  /**
   * Delete expected category spending
   */
  async deleteExpectedCategorySpending(
    userId: string,
    category: string,
    period: SpendingPeriod
  ): Promise<void> {
    const { error } = await supabase
      .from("expected_category_spending")
      .delete()
      .eq("user_id", userId)
      .eq("category", category)
      .eq("period", period);

    if (error) throw error;
  },

  /**
   * Delete user's period-based budget
   */
  async deleteBudget(userId: string): Promise<void> {
    const { error } = await supabase
      .from("budgets")
      .delete()
      .eq("user_id", userId);

    if (error) throw error;
  },
};
