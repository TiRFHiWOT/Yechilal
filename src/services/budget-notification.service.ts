import Toast from "react-native-toast-message";
import { budgetService } from "./budget.service";
import { expenseTrackingService } from "./expense-tracking.service";
import { SpendingPeriod } from "../types";
import i18n from "../utils/i18n";

export const budgetNotificationService = {
  /**
   * Check budget status and show notifications if needed
   * Only checks period budgets (not category spending, as those are expected amounts, not limits)
   */
  async checkAndNotifyBudgetStatus(
    userId: string,
    period: SpendingPeriod
  ): Promise<void> {
    try {
      // Check period budget
      const budget = await budgetService.getUserBudget(userId);
      if (!budget) return; // No budget set

      // For daily period, use exempt-aware calculation
      const spent =
        period === "daily"
          ? await expenseTrackingService.calculateDailySpendingExcludingExempt(
              userId
            )
          : await expenseTrackingService.calculateSpending(userId, period);
      const limit =
        period === "daily"
          ? budget.dailyLimit
          : period === "weekly"
          ? budget.weeklyLimit
          : period === "monthly"
          ? budget.monthlyLimit
          : budget.annualLimit;

      if (!limit) return; // No limit set for this period

      const percentage = (spent / limit) * 100;

      // Show notification if exceeded (over 100%)
      if (percentage > 100) {
        const periodLabel =
          period === "daily"
            ? "Today"
            : period === "weekly"
            ? "This week"
            : period === "monthly"
            ? "This month"
            : "This year";

        Toast.show({
          type: "error",
          text1: "Budget Exceeded",
          text2: `You've exceeded your ${periodLabel} budget (${spent.toFixed(
            2
          )} / ${limit.toFixed(2)} ETB)`,
          visibilityTime: 5000,
        });
      }
      // Show notification if exactly at limit (100%)
      else if (percentage === 100) {
        const periodLabel =
          period === "daily"
            ? "today"
            : period === "weekly"
            ? "this week"
            : period === "monthly"
            ? "this month"
            : "this year";

        Toast.show({
          type: "info",
          text1: i18n.t("budgetLimitReached"),
          text2: `You've reached your ${periodLabel} budget limit (${spent.toFixed(
            2
          )} / ${limit.toFixed(2)} ETB)`,
          visibilityTime: 4000,
        });
      }
      // Show warning if approaching limit (80-100%)
      else if (percentage >= 80 && percentage < 100) {
        const periodLabel =
          period === "daily"
            ? "today"
            : period === "weekly"
            ? "this week"
            : period === "monthly"
            ? "this month"
            : "this year";

        Toast.show({
          type: "warning",
          text1: "Budget Warning",
          text2: `You've used ${percentage.toFixed(
            0
          )}% of your ${periodLabel} budget`,
          visibilityTime: 4000,
        });
      }
    } catch (error) {
      console.error("Error checking budget status:", error);
      // Don't show error to user, just log it
    }
  },

  /**
   * Check all period budgets after expense creation
   */
  async checkAllBudgetsAfterExpense(userId: string): Promise<void> {
    const periods: SpendingPeriod[] = ["daily", "weekly", "monthly", "annual"];

    // Check period budgets only
    for (const period of periods) {
      await this.checkAndNotifyBudgetStatus(userId, period);
    }
  },
};
