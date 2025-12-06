import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { Settings, TrendingUp } from "lucide-react-native";
import { authService } from "../services/auth.service";
import { budgetService } from "../services/budget.service";
import { expenseTrackingService } from "../services/expense-tracking.service";
import { borrowingService } from "../services/borrowing.service";
import {
  SpendingPeriod,
  BudgetStatus,
  ExpectedCategorySpending,
} from "../types";
import SpendingLimitCard from "../components/SpendingLimitCard";

export default function SpendingDashboardScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [periodStats, setPeriodStats] = useState<BudgetStatus[]>([]);
  const [categoryBudgets, setCategoryBudgets] = useState<
    ExpectedCategorySpending[]
  >([]);
  const [categorySpending, setCategorySpending] = useState<{
    [key: string]: number;
  }>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [borrowingPeriod, setBorrowingPeriod] = useState<SpendingPeriod | null>(
    null
  );
  const [borrowAmount, setBorrowAmount] = useState("");
  const [borrowingInfo, setBorrowingInfo] = useState<{
    canBorrow: boolean;
    remainingBorrows?: number;
    reason?: string;
    nextPeriodRemaining?: number;
    nextPeriodLimit?: number;
    alreadyBorrowed?: number;
    expectedSpending?: number;
  } | null>(null);
  const [isBorrowing, setIsBorrowing] = useState(false);
  const [checkingBorrowAvailability, setCheckingBorrowAvailability] =
    useState<SpendingPeriod | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [])
  );

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      const user = await authService.getCurrentUser();
      if (!user) {
        setIsLoading(false);
        return;
      }

      setCurrentUserId(user.id);

      // Load period budgets and stats
      const budget = await budgetService.getUserBudget(user.id);
      const periods: SpendingPeriod[] = [
        "daily",
        "weekly",
        "monthly",
        "annual",
      ];

      const stats = await Promise.all(
        periods.map(async (period) => {
          const spent = await expenseTrackingService.calculateSpending(
            user.id,
            period
          );
          const limit =
            period === "daily"
              ? budget?.dailyLimit
              : period === "weekly"
              ? budget?.weeklyLimit
              : period === "monthly"
              ? budget?.monthlyLimit
              : budget?.annualLimit;

          return {
            period,
            spent,
            limit,
            percentage: limit ? (spent / limit) * 100 : 0,
            isExceeded: limit ? spent > limit : false,
            isWarning: limit ? (spent / limit) * 100 >= 80 : false,
          };
        })
      );

      setPeriodStats(stats);

      // Load expected category spending
      const userExpectedSpending =
        await budgetService.getUserExpectedCategorySpending(user.id);
      setCategoryBudgets(userExpectedSpending);

      // Load category spending
      const categorySpendingMap: { [key: string]: number } = {};
      for (const expected of userExpectedSpending) {
        const spent = await expenseTrackingService.getCategorySpending(
          user.id,
          expected.category,
          expected.period
        );
        categorySpendingMap[`${expected.category}-${expected.period}`] = spent;
      }
      setCategorySpending(categorySpendingMap);
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const navigateToSettings = () => {
    (navigation as any).navigate("BudgetSettings");
  };

  const getPeriodLabel = (period: SpendingPeriod): string => {
    switch (period) {
      case "daily":
        return t("daily");
      case "weekly":
        return t("weekly");
      case "monthly":
        return t("monthly");
      case "annual":
        return t("annual");
      default:
        return period;
    }
  };

  const checkBorrowingAvailability = async (period: SpendingPeriod) => {
    if (!currentUserId) return;

    setCheckingBorrowAvailability(period);
    try {
      // Get remaining budget info
      const remainingInfo = await borrowingService.getNextPeriodRemainingBudget(
        currentUserId,
        period
      );

      // Check if can borrow
      const result = await borrowingService.canBorrow(
        currentUserId,
        parseFloat(borrowAmount) || 0,
        period
      );

      setBorrowingInfo({
        canBorrow: result.canBorrow || false,
        remainingBorrows: result.remainingBorrows,
        reason: result.reason,
        nextPeriodRemaining: remainingInfo.remaining,
        nextPeriodLimit: remainingInfo.nextPeriodLimit,
        alreadyBorrowed: remainingInfo.alreadyBorrowed,
        expectedSpending: remainingInfo.expectedSpending,
      });
    } catch (error) {
      console.error("Error checking borrowing availability:", error);
      setBorrowingInfo({
        canBorrow: false,
        reason: "Error checking borrowing availability",
      });
    } finally {
      setCheckingBorrowAvailability(null);
    }
  };

  const handleBorrow = async () => {
    if (!currentUserId || !borrowingPeriod || !borrowAmount) {
      Alert.alert(t("error"), "Please enter an amount");
      return;
    }

    const amount = parseFloat(borrowAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert(t("error"), "Please enter a valid amount");
      return;
    }

    setIsBorrowing(true);

    try {
      // Re-check availability before borrowing
      const checkResult = await borrowingService.canBorrow(
        currentUserId,
        amount,
        borrowingPeriod
      );
      if (!checkResult.allowed || !checkResult.canBorrow) {
        Alert.alert(t("error"), checkResult.reason || t("borrowingFailed"));
        setIsBorrowing(false);
        return;
      }

      await borrowingService.borrowFromNextPeriod(
        currentUserId,
        amount,
        borrowingPeriod
      );
      Alert.alert(t("success"), t("borrowingSuccessful"));
      setShowBorrowModal(false);
      setBorrowAmount("");
      setBorrowingInfo(null);
      await loadDashboardData();
    } catch (error: any) {
      Alert.alert(t("error"), error.message || t("borrowingFailed"));
    } finally {
      setIsBorrowing(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header - Sticky */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{t("spendingDashboard")}</Text>
          <Text style={styles.subtitle}>{t("trackYourSpending")}</Text>
        </View>
        <TouchableOpacity
          style={styles.settingsButton}
          onPress={navigateToSettings}
        >
          <Settings size={24} color="#4CAF50" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <TrendingUp size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>{t("spendingOverview")}</Text>
          </View>

          {periodStats.map((stat) => (
            <SpendingLimitCard
              key={stat.period}
              period={stat.period}
              spent={stat.spent}
              limit={stat.limit}
              currency="ETB"
              onBorrowPress={
                stat.isExceeded && stat.limit
                  ? async () => {
                      setBorrowingPeriod(stat.period);
                      setBorrowAmount("");
                      await checkBorrowingAvailability(stat.period);
                      setShowBorrowModal(true);
                    }
                  : undefined
              }
              canBorrow={borrowingInfo?.canBorrow !== false}
              isLoading={checkingBorrowAvailability === stat.period}
            />
          ))}
        </View>

        {categoryBudgets.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("expectedVsActual")}</Text>
            {categoryBudgets.map((expected) => {
              const key = `${expected.category}-${expected.period}`;
              const spent = categorySpending[key] || 0;
              const expectedAmount = expected.expectedAmount;
              const percentage =
                expectedAmount > 0 ? (spent / expectedAmount) * 100 : 0;
              const status =
                percentage > 100
                  ? t("overspent")
                  : percentage >= 80
                  ? t("onTrack")
                  : t("underBudget");

              return (
                <View key={key} style={styles.categoryCard}>
                  <View style={styles.categoryCardHeader}>
                    <Text style={styles.categoryCardTitle}>
                      {expected.category.charAt(0).toUpperCase() +
                        expected.category.slice(1).replace(/_/g, " ")}
                    </Text>
                    <Text style={styles.categoryCardPeriod}>
                      {getPeriodLabel(expected.period)}
                    </Text>
                  </View>
                  <SpendingLimitCard
                    period={expected.period}
                    spent={spent}
                    limit={expectedAmount}
                    currency="ETB"
                    category={expected.category}
                    isExpected={true}
                  />
                  <View style={styles.statusRow}>
                    <Text style={styles.statusLabel}>{t("status")}:</Text>
                    <Text
                      style={[
                        styles.statusValue,
                        percentage > 100 && styles.statusValueOverspent,
                        percentage >= 80 &&
                          percentage <= 100 &&
                          styles.statusValueOnTrack,
                        percentage < 80 && styles.statusValueUnder,
                      ]}
                    >
                      {status}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {periodStats.length === 0 && categoryBudgets.length === 0 && (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>{t("noBudgetsSet")}</Text>
            <Text style={styles.emptySubtext}>{t("setBudgetToTrack")}</Text>
            <TouchableOpacity
              style={styles.setBudgetButton}
              onPress={navigateToSettings}
            >
              <Text style={styles.setBudgetButtonText}>{t("setBudget")}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Borrow Modal */}
      <Modal
        visible={showBorrowModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBorrowModal(false)}
        statusBarTranslucent
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowBorrowModal(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.modalContent}
          >
            <Text style={styles.modalTitle}>{t("borrowFromNextPeriod")}</Text>
            <Text style={styles.modalSubtitle}>
              {borrowingPeriod &&
                `${t("borrowFromNextPeriodDesc").replace(
                  "{{period}}",
                  getPeriodLabel(borrowingPeriod)
                )}`}
            </Text>

            {borrowingInfo && (
              <View style={styles.borrowingInfo}>
                <Text style={styles.borrowingRulesTitle}>
                  {t("borrowingRules")}
                </Text>
                <Text style={styles.borrowingInfoText}>
                  {t("maxBorrowsPerWeek")}
                </Text>
                <Text style={styles.borrowingInfoText}>
                  {t("remainingBorrows")}: {borrowingInfo.remainingBorrows || 0}
                  / 3
                </Text>

                {borrowingInfo.nextPeriodLimit !== undefined && (
                  <>
                    <View style={styles.borrowingDetailRow}>
                      <Text style={styles.borrowingDetailLabel}>
                        {t("nextPeriodRemaining")}:
                      </Text>
                      <Text style={styles.borrowingDetailValue}>
                        {borrowingInfo.nextPeriodRemaining?.toFixed(2) ||
                          "0.00"}{" "}
                        ETB
                      </Text>
                    </View>
                    <View style={styles.borrowingDetailRow}>
                      <Text style={styles.borrowingDetailLabel}>
                        {t("availableToBorrow")}:
                      </Text>
                      <Text
                        style={[
                          styles.borrowingDetailValue,
                          (borrowingInfo.nextPeriodRemaining || 0) <= 0 &&
                            styles.borrowingDetailValueError,
                        ]}
                      >
                        {borrowingInfo.nextPeriodRemaining?.toFixed(2) ||
                          "0.00"}{" "}
                        ETB
                      </Text>
                    </View>
                  </>
                )}

                {!borrowingInfo.canBorrow && borrowingInfo.reason && (
                  <Text style={styles.borrowingErrorText}>
                    {borrowingInfo.reason}
                  </Text>
                )}

                {(borrowingInfo.nextPeriodRemaining || 0) <= 0 && (
                  <Text style={styles.borrowingErrorText}>
                    {t("noFundsAvailable")}
                  </Text>
                )}
              </View>
            )}

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalLabel}>{t("amount")}</Text>
              <TextInput
                style={styles.modalInput}
                value={borrowAmount}
                onChangeText={async (text) => {
                  setBorrowAmount(text);
                  // Re-check availability when amount changes (only if not already checking)
                  if (borrowingPeriod && !checkingBorrowAvailability) {
                    await checkBorrowingAvailability(borrowingPeriod);
                  }
                }}
                placeholder="0.00"
                keyboardType="decimal-pad"
              />
              {borrowingInfo?.nextPeriodRemaining !== undefined && (
                <Text style={styles.modalHint}>
                  Max: {borrowingInfo.nextPeriodRemaining.toFixed(2)} ETB
                </Text>
              )}
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowBorrowModal(false);
                  setBorrowAmount("");
                }}
              >
                <Text style={styles.modalCancelButtonText}>{t("cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalConfirmButton,
                  (!borrowingInfo?.canBorrow || !borrowAmount || isBorrowing) &&
                    styles.modalConfirmButtonDisabled,
                ]}
                onPress={handleBorrow}
                disabled={
                  !borrowingInfo?.canBorrow ||
                  !borrowAmount ||
                  (borrowingInfo?.nextPeriodRemaining || 0) <= 0 ||
                  isBorrowing
                }
              >
                {isBorrowing ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalConfirmButtonText}>
                    {t("borrow")}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  scrollContent: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingTop: 60,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
  },
  subtitle: {
    fontSize: 14,
    color: "#666",
    marginTop: 4,
  },
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#f0fdf4",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  section: {
    padding: 20,
    marginTop: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    marginTop: 60,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtext: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 24,
  },
  setBudgetButton: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 25,
  },
  setBudgetButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    width: "85%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 16,
  },
  borrowingInfo: {
    backgroundColor: "#f0fdf4",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  borrowingRulesTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  borrowingInfoText: {
    fontSize: 14,
    color: "#333",
    marginBottom: 4,
  },
  borrowingDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  borrowingDetailLabel: {
    fontSize: 14,
    color: "#666",
  },
  borrowingDetailValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4CAF50",
  },
  borrowingDetailValueError: {
    color: "#f44336",
  },
  borrowingErrorText: {
    fontSize: 12,
    color: "#f44336",
    marginTop: 8,
  },
  modalHint: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
    fontStyle: "italic",
  },
  modalInputGroup: {
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
  },
  modalCancelButton: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
  },
  modalCancelButtonText: {
    color: "#666",
    fontSize: 16,
    fontWeight: "600",
  },
  modalConfirmButton: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    backgroundColor: "#FF9800",
    alignItems: "center",
  },
  modalConfirmButtonDisabled: {
    opacity: 0.5,
  },
  modalConfirmButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  categoryCard: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  categoryCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  categoryCardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  categoryCardPeriod: {
    fontSize: 12,
    color: "#666",
    backgroundColor: "#f5f5f5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  statusLabel: {
    fontSize: 14,
    color: "#666",
  },
  statusValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  statusValueOverspent: {
    color: "#f44336",
  },
  statusValueOnTrack: {
    color: "#FF9800",
  },
  statusValueUnder: {
    color: "#4CAF50",
  },
});
