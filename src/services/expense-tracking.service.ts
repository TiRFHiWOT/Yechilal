import { supabase } from "../config/supabase";
import { Expense, ExpenseSplit, SpendingPeriod, SpendingStats } from "../types";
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
        (split: ExpenseSplit) => split.userId === userId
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
   * All expenses within the date range are counted, regardless of category period.
   * Category period is only used for budget limit comparison, not for filtering expenses.
   */
  async calculateSpending(
    userId: string,
    period: SpendingPeriod
  ): Promise<number> {
    const expenses = await this.getUserExpenses(userId, period);
    let total = 0;

    expenses.forEach((expense) => {
      // For daily period, exclude exempt categories (e.g., rent, school fees)
      // These should only count toward their specific period budgets
      if (period === "daily" && expense.category) {
        if (isExemptFromDailyLimit(expense.category)) {
          return; // Skip exempt categories for daily calculation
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
