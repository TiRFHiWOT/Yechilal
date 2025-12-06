import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  Modal,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { expenseService } from "../services/expense.service";
import { groupService } from "../services/group.service";
import { userService } from "../services/user.service";
import { authService } from "../services/auth.service";
import { Expense, Group, User, TelebirrPaymentStatus } from "../types";
import PaymentQRCode from "../components/PaymentQRCode";
import { telebirrService } from "../services/telebirr.service";
import {
  Menu,
  CheckCircle2,
  Calendar,
  TrendingUp,
  Clock,
  Users,
} from "lucide-react-native";

type SortOption = "recent" | "amount_desc" | "amount_asc";
type RouteParams = {
  groupId?: string;
};

export default function ActivityHistoryScreen() {
  const { t } = useTranslation();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const [groups, setGroups] = useState<Group[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [users, setUsers] = useState<Record<string, User>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("all");
  const [sortOption, setSortOption] = useState<SortOption>("recent");
  const [sortMenuVisible, setSortMenuVisible] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [qrVisible, setQrVisible] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
  const [paymentHelperText, setPaymentHelperText] = useState<string>();
  const [generatingPaymentFor, setGeneratingPaymentFor] = useState<
    string | null
  >(null);
  const [selectedPayment, setSelectedPayment] = useState<{
    expenseId: string;
    userId: string;
    amount: number;
    description: string;
    paymentLink?: string;
    reference?: string;
    expiresAt?: string;
    status?: TelebirrPaymentStatus;
    groupId: string;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  useEffect(() => {
    const params = (route.params as RouteParams) || {};
    if (params.groupId) {
      setSelectedGroupId(params.groupId);
    }
  }, [route.params]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const user = await authService.getCurrentUser();
      if (!user) return;
      setCurrentUserId(user.id);

      const userGroups = await groupService.getUserGroups();
      setGroups(userGroups);

      const expenseResults = await Promise.all(
        userGroups.map(async (group) => {
          const groupExpenses = await expenseService.getGroupExpenses(group.id);
          return { groupId: group.id, expenses: groupExpenses };
        })
      );

      const aggregated: Expense[] = [];
      expenseResults.forEach(({ expenses }) => {
        aggregated.push(...expenses);
      });
      setExpenses(aggregated);

      const userIds = new Set<string>();
      aggregated.forEach((expense) => {
        userIds.add(expense.payerId);
        expense.split.forEach((split) => userIds.add(split.userId));
      });

      const userResults = await Promise.all(
        Array.from(userIds).map((userId) =>
          userService.getUserById(userId).then((result) => ({
            userId,
            user: result,
          }))
        )
      );
      const userMap: Record<string, User> = {};
      userResults.forEach(({ userId, user }) => {
        if (user) {
          userMap[userId] = user;
        }
      });
      setUsers(userMap);

      if (
        selectedGroupId !== "all" &&
        !userGroups.find((group) => group.id === selectedGroupId)
      ) {
        setSelectedGroupId("all");
      }
    } catch (error) {
      console.error("Error loading expenses:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const groupLookup = useMemo(() => {
    const map: Record<string, Group> = {};
    groups.forEach((group) => {
      map[group.id] = group;
    });
    return map;
  }, [groups]);

  const filteredExpenses = useMemo(() => {
    if (selectedGroupId === "all") {
      return expenses;
    }
    return expenses.filter((expense) => expense.groupId === selectedGroupId);
  }, [expenses, selectedGroupId]);

  const sortedExpenses = useMemo(() => {
    const list = [...filteredExpenses];
    switch (sortOption) {
      case "amount_desc":
        return list.sort((a, b) => b.amount - a.amount);
      case "amount_asc":
        return list.sort((a, b) => a.amount - b.amount);
      case "recent":
      default:
        return list.sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
    }
  }, [filteredExpenses, sortOption]);

  const summary = useMemo(() => {
    const totalAmount = filteredExpenses.reduce(
      (sum, expense) => sum + expense.amount,
      0
    );
    const outstanding = filteredExpenses.reduce((sum, expense) => {
      const pending = expense.split
        .filter((split) => !split.isPaid)
        .reduce((acc, split) => acc + split.owedAmount, 0);
      return sum + pending;
    }, 0);

    return {
      totalAmount,
      outstanding,
      totalExpenses: filteredExpenses.length,
    };
  }, [filteredExpenses]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return t("justNow");
    if (diffMins < 60) return `${diffMins}${t("minutesAgo")}`;
    if (diffHours < 24) return `${diffHours}${t("hoursAgo")}`;
    if (diffDays < 7) return `${diffDays}${t("daysAgo")}`;
    return date.toLocaleDateString();
  };

  const handlePay = async (
    expense: Expense,
    userId: string,
    amount: number
  ) => {
    setPaymentHelperText(undefined);
    const key = `${expense.id}:${userId}`;
    setGeneratingPaymentFor(key);
    try {
      const intent = await telebirrService.createPaymentIntent({
        expenseId: expense.id,
        userId,
        amount,
        description: expense.description,
        groupId: expense.groupId,
      });

      setSelectedPayment({
        expenseId: expense.id,
        userId,
        amount,
        description: expense.description,
        paymentLink: intent.qrPayload,
        reference: intent.reference,
        expiresAt: intent.expiresAt,
        status: intent.status,
        groupId: expense.groupId,
      });
      setPaymentHelperText(intent.helperText);
      setQrVisible(true);
    } catch (error: any) {
      console.error("Failed to create Telebirr payment intent", error);
      setPaymentHelperText(error?.message || t("tryAgain"));
    } finally {
      setGeneratingPaymentFor(null);
    }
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

      const reference = selectedPayment.reference;

      if (reference) {
        const confirmation = await telebirrService.confirmPaymentIntent(
          reference
        );

        if (confirmation.status !== "confirmed") {
          setPaymentHelperText(
            confirmation.message || t("paymentNotConfirmed")
          );
          return;
        }
      }

      await expenseService.confirmPayment(
        selectedPayment.expenseId,
        selectedPayment.userId,
        reference
      );

      if (reference) {
        await telebirrService.markIntentAsSettled(reference);
      }

      setQrVisible(false);
      setSelectedPayment(null);
      setPaymentHelperText(undefined);

      await loadData();
    } catch (error: any) {
      const message = error?.message || t("paymentNotConfirmed");
      setPaymentHelperText(message);
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const renderExpenseItem = ({ item }: { item: Expense }) => {
    const groupName = groupLookup[item.groupId]?.name || t("unknownGroup");

    return (
      <View style={styles.expenseItem}>
        {item.isPending && (
          <View style={styles.pendingBadge}>
            <Text style={styles.pendingBadgeText}>{t("pendingSync")}</Text>
          </View>
        )}
        <View style={styles.expenseHeader}>
          <View style={styles.expenseTitleRow}>
            <View style={styles.groupChip}>
              <Users size={14} color="#4CAF50" />
              <Text style={styles.groupChipText}>{groupName}</Text>
            </View>
            <Text style={styles.expenseDescription} numberOfLines={2}>
              {item.description}
            </Text>
          </View>
          <Text style={styles.expenseAmount}>{item.amount.toFixed(2)} ETB</Text>
        </View>
        <Text style={styles.expenseDate}>{formatDate(item.timestamp)}</Text>
        <Text style={styles.paidBy}>
          {t("paidBy")}: {users[item.payerId]?.name || t("unknownGroup")}
        </Text>
        <View style={styles.splitContainer}>
          {item.split.map((split, index) => {
            const user = users[split.userId];
            const userName = user?.name || `${t("user")} ${index + 1}`;
            const isSettled = split.isPaid || split.userId === item.payerId;
            const statusLabel =
              split.userId === item.payerId
                ? t("payer")
                : split.isPaid
                ? t("paid")
                : t("owed");

            return (
              <View key={`${item.id}-${split.userId}`} style={styles.splitItem}>
                <View style={styles.splitInfo}>
                  <Text style={styles.splitUser}>{userName}</Text>
                  <Text
                    style={[
                      styles.splitAmount,
                      isSettled && styles.splitAmountPaid,
                    ]}
                  >
                    {split.owedAmount.toFixed(2)} ETB • {statusLabel}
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

          const key = `${item.id}:${currentUserSplit.userId}`;

          return (
            <View style={styles.cardFooter}>
              <TouchableOpacity
                style={styles.payButton}
                onPress={() =>
                  handlePay(
                    item,
                    currentUserSplit.userId,
                    currentUserSplit.owedAmount
                  )
                }
                disabled={generatingPaymentFor === key}
              >
                {generatingPaymentFor === key ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.payButtonText}>
                    {t("payYourShare", {
                      amount: currentUserSplit.owedAmount.toFixed(2),
                    })}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          );
        })()}
      </View>
    );
  };

  const renderStickyHeader = () => (
    <View style={styles.stickyHeaderContainer}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.headerTitle}>{t("expenseHistory")}</Text>
          <Text style={styles.headerSubtitle}>
            {t("expenseHistorySubtitle")}
          </Text>
        </View>
        {expenses.length > 0 && (
          <TouchableOpacity
            style={styles.sortButton}
            onPress={() => setSortMenuVisible(true)}
          >
            <Menu size={22} color="#4CAF50" />
          </TouchableOpacity>
        )}
      </View>

      {groups.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.groupChips}
        >
          <TouchableOpacity
            style={[
              styles.groupChipFilter,
              selectedGroupId === "all" && styles.groupChipFilterActive,
            ]}
            onPress={() => setSelectedGroupId("all")}
          >
            <Text
              style={[
                styles.groupChipFilterText,
                selectedGroupId === "all" && styles.groupChipFilterTextActive,
              ]}
            >
              {t("allGroups")}
            </Text>
          </TouchableOpacity>
          {groups.map((group) => (
            <TouchableOpacity
              key={group.id}
              style={[
                styles.groupChipFilter,
                selectedGroupId === group.id && styles.groupChipFilterActive,
              ]}
              onPress={() => setSelectedGroupId(group.id)}
            >
              <Text
                style={[
                  styles.groupChipFilterText,
                  selectedGroupId === group.id &&
                    styles.groupChipFilterTextActive,
                ]}
              >
                {group.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );

  const renderSummaryCard = () => (
    <View style={styles.summaryCard}>
      <View style={styles.summaryStats}>
        <View style={styles.summaryStatItem}>
          <View style={[styles.summaryIcon, { backgroundColor: "#E8F5E9" }]}>
            <TrendingUp size={18} color="#4CAF50" />
          </View>
          <View>
            <Text style={styles.summaryLabel}>{t("totalSpent")}</Text>
            <Text style={styles.summaryValue}>
              {summary.totalAmount.toFixed(2)} ETB
            </Text>
          </View>
        </View>
        <View style={styles.summaryStatItem}>
          <View style={[styles.summaryIcon, { backgroundColor: "#E3F2FD" }]}>
            <Calendar size={18} color="#1E88E5" />
          </View>
          <View>
            <Text style={styles.summaryLabel}>{t("totalEntries")}</Text>
            <Text style={styles.summaryValue}>{summary.totalExpenses}</Text>
          </View>
        </View>
        <View style={styles.summaryStatItem}>
          <View style={[styles.summaryIcon, { backgroundColor: "#FFEBEE" }]}>
            <CheckCircle2 size={18} color="#C62828" />
          </View>
          <View>
            <Text style={styles.summaryLabel}>{t("outstandingAmount")}</Text>
            <Text style={styles.summaryValue}>
              {summary.outstanding.toFixed(2)} ETB
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderHeader = () => (
    <View style={styles.headerWithSummary}>{renderSummaryCard()}</View>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Clock size={64} color="#ccc" />
      <Text style={styles.emptyText}>
        {selectedGroupId === "all" ? t("noExpenses") : t("noExpensesForGroup")}
      </Text>
      <Text style={styles.emptySubtext}>{t("noExpensesDescription")}</Text>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  // Calculate approximate sticky header height
  const stickyHeaderHeight = groups.length > 0 ? 140 : 90;

  return (
    <SafeAreaView style={styles.container}>
      <View
        style={[
          styles.stickyHeaderWrapper,
          { paddingTop: Math.max(insets.top, 12) + 16 },
        ]}
      >
        {renderStickyHeader()}
      </View>
      <FlatList
        data={sortedExpenses}
        renderItem={renderExpenseItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: stickyHeaderHeight + 16 },
        ]}
        contentInsetAdjustmentBehavior="automatic"
      />

      {selectedPayment && (
        <PaymentQRCode
          visible={qrVisible}
          onClose={handleQRClose}
          amount={selectedPayment.amount}
          description={selectedPayment.description}
          paymentLink={selectedPayment.paymentLink}
          reference={selectedPayment.reference}
          expiresAt={selectedPayment.expiresAt}
          status={selectedPayment.status}
          onConfirmPayment={handleConfirmPayment}
          isConfirming={isConfirmingPayment}
          helperText={paymentHelperText}
        />
      )}

      <Modal
        visible={sortMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSortMenuVisible(false)}
        statusBarTranslucent
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSortMenuVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.sortMenu}
          >
            <Text style={styles.sortMenuTitle}>{t("sortBy")}</Text>
            <TouchableOpacity
              style={styles.sortOption}
              onPress={() => {
                setSortOption("recent");
                setSortMenuVisible(false);
              }}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === "recent" && styles.sortOptionTextActive,
                ]}
              >
                {t("sortRecent")}
              </Text>
              {sortOption === "recent" && (
                <CheckCircle2 size={18} color="#4CAF50" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.sortOption}
              onPress={() => {
                setSortOption("amount_desc");
                setSortMenuVisible(false);
              }}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === "amount_desc" && styles.sortOptionTextActive,
                ]}
              >
                {t("sortAmountHigh")}
              </Text>
              {sortOption === "amount_desc" && (
                <CheckCircle2 size={18} color="#4CAF50" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sortOption, { borderBottomWidth: 0 }]}
              onPress={() => {
                setSortOption("amount_asc");
                setSortMenuVisible(false);
              }}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === "amount_asc" && styles.sortOptionTextActive,
                ]}
              >
                {t("sortAmountLow")}
              </Text>
              {sortOption === "amount_asc" && (
                <CheckCircle2 size={18} color="#4CAF50" />
              )}
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 16,
  },
  stickyHeaderWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    paddingBottom: 12,
    paddingHorizontal: 16,
  },
  stickyHeaderContainer: {
    gap: 12,
  },
  headerContainer: {
    backgroundColor: "#fff",
    paddingTop: 16,
    paddingBottom: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  headerContent: {
    gap: 12,
  },
  headerWithSummary: {
    marginTop: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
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
  sortButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E8F5E9",
    alignItems: "center",
    justifyContent: "center",
  },
  groupChips: {
    gap: 10,
  },
  groupChipFilter: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  groupChipFilterActive: {
    backgroundColor: "#E8F5E9",
    borderColor: "#4CAF50",
  },
  groupChipFilterText: {
    fontSize: 13,
    color: "#666",
    fontWeight: "600",
  },
  groupChipFilterTextActive: {
    color: "#2e7d32",
  },
  summaryCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    padding: 16,
  },
  summaryStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
    gap: 12,
    flexWrap: "wrap",
  },
  summaryStatItem: {
    flexGrow: 1,
    minWidth: 160,
    backgroundColor: "#f9f9f9",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  summaryIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryLabel: {
    fontSize: 12,
    color: "#666",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  expenseItem: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  pendingBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#FFF3E0",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#FFB74D",
  },
  pendingBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#EF6C00",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  expenseHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 8,
  },
  expenseTitleRow: {
    flex: 1,
    gap: 8,
  },
  groupChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#E8F5E9",
  },
  groupChipText: {
    fontSize: 12,
    color: "#2e7d32",
    fontWeight: "600",
  },
  expenseDescription: {
    fontSize: 17,
    fontWeight: "600",
    color: "#333",
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4CAF50",
  },
  expenseDate: {
    fontSize: 12,
    color: "#666",
    marginBottom: 6,
  },
  paidBy: {
    fontSize: 12,
    color: "#999",
    marginBottom: 10,
    fontStyle: "italic",
  },
  splitContainer: {
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    paddingTop: 10,
    gap: 10,
  },
  splitItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    paddingBottom: 10,
  },
  splitInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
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
    paddingVertical: 80,
    gap: 12,
  },
  emptyText: {
    fontSize: 20,
    color: "#333",
    fontWeight: "700",
  },
  emptySubtext: {
    fontSize: 15,
    color: "#666",
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  sortMenu: {
    backgroundColor: "#fff",
    borderRadius: 16,
    width: "100%",
    maxWidth: 360,
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  sortMenuTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 12,
  },
  sortOption: {
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  sortOptionText: {
    fontSize: 15,
    color: "#444",
  },
  sortOptionTextActive: {
    color: "#4CAF50",
    fontWeight: "600",
  },
});
