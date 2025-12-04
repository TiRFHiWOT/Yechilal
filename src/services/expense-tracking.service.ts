import { supabase } from "../config/supabase";
import { Expense, SpendingPeriod, SpendingStats } from "../types";
import { getDateRangeForPeriod } from "../utils/date-utils";
import { isExemptFromDailyLimit } from "../utils/category-exemptions";
import { expenseService } from "./expense.service";

export const expenseTrackingService = {
  /**
   * Get all expenses where user is payer or participant
   */
  async getUserExpenses(
    userId: string,
    period?: SpendingPeriod
  ): Promise<Expense[]> {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .order("timestamp", { ascending: false });

    if (error) throw error;

    const allExpenses = (data || []).map((exp) => {
      // Map from database format to Expense type
      const split = Array.isArray(exp.split) ? exp.split : [];
      return {
        id: exp.id,
        groupId: exp.group_id,
        payerId: exp.payer_id,
        amount: parseFloat(exp.amount),
        description: exp.description,
        split,
        timestamp: exp.timestamp,
        category: exp.category || undefined,
      };
    });

    // Filter expenses where user is payer or participant
    const userExpenses = allExpenses.filter((expense) => {
      const isPayer = expense.payerId === userId;
      const isParticipant = expense.split.some(
        (split) => split.userId === userId
      );
      return isPayer || isParticipant;
    });

    // Filter by period if specified
    if (period) {
      const range = getDateRangeForPeriod(period);
      return userExpenses.filter((expense) => {
        const expenseDate = new Date(expense.timestamp);
        return expenseDate >= range.start && expenseDate <= range.end;
      });
    }

    return userExpenses;
  },

  /**
   * Calculate total spending for a user in a period
   * Counts expenses where user is payer OR participant
   * Only counts expenses whose category matches the period
   * (e.g., monthly expenses only count toward monthly limit)
   */
  async calculateSpending(
    userId: string,
    period: SpendingPeriod
  ): Promise<number> {
    const expenses = await this.getUserExpenses(userId, period);
    let total = 0;

    // Get expected spending to determine category periods
    const { budgetService } = await import("./budget.service");
    const expectedSpending =
      await budgetService.getUserExpectedCategorySpending(userId);

    expenses.forEach((expense) => {
      // If expense has a category, check if it matches the period
      if (expense.category) {
        const categoryExpected = expectedSpending.find(
          (e) => e.category === expense.category
        );
        // If category has a defined period, only count if it matches
        if (categoryExpected && categoryExpected.period !== period) {
          return; // Skip - category belongs to different period
        }
        // If no expected spending defined for category, use old logic for daily
        if (!categoryExpected && period === "daily") {
          // For daily period without category period info, exclude exempt categories
          if (isExemptFromDailyLimit(expense.category)) {
            return; // Skip this expense for daily calculation
          }
        }
      } else {
        // No category - use old logic for daily
        if (period === "daily") {
          // Uncategorized expenses count toward daily
        }
      }

      if (expense.payerId === userId) {
        // User paid the full amount
        total += expense.amount;
      } else {
        // User is a participant - count their share
        const userSplit = expense.split.find(
          (split) => split.userId === userId
        );
        if (userSplit) {
          total += userSplit.owedAmount;
        }
      }
    });

    return total;
  },

  /**
   * Calculate daily spending excluding exempt categories
   * Used for daily limit checks
   */
  async calculateDailySpendingExcludingExempt(userId: string): Promise<number> {
    const expenses = await this.getUserExpenses(userId, "daily");
    let total = 0;

    expenses.forEach((expense) => {
      // Skip exempt categories
      if (isExemptFromDailyLimit(expense.category)) {
        return;
      }

      if (expense.payerId === userId) {
        total += expense.amount;
      } else {
        const userSplit = expense.split.find(
          (split) => split.userId === userId
        );
        if (userSplit) {
          total += userSplit.owedAmount;
        }
      }
    });

    return total;
  },

  /**
   * Get spending breakdown by category for a period
   */
  async getSpendingByCategory(
    userId: string,
    period: SpendingPeriod
  ): Promise<{ [category: string]: number }> {
    const expenses = await this.getUserExpenses(userId, period);
    const categoryBreakdown: { [category: string]: number } = {};

    expenses.forEach((expense) => {
      const category = expense.category || "uncategorized";
      let amount = 0;

      if (expense.payerId === userId) {
        amount = expense.amount;
      } else {
        const userSplit = expense.split.find(
          (split) => split.userId === userId
        );
        if (userSplit) {
          amount = userSplit.owedAmount;
        }
      }

      if (amount > 0) {
        categoryBreakdown[category] =
          (categoryBreakdown[category] || 0) + amount;
      }
    });

    return categoryBreakdown;
  },

  /**
   * Get spending stats for all periods
   */
  async getSpendingStats(userId: string): Promise<SpendingStats[]> {
    const periods: SpendingPeriod[] = ["daily", "weekly", "monthly", "annual"];

    const stats = await Promise.all(
      periods.map(async (period) => {
        const totalSpent = await this.calculateSpending(userId, period);
        const categoryBreakdown = await this.getSpendingByCategory(
          userId,
          period
        );
        const expenses = await this.getUserExpenses(userId, period);

        return {
          period,
          totalSpent,
          limit: undefined, // Will be set by budget service
          percentage: 0, // Will be calculated when limit is known
          transactionCount: expenses.length,
          categoryBreakdown,
        };
      })
    );

    return stats;
  },

  /**
   * Get spending for a specific category in a period
   */
  async getCategorySpending(
    userId: string,
    category: string,
    period: SpendingPeriod
  ): Promise<number> {
    const expenses = await this.getUserExpenses(userId, period);
    let total = 0;

    expenses
      .filter((exp) => (exp.category || "uncategorized") === category)
      .forEach((expense) => {
        if (expense.payerId === userId) {
          total += expense.amount;
        } else {
          const userSplit = expense.split.find(
            (split) => split.userId === userId
          );
          if (userSplit) {
            total += userSplit.owedAmount;
          }
        }
      });

    return total;
  },
};
