import AsyncStorage from "@react-native-async-storage/async-storage";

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

const INTENTS_KEY = "@yechilal_telebirr_intents";
const DEFAULT_EXPIRY_MINUTES = 10;
const API_BASE_URL = process.env.EXPO_PUBLIC_TELEBIRR_API_URL;

interface StoredIntents {
  [reference: string]: TelebirrPaymentIntent;
}

const loadStoredIntents = async (): Promise<StoredIntents> => {
  try {
    const raw = await AsyncStorage.getItem(INTENTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return parsed as StoredIntents;
    }
    return {};
  } catch (error) {
    console.warn("Failed to load Telebirr payment intents", error);
    return {};
  }
};

const persistIntents = async (intents: StoredIntents) => {
  try {
    await AsyncStorage.setItem(INTENTS_KEY, JSON.stringify(intents));
  } catch (error) {
    console.warn("Failed to persist Telebirr payment intents", error);
  }
};

const generateReference = (expenseId: string) => {
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `YCH-${expenseId.substring(0, 6).toUpperCase()}-${randomPart}`;
};

const buildFallbackPayload = (
  reference: string,
  amount: number,
  description: string
) => {
  return JSON.stringify({
    provider: "telebirr",
    reference,
    amount,
    description,
    createdAt: new Date().toISOString(),
  });
};

export const telebirrService = {
  async createPaymentIntent(params: {
    expenseId: string;
    userId: string;
    amount: number;
    description: string;
    payerName?: string;
    groupId?: string;
  }): Promise<TelebirrPaymentIntent> {
    const reference = generateReference(params.expenseId);
    const createdAt = new Date();
    const expiresAt = new Date(
      createdAt.getTime() + DEFAULT_EXPIRY_MINUTES * 60000
    ).toISOString();

    let qrPayload = buildFallbackPayload(
      reference,
      params.amount,
      params.description
    );
    let helperText: string | undefined;

    if (API_BASE_URL) {
      try {
        const response = await fetch(`${API_BASE_URL}/payments`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reference,
            amount: params.amount,
            description: params.description,
            expenseId: params.expenseId,
            userId: params.userId,
            groupId: params.groupId,
            payerName: params.payerName,
          }),
        });

        if (!response.ok) {
          const text = await response.text();
          throw new Error(text || "Failed to create Telebirr payment");
        }

        const data = await response.json();
        qrPayload = data?.qrPayload || data?.paymentLink || qrPayload;
        helperText = data?.message || helperText;
      } catch (error: any) {
        console.warn(
          "Telebirr API create payment failed, using fallback",
          error
        );
        helperText =
          error?.message ||
          "Telebirr API unavailable. Using fallback QR payload.";
      }
    }

    const intent: TelebirrPaymentIntent = {
      reference,
      expenseId: params.expenseId,
      userId: params.userId,
      amount: params.amount,
      description: params.description,
      qrPayload,
      status: "pending",
      createdAt: createdAt.toISOString(),
      expiresAt,
      helperText,
    };

    const intents = await loadStoredIntents();
    intents[reference] = intent;
    await persistIntents(intents);

    return intent;
  },

  async confirmPaymentIntent(reference: string): Promise<{
    status: TelebirrPaymentStatus;
    message?: string;
  }> {
    const intents = await loadStoredIntents();
    const intent = intents[reference];
    if (!intent) {
      throw new Error("Payment intent not found");
    }

    let status: TelebirrPaymentStatus = "confirmed";
    let message: string | undefined;

    if (API_BASE_URL) {
      try {
        const response = await fetch(
          `${API_BASE_URL}/payments/${encodeURIComponent(reference)}/confirm`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              reference,
              expenseId: intent.expenseId,
              userId: intent.userId,
            }),
          }
        );

        if (!response.ok) {
          const text = await response.text();
          throw new Error(text || "Failed to confirm payment");
        }

        const data = await response.json();
        status = data?.status || status;
        message = data?.message;
      } catch (error: any) {
        console.warn("Telebirr API confirm failed", error);
        status = "pending";
        message = error?.message || "Unable to reach Telebirr confirmation.";
      }
    } else {
      message = "Demo confirmation completed.";
    }

    intent.status = status;
    intent.lastCheckedAt = new Date().toISOString();

    if (status === "confirmed") {
      delete intents[reference];
    } else {
      intents[reference] = intent;
    }

    await persistIntents(intents);

    return { status, message };
  },

  async markIntentAsSettled(reference: string) {
    const intents = await loadStoredIntents();
    if (intents[reference]) {
      delete intents[reference];
      await persistIntents(intents);
    }
  },

  async getPendingIntents(): Promise<TelebirrPaymentIntent[]> {
    const intents = await loadStoredIntents();
    return Object.values(intents).filter(
      (intent) => intent.status === "pending"
    );
  },

  async getIntent(reference: string): Promise<TelebirrPaymentIntent | null> {
    const intents = await loadStoredIntents();
    return intents[reference] || null;
  },

  async cleanupExpiredIntents() {
    const intents = await loadStoredIntents();
    const now = Date.now();
    let dirty = false;

    Object.values(intents).forEach((intent) => {
      if (intent.expiresAt) {
        const expiresAt = new Date(intent.expiresAt).getTime();
        if (expiresAt < now && intent.status === "pending") {
          intent.status = "failed";
          dirty = true;
        }
      }
    });

    if (dirty) {
      await persistIntents(intents);
    }
  },
};
