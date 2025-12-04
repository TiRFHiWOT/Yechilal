export interface User {
  id: string;
  name: string;
  phone?: string;
  profileImage?: string;
  createdAt?: string;
}

export interface Group {
  id: string;
  name: string;
  members: string[];
  createdAt?: string;
}

export interface ExpenseSplit {
  userId: string;
  owedAmount: number;
  isPaid: boolean;
}

export interface Expense {
  id: string;
  groupId: string;
  payerId: string;
  amount: number;
  description: string;
  split: ExpenseSplit[];
  timestamp: string;
  isPending?: boolean;
  category?: string;
}

export interface Balance {
  userId: string;
  userName: string;
  balance: number; // Positive means they owe you, negative means you owe them
}

export type SplitMethod = "equal" | "custom";

export type TelebirrPaymentStatus = "pending" | "confirmed" | "failed";

export interface TelebirrPaymentIntent {
  reference: string;
  expenseId: string;
  userId: string;
  amount: number;
  description: string;
  qrPayload: string;
  status: TelebirrPaymentStatus;
  createdAt: string;
  expiresAt?: string;
  helperText?: string;
  lastCheckedAt?: string;
}

export type SpendingPeriod = "daily" | "weekly" | "monthly" | "annual";

export interface Budget {
  id: string;
  userId: string;
  dailyLimit?: number;
  weeklyLimit?: number;
  monthlyLimit?: number;
  annualLimit?: number;
  currency: string;
  updatedAt: string;
}

export interface ExpectedCategorySpending {
  id: string;
  userId: string;
  category: string;
  period: SpendingPeriod;
  expectedAmount: number;
  currency: string;
  updatedAt: string;
}

export interface SpendingStats {
  period: SpendingPeriod;
  totalSpent: number;
  limit?: number;
  percentage: number;
  transactionCount: number;
  categoryBreakdown?: { [category: string]: number };
}

export interface BudgetStatus {
  period: SpendingPeriod;
  spent: number;
  limit?: number;
  percentage: number;
  isExceeded: boolean;
  isWarning: boolean; // 80-100%
  category?: string; // For category budgets
}
