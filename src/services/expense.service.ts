import { supabase } from "../config/supabase";
import { Expense, ExpenseSplit } from "../types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { mapExpenseFromDb } from "../utils/db-mapper";
import {
  PendingExpensePayload,
  PendingPaymentPayload,
  syncService,
} from "./sync.service";

const EXPENSES_CACHE_KEY = "@yechilal_expenses_cache";

const cacheKeyForGroup = (groupId: string) =>
  `${EXPENSES_CACHE_KEY}_${groupId}`;

const isNetworkError = (error: any) => {
  if (!error) return false;
  const message = error.message || error.toString?.() || "";
  return (
    message.includes("Failed to fetch") ||
    message.includes("Network request failed") ||
    message.includes("Socket") ||
    message.includes("fetch") ||
    error.code === "ECONNABORTED"
  );
};

const addPendingExpenseToCache = async (groupId: string, expense: Expense) => {
  const cacheKey = cacheKeyForGroup(groupId);
  const cached = await AsyncStorage.getItem(cacheKey);
  let data: Expense[] = [];
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed?.data)) {
        data = parsed.data;
      }
    } catch {
      data = [];
    }
  }
  const updated = {
    data: [expense, ...data.filter((item) => item.id !== expense.id)],
    timestamp: Date.now(),
  };
  await AsyncStorage.setItem(cacheKey, JSON.stringify(updated));
};

const removePendingExpenseFromCache = async (
  groupId: string,
  pendingId: string
) => {
  const cacheKey = cacheKeyForGroup(groupId);
  const cached = await AsyncStorage.getItem(cacheKey);
  if (!cached) return;
  try {
    const parsed = JSON.parse(cached);
    if (Array.isArray(parsed?.data)) {
      parsed.data = parsed.data.filter(
        (item: Expense) => item.id !== pendingId
      );
      await AsyncStorage.setItem(cacheKey, JSON.stringify(parsed));
    }
  } catch (error) {
    console.warn("Failed to remove pending expense from cache", error);
  }
};

const createExpenseRemote = async ({
  groupId,
  payerId,
  amount,
  description,
  splits,
  category,
}: PendingExpensePayload) => {
  const { data, error } = await supabase
    .from("expenses")
    .insert([
      {
        group_id: groupId,
        payer_id: payerId,
        amount,
        description,
        split: splits,
        category: category || null,
        timestamp: new Date().toISOString(),
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return mapExpenseFromDb(data);
};

const confirmPaymentRemote = async ({
  expenseId,
  userId,
  reference,
}: PendingPaymentPayload) => {
  const params: Record<string, any> = {
    expense_id: expenseId,
    participant_id: userId,
  };

  if (reference) {
    params.payment_reference = reference;
  }

  const { data, error } = await supabase.rpc("confirm_payment", params);

  if (error) {
    if (error.code === "PGRST302" || error.message?.includes("function")) {
      console.warn(
        "confirm_payment RPC not found; falling back to markSplitAsPaid"
      );
      return "fallback";
    }
    throw error;
  }

  if (data && typeof (data as any).confirmed !== "undefined") {
    if (!(data as any).confirmed) {
      throw new Error("Payment not confirmed yet");
    }
  }

  return "confirmed";
};

export const expenseService = {
  async createExpense(
    groupId: string,
    payerId: string,
    amount: number,
    description: string,
    splits: ExpenseSplit[],
    category?: string
  ): Promise<Expense> {
    const payload: PendingExpensePayload = {
      groupId,
      payerId,
      amount,
      description,
      splits,
      tempId: "",
      category,
    };

    try {
      const expense = await createExpenseRemote(payload);
      await this.invalidateCache();
      return expense;
    } catch (error: any) {
      if (!isNetworkError(error)) {
        throw error;
      }

      const pendingExpense: Expense = {
        id: `pending-${Date.now()}`,
        groupId,
        payerId,
        amount,
        description,
        split: splits,
        timestamp: new Date().toISOString(),
        isPending: true,
        category,
      };

      await addPendingExpenseToCache(groupId, pendingExpense);
      await syncService.enqueueExpense({
        ...payload,
        tempId: pendingExpense.id,
      });

      return pendingExpense;
    }
  },

  async getGroupExpenses(groupId: string): Promise<Expense[]> {
    const cacheKey = cacheKeyForGroup(groupId);
    const cached = await AsyncStorage.getItem(cacheKey);

    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .eq("group_id", groupId)
        .order("timestamp", { ascending: false });

      if (error) throw error;

      const mappedData = (data || []).map(mapExpenseFromDb);

      await AsyncStorage.setItem(
        cacheKey,
        JSON.stringify({
          data: mappedData,
          timestamp: Date.now(),
        })
      );

      return mappedData;
    } catch (error) {
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          return parsed?.data || [];
        } catch {
          return [];
        }
      }
      throw error;
    }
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

  async confirmPayment(
    expenseId: string,
    userId: string,
    paymentReference?: string
  ) {
    const payload: PendingPaymentPayload = {
      expenseId,
      userId,
      reference: paymentReference,
    };

    try {
      const result = await confirmPaymentRemote(payload);
      if (result === "fallback") {
        return this.markSplitAsPaid(expenseId, userId);
      }
      return this.markSplitAsPaid(expenseId, userId);
    } catch (error: any) {
      if (!isNetworkError(error)) {
        throw error;
      }
      await syncService.enqueuePayment(payload);
      let snapshot: Expense | null = null;
      try {
        snapshot = await this.getExpenseById(expenseId);
      } catch {
        snapshot = null;
      }
      if (snapshot) {
        return { ...snapshot, isPending: true };
      }
      return {
        id: expenseId,
        groupId: "",
        payerId: userId,
        amount: 0,
        description: "",
        split: [],
        timestamp: new Date().toISOString(),
        isPending: true,
      };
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
        if (split.isPaid) return;

        if (
          expense.payerId === currentUserId &&
          split.userId !== currentUserId
        ) {
          if (!balances[split.userId]) {
            balances[split.userId] = 0;
          }
          balances[split.userId] += split.owedAmount;
        } else if (
          expense.payerId !== currentUserId &&
          split.userId === currentUserId
        ) {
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

syncService.registerHandlers({
  async createExpense(payload) {
    const expense = await createExpenseRemote(payload);
    await removePendingExpenseFromCache(payload.groupId, payload.tempId);
    await expenseService.invalidateCache();
    return expense;
  },
  async confirmPayment(payload) {
    const result = await confirmPaymentRemote(payload);
    if (result === "fallback") {
      await expenseService.markSplitAsPaid(payload.expenseId, payload.userId);
    } else {
      await expenseService.markSplitAsPaid(payload.expenseId, payload.userId);
    }
  },
});
