import { supabase } from "../config/supabase";
import { Expense, ExpenseSplit } from "../types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { mapExpenseFromDb } from "../utils/db-mapper";

const EXPENSES_CACHE_KEY = "@yechilal_expenses_cache";

export const expenseService = {
  async createExpense(
    groupId: string,
    payerId: string,
    amount: number,
    description: string,
    splits: ExpenseSplit[]
  ): Promise<Expense> {
    const { data, error } = await supabase
      .from("expenses")
      .insert([
        {
          group_id: groupId,
          payer_id: payerId,
          amount,
          description,
          split: splits,
          timestamp: new Date().toISOString(),
        },
      ])
      .select()
      .single();

    if (error) throw error;
    await this.invalidateCache();
    return mapExpenseFromDb(data);
  },

  async getGroupExpenses(groupId: string): Promise<Expense[]> {
    // Try cache first
    const cacheKey = `${EXPENSES_CACHE_KEY}_${groupId}`;
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.timestamp < 60000) {
        // Cache for 1 minute
        return parsed.data;
      }
    }

    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .eq("group_id", groupId)
      .order("timestamp", { ascending: false });

    if (error) throw error;

    // Map from snake_case to camelCase
    const mappedData = (data || []).map(mapExpenseFromDb);

    // Cache the result
    await AsyncStorage.setItem(
      cacheKey,
      JSON.stringify({
        data: mappedData,
        timestamp: Date.now(),
      })
    );

    return mappedData;
  },

  async markSplitAsPaid(expenseId: string, userId: string) {
    const expense = await this.getExpenseById(expenseId);
    if (!expense) throw new Error("Expense not found");

    const updatedSplit = expense.split.map((s) =>
      s.userId === userId ? { ...s, isPaid: true } : s
    );

    const { data, error } = await supabase
      .from("expenses")
      .update({ split: updatedSplit })
      .eq("id", expenseId)
      .select()
      .single();

    if (error) throw error;
    await this.invalidateCache();
    return mapExpenseFromDb(data);
  },

  /**
   * Confirm a payment with a backend integration before marking as paid.
   * Expects a Postgres function `confirm_payment(expense_id uuid, participant_id uuid)`
   * that returns { confirmed: boolean }. Falls back to markSplitAsPaid when the RPC
   * is not implemented (development mode).
   */
  async confirmPayment(expenseId: string, userId: string) {
    try {
      const { data, error } = await supabase.rpc("confirm_payment", {
        expense_id: expenseId,
        participant_id: userId,
      });

      if (error) {
        // Function not found or not yet implemented: fall back for dev environments
        if (error.code === "PGRST302" || error.message?.includes("function")) {
          console.warn(
            "confirm_payment RPC not found; falling back to markSplitAsPaid"
          );
          return this.markSplitAsPaid(expenseId, userId);
        }
        throw error;
      }

      // If backend returns a confirmation flag ensure it's true before marking
      if (data && typeof (data as any).confirmed !== "undefined") {
        if (!(data as any).confirmed) {
          throw new Error("Payment not confirmed yet");
        }
      }

      return this.markSplitAsPaid(expenseId, userId);
    } catch (error) {
      throw error;
    }
  },

  async getExpenseById(expenseId: string): Promise<Expense | null> {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .eq("id", expenseId)
      .single();

    if (error) throw error;
    return data ? mapExpenseFromDb(data) : null;
  },

  calculateBalances(expenses: Expense[], currentUserId: string) {
    const balances: { [userId: string]: number } = {};

    expenses.forEach((expense) => {
      expense.split.forEach((split) => {
        if (split.isPaid) return; // Skip paid splits

        if (
          expense.payerId === currentUserId &&
          split.userId !== currentUserId
        ) {
          // You paid, they owe you (positive balance)
          if (!balances[split.userId]) {
            balances[split.userId] = 0;
          }
          balances[split.userId] += split.owedAmount;
        } else if (
          expense.payerId !== currentUserId &&
          split.userId === currentUserId
        ) {
          // They paid, you owe them (negative balance for the payer)
          if (!balances[expense.payerId]) {
            balances[expense.payerId] = 0;
          }
          balances[expense.payerId] -= split.owedAmount;
        }
      });
    });

    return balances;
  },

  async invalidateCache() {
    const keys = await AsyncStorage.getAllKeys();
    const expenseKeys = keys.filter((key) =>
      key.startsWith(EXPENSES_CACHE_KEY)
    );
    await AsyncStorage.multiRemove(expenseKeys);
  },
};
