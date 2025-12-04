import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { ExpenseSplit } from "../types";

type QueueItemType = "create-expense" | "confirm-payment";

interface BaseQueueItem<T extends QueueItemType, P> {
  id: string;
  type: T;
  payload: P;
  attempts: number;
  createdAt: string;
}

export interface PendingExpensePayload {
  groupId: string;
  payerId: string;
  amount: number;
  description: string;
  splits: ExpenseSplit[];
  tempId: string;
  category?: string;
}

export interface PendingPaymentPayload {
  expenseId: string;
  userId: string;
  reference?: string;
}

type CreateExpenseItem = BaseQueueItem<"create-expense", PendingExpensePayload>;
type ConfirmPaymentItem = BaseQueueItem<
  "confirm-payment",
  PendingPaymentPayload
>;

type QueueItem = CreateExpenseItem | ConfirmPaymentItem;

const QUEUE_KEY = "@yechilal_sync_queue_v1";

type ExpenseHandler = (payload: PendingExpensePayload) => Promise<void>;

type PaymentHandler = (payload: PendingPaymentPayload) => Promise<void>;

let expenseHandler: ExpenseHandler | null = null;
let paymentHandler: PaymentHandler | null = null;
let isProcessing = false;
let initialized = false;

const loadQueue = async (): Promise<QueueItem[]> => {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as QueueItem[];
    }
    return [];
  } catch (error) {
    console.warn("Failed to load sync queue", error);
    return [];
  }
};

const persistQueue = async (queue: QueueItem[]) => {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch (error) {
    console.warn("Failed to persist sync queue", error);
  }
};

const generateId = () =>
  `sync-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const isNetworkAvailable = async () => {
  const state = await NetInfo.fetch();
  return !!state.isConnected && !!state.isInternetReachable;
};

const processQueueInternal = async () => {
  if (isProcessing) return;
  isProcessing = true;

  try {
    const online = await isNetworkAvailable();
    if (!online) {
      return;
    }

    const queue = await loadQueue();
    if (!queue.length) {
      return;
    }

    const remaining: QueueItem[] = [];

    for (let index = 0; index < queue.length; index++) {
      const item = queue[index];
      try {
        if (item.type === "create-expense") {
          if (!expenseHandler) {
            throw new Error("Expense handler not registered");
          }
          await expenseHandler(item.payload);
        } else if (item.type === "confirm-payment") {
          if (!paymentHandler) {
            throw new Error("Payment handler not registered");
          }
          await paymentHandler(item.payload);
        }
        // success, skip adding back to remaining
      } catch (error) {
        console.warn("Failed to process sync item", item.type, error);
        if ((item.attempts || 0) >= 4) {
          console.warn("Dropping queue item after repeated failures", item.id);
        } else {
          remaining.push({
            ...item,
            attempts: item.attempts + 1,
          });
        }
        if (index + 1 < queue.length) {
          const rest = queue.slice(index + 1);
          remaining.push(...rest);
        }
        break; // pause processing until next cycle
      }
    }

    await persistQueue(remaining);
  } finally {
    isProcessing = false;
  }
};

const scheduleProcess = () => {
  setTimeout(() => {
    processQueueInternal();
  }, 500);
};

export const syncService = {
  initialize() {
    if (initialized) return;
    initialized = true;

    NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable) {
        scheduleProcess();
      }
    });

    scheduleProcess();
  },

  registerHandlers(handlers: {
    createExpense: ExpenseHandler;
    confirmPayment: PaymentHandler;
  }) {
    expenseHandler = handlers.createExpense;
    paymentHandler = handlers.confirmPayment;
    scheduleProcess();
  },

  async enqueueExpense(payload: PendingExpensePayload) {
    const queue = await loadQueue();
    queue.push({
      id: generateId(),
      type: "create-expense",
      payload,
      attempts: 0,
      createdAt: new Date().toISOString(),
    });
    await persistQueue(queue);
    scheduleProcess();
  },

  async enqueuePayment(payload: PendingPaymentPayload) {
    const queue = await loadQueue();
    queue.push({
      id: generateId(),
      type: "confirm-payment",
      payload,
      attempts: 0,
      createdAt: new Date().toISOString(),
    });
    await persistQueue(queue);
    scheduleProcess();
  },

  async processQueue() {
    await processQueueInternal();
  },

  async getPendingCount() {
    const queue = await loadQueue();
    return queue.length;
  },
};
