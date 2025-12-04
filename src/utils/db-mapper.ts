import { Expense, Group, User } from "../types";

/**
 * Maps database snake_case columns to TypeScript camelCase properties
 */

export function mapExpenseFromDb(dbExpense: any): Expense {
  return {
    id: dbExpense.id,
    groupId: dbExpense.group_id || dbExpense.groupId,
    payerId: dbExpense.payer_id || dbExpense.payerId,
    amount: dbExpense.amount,
    description: dbExpense.description,
    split: dbExpense.split,
    timestamp: dbExpense.timestamp,
    category: dbExpense.category || undefined,
  };
}

export function mapGroupFromDb(dbGroup: any): Group {
  return {
    id: dbGroup.id,
    name: dbGroup.name,
    members: dbGroup.members,
    createdAt: dbGroup.created_at || dbGroup.createdAt,
  };
}

export function mapUserFromDb(dbUser: any): User {
  return {
    id: dbUser.id,
    name: dbUser.name,
    phone: dbUser.phone,
    profileImage: dbUser.profile_image || dbUser.profileImage,
    createdAt: dbUser.created_at || dbUser.createdAt,
  };
}

export function mapExpenseToDb(expense: Expense): any {
  return {
    group_id: expense.groupId,
    payer_id: expense.payerId,
    amount: expense.amount,
    description: expense.description,
    split: expense.split,
    timestamp: expense.timestamp,
  };
}
