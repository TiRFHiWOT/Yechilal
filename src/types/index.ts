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
}

export interface Balance {
  userId: string;
  userName: string;
  balance: number; // Positive means they owe you, negative means you owe them
}

export type SplitMethod = "equal" | "custom";
