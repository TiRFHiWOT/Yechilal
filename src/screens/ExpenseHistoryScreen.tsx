import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Alert,
  SafeAreaView,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useRoute } from "@react-navigation/native";
import { expenseService } from "../services/expense.service";
import { userService } from "../services/user.service";
import { authService } from "../services/auth.service";
import { Expense, User } from "../types";
import PaymentQRCode from "../components/PaymentQRCode";

export default function ExpenseHistoryScreen() {
  const { t } = useTranslation();
  const route = useRoute();
  const groupId = (route.params as any)?.groupId || "";

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState<{ [userId: string]: User }>({});
  const [qrVisible, setQrVisible] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
  const [paymentHelperText, setPaymentHelperText] = useState<string>();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<{
    expenseId: string;
    userId: string;
    amount: number;
    description: string;
  } | null>(null);

  const loadExpenses = async () => {
    try {
      const user = await authService.getCurrentUser();
      setCurrentUserId(user?.id ?? null);

      const groupExpenses = await expenseService.getGroupExpenses(groupId);
      setExpenses(groupExpenses);

      // Load user details for all expense participants
      const userIds = new Set<string>();
      groupExpenses.forEach((expense) => {
        userIds.add(expense.payerId);
        expense.split.forEach((split) => userIds.add(split.userId));
      });

      const userPromises = Array.from(userIds).map((userId) =>
        userService.getUserById(userId).then((user) => ({ userId, user }))
      );
      const userResults = await Promise.all(userPromises);
      const usersMap: { [userId: string]: User } = {};
      userResults.forEach(({ userId, user }) => {
        if (user) usersMap[userId] = user;
      });
      setUsers(usersMap);
    } catch (error) {
      console.error("Error loading expenses:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [groupId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadExpenses();
    setRefreshing(false);
  };

  const handlePay = (
    expenseId: string,
    userId: string,
    amount: number,
    description: string
  ) => {
    setSelectedPayment({ expenseId, userId, amount, description });
    setPaymentHelperText(undefined);
    setQrVisible(true);
  };

  const handleQRClose = () => {
    setQrVisible(false);
    setSelectedPayment(null);
    setPaymentHelperText(undefined);
  };

  const handleConfirmPayment = async () => {
    if (!selectedPayment) return;
    try {
      setIsConfirmingPayment(true);
      setPaymentHelperText(t("waitingForPaymentConfirmation"));

      await expenseService.confirmPayment(
        selectedPayment.expenseId,
        selectedPayment.userId
      );

      setQrVisible(false);
      setSelectedPayment(null);
      setPaymentHelperText(undefined);

      Alert.alert(t("success"), t("paymentSettled"));
      await loadExpenses();
    } catch (error: any) {
      const message = error?.message || t("paymentNotConfirmed");
      Alert.alert(t("error"), message);
      setPaymentHelperText(message);
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const renderExpenseItem = ({ item }: { item: Expense }) => {
    return (
      <View style={styles.expenseItem}>
        <View style={styles.expenseHeader}>
          <Text style={styles.expenseDescription}>{item.description}</Text>
          <Text style={styles.expenseAmount}>{item.amount.toFixed(2)} ETB</Text>
        </View>
        <Text style={styles.expenseDate}>
          {new Date(item.timestamp).toLocaleDateString()}
        </Text>
        <Text style={styles.paidBy}>
          {t("paidBy")}: {users[item.payerId]?.name || "Unknown"}
        </Text>
        <View style={styles.splitContainer}>
          {item.split.map((split, index) => {
            const user = users[split.userId];
            const userName = user?.name || `User ${split.userId.slice(0, 8)}`;
            const isPayer = split.userId === item.payerId;
            const isSettled = split.isPaid || isPayer;
            const statusLabel = isPayer
              ? t("payer")
              : split.isPaid
              ? t("paid")
              : t("owed");

            return (
              <View key={index} style={styles.splitItem}>
                <View style={styles.splitInfo}>
                  <Text style={styles.splitUser}>{userName}</Text>
                  <Text
                    style={[
                      styles.splitAmount,
                      isSettled && styles.splitAmountPaid,
                    ]}
                  >
                    {split.owedAmount.toFixed(2)} ETB - {statusLabel}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {(() => {
          if (!currentUserId) return null;
          const currentUserSplit = item.split.find(
            (split) => split.userId === currentUserId
          );
          if (!currentUserSplit) return null;
          const isPayer = currentUserSplit.userId === item.payerId;
          const showPayButton = !currentUserSplit.isPaid && !isPayer;

          if (!showPayButton) return null;

          return (
            <View style={styles.cardFooter}>
              <TouchableOpacity
                style={styles.payButton}
                onPress={() =>
                  handlePay(
                    item.id,
                    currentUserSplit.userId,
                    currentUserSplit.owedAmount,
                    item.description
                  )
                }
              >
                <Text style={styles.payButtonText}>
                  {t("payYourShare", {
                    amount: currentUserSplit.owedAmount.toFixed(2),
                  })}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })()}
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <Text style={styles.headerTitle}>{t("expenseHistory")}</Text>
      <Text style={styles.headerSubtitle}>{t("expenseHistorySubtitle")}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {expenses.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>{t("noExpenses")}</Text>
          <Text style={styles.emptySubtext}>{t("noExpensesDescription")}</Text>
        </View>
      ) : (
        <FlatList
          data={expenses}
          renderItem={renderExpenseItem}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
        />
      )}
      {selectedPayment && (
        <PaymentQRCode
          visible={qrVisible}
          onClose={handleQRClose}
          amount={selectedPayment.amount}
          description={selectedPayment.description}
          onConfirmPayment={handleConfirmPayment}
          isConfirming={isConfirmingPayment}
          helperText={paymentHelperText}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  headerContainer: {
    marginTop: 16,
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 6,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#666",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  expenseItem: {
    backgroundColor: "#fff",
    padding: 16,
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  expenseHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  expenseDescription: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    flex: 1,
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4CAF50",
  },
  expenseDate: {
    fontSize: 14,
    color: "#666",
    marginBottom: 10,
  },
  splitContainer: {
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    paddingTop: 10,
  },
  paidBy: {
    fontSize: 12,
    color: "#999",
    marginBottom: 10,
    fontStyle: "italic",
  },
  splitItem: {
    marginBottom: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  splitInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  splitUser: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  splitAmount: {
    fontSize: 14,
    color: "#f44336",
    fontWeight: "bold",
  },
  splitAmountPaid: {
    color: "#4CAF50",
  },
  cardFooter: {
    marginTop: 12,
  },
  payButton: {
    backgroundColor: "#4CAF50",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    width: "100%",
  },
  payButtonText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "bold",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  emptyText: {
    fontSize: 20,
    color: "#333",
    fontWeight: "bold",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 15,
    color: "#666",
    textAlign: "center",
  },
});
