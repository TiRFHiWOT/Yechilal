import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Dimensions,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import { Plus, X, MoreVertical, ChevronDown } from "lucide-react-native";
import { authService } from "../services/auth.service";
import { budgetService } from "../services/budget.service";
import { calculatePeriodLimits } from "../utils/budget-calculator";
import { SpendingPeriod, ExpectedCategorySpending } from "../types";

const PERIODS: SpendingPeriod[] = ["daily", "weekly", "monthly", "annual"];
const DEFAULT_CATEGORIES = ["rent", "taxi", "drinks", "groceries"];

export default function BudgetSettingsScreen() {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [initialBudgetState, setInitialBudgetState] = useState<{
    period: SpendingPeriod | null;
    limit: string;
  }>({ period: null, limit: "" });
  const [showPeriodDropdown, setShowPeriodDropdown] = useState(false);
  const [showCategoryPeriodDropdown, setShowCategoryPeriodDropdown] = useState<
    string | null
  >(null);

  // Period budgets - single period selection
  const [selectedPeriod, setSelectedPeriod] = useState<SpendingPeriod | null>(
    null
  );
  const [selectedPeriodLimit, setSelectedPeriodLimit] = useState("");
  const [calculatedLimits, setCalculatedLimits] = useState<{
    daily?: number;
    weekly?: number;
    monthly?: number;
    annual?: number;
  }>({});
  const [isPeriodLocked, setIsPeriodLocked] = useState(false);
  const [menuOpenForCategory, setMenuOpenForCategory] = useState<string | null>(
    null
  );

  // Expected category spending
  const [expectedSpending, setExpectedSpending] = useState<
    ExpectedCategorySpending[]
  >([]);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<{
    category: string;
    period: SpendingPeriod;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadBudgetSettings();
    }, [])
  );

  useEffect(() => {
    loadBudgetSettings();
  }, []);

  // Auto-calculate other periods when selected period limit is entered
  useEffect(() => {
    if (!selectedPeriod || !selectedPeriodLimit) {
      setCalculatedLimits({});
      return;
    }

    const limitValue = parseFloat(selectedPeriodLimit);
    if (isNaN(limitValue) || limitValue <= 0) {
      setCalculatedLimits({});
      return;
    }

    const limits: {
      dailyLimit?: number;
      weeklyLimit?: number;
      monthlyLimit?: number;
      annualLimit?: number;
    } = {};

    switch (selectedPeriod) {
      case "daily":
        limits.dailyLimit = limitValue;
        break;
      case "weekly":
        limits.weeklyLimit = limitValue;
        break;
      case "monthly":
        limits.monthlyLimit = limitValue;
        break;
      case "annual":
        limits.annualLimit = limitValue;
        break;
    }

    const calculated = calculatePeriodLimits(limits);
    setCalculatedLimits({
      daily: calculated.dailyLimit,
      weekly: calculated.weeklyLimit,
      monthly: calculated.monthlyLimit,
      annual: calculated.annualLimit,
    });

    // Check if there are changes
    const hasPeriodChanged =
      selectedPeriod !== initialBudgetState.period ||
      selectedPeriodLimit !== initialBudgetState.limit;
    setHasChanges(hasPeriodChanged);
  }, [selectedPeriod, selectedPeriodLimit, initialBudgetState]);

  const loadBudgetSettings = async () => {
    try {
      setIsLoading(true);
      const user = await authService.getCurrentUser();
      if (!user) {
        setIsLoading(false);
        return;
      }

      setCurrentUserId(user.id);

      // Load period budgets - determine which period was originally set
      const budget = await budgetService.getUserBudget(user.id);
      let initialPeriod: SpendingPeriod | null = null;
      let initialLimit = "";

      if (budget) {
        // Determine which period was set (prioritize: daily > weekly > monthly > annual)
        if (budget.dailyLimit) {
          initialPeriod = "daily";
          initialLimit = budget.dailyLimit.toString();
          setSelectedPeriod("daily");
          setSelectedPeriodLimit(budget.dailyLimit.toString());
          setIsPeriodLocked(true);
        } else if (budget.weeklyLimit) {
          initialPeriod = "weekly";
          initialLimit = budget.weeklyLimit.toString();
          setSelectedPeriod("weekly");
          setSelectedPeriodLimit(budget.weeklyLimit.toString());
          setIsPeriodLocked(true);
        } else if (budget.monthlyLimit) {
          initialPeriod = "monthly";
          initialLimit = budget.monthlyLimit.toString();
          setSelectedPeriod("monthly");
          setSelectedPeriodLimit(budget.monthlyLimit.toString());
          setIsPeriodLocked(true);
        } else if (budget.annualLimit) {
          initialPeriod = "annual";
          initialLimit = budget.annualLimit.toString();
          setSelectedPeriod("annual");
          setSelectedPeriodLimit(budget.annualLimit.toString());
          setIsPeriodLocked(true);
        }
      }

      setInitialBudgetState({ period: initialPeriod, limit: initialLimit });
      setHasChanges(false);

      // Load expected category spending
      const spending = await budgetService.getUserExpectedCategorySpending(
        user.id
      );
      setExpectedSpending(spending);

      // Extract custom categories
      const custom = spending
        .map((s) => s.category)
        .filter((cat) => !DEFAULT_CATEGORIES.includes(cat));
      setCustomCategories([...new Set(custom)]);
    } catch (error) {
      console.error("Error loading budget settings:", error);
      Alert.alert(t("error"), "Failed to load budget settings");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSavePeriodBudgets = async () => {
    if (!currentUserId || !selectedPeriod || !selectedPeriodLimit) {
      Alert.alert(t("error"), "Please select a period and enter a limit");
      return;
    }

    try {
      setIsSaving(true);
      // Save with calculated limits
      await budgetService.updateBudget(currentUserId, {
        dailyLimit: calculatedLimits.daily,
        weeklyLimit: calculatedLimits.weekly,
        monthlyLimit: calculatedLimits.monthly,
        annualLimit: calculatedLimits.annual,
      });
      setIsPeriodLocked(true);
      Alert.alert(t("success"), t("budgetUpdated"));
      await loadBudgetSettings();
      setHasChanges(false);
    } catch (error: any) {
      Alert.alert(t("error"), error.message || "Failed to save budget");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveExpectedSpending = async (
    category: string,
    period: SpendingPeriod,
    amount: string
  ) => {
    if (!currentUserId) return;

    try {
      if (amount && parseFloat(amount) > 0) {
        const saved = await budgetService.updateExpectedCategorySpending(
          currentUserId,
          category,
          period,
          parseFloat(amount)
        );
        // Update local state immediately to show the result
        const updated = expectedSpending.filter(
          (s) => !(s.category === category && s.period === period)
        );
        updated.push(saved);
        setExpectedSpending(updated);
      } else {
        await budgetService.deleteExpectedCategorySpending(
          currentUserId,
          category,
          period
        );
        // Remove from local state
        setExpectedSpending(
          expectedSpending.filter(
            (s) => !(s.category === category && s.period === period)
          )
        );
      }
    } catch (error: any) {
      Alert.alert(
        t("error"),
        error.message || "Failed to save expected spending"
      );
    }
  };

  const handleAddCustomCategory = () => {
    if (!newCategoryName.trim()) {
      Alert.alert(t("error"), "Please enter a category name");
      return;
    }

    const category = newCategoryName.trim().toLowerCase();
    if (
      DEFAULT_CATEGORIES.includes(category) ||
      customCategories.includes(category)
    ) {
      Alert.alert(t("error"), "Category already exists");
      return;
    }

    setCustomCategories([...customCategories, category]);
    setNewCategoryName("");
    setShowAddCategoryModal(false);
    // Start editing the new category
    setEditingCategory({ category, period: "monthly" });
  };

  const handleDeleteCustomCategory = (category: string) => {
    Alert.alert(
      t("delete"),
      `Delete category "${category}"? This will also delete all expected spending for this category.`,
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: async () => {
            if (!currentUserId) return;
            // Delete all expected spending for this category
            for (const period of PERIODS) {
              try {
                await budgetService.deleteExpectedCategorySpending(
                  currentUserId,
                  category,
                  period
                );
              } catch (error) {
                console.error("Error deleting expected spending:", error);
              }
            }
            setCustomCategories(customCategories.filter((c) => c !== category));
            await loadBudgetSettings();
          },
        },
      ]
    );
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

  const getCategoryLabel = (category: string): string => {
    switch (category) {
      case "rent":
        return t("quickCategoryRent");
      case "taxi":
        return t("quickCategoryTaxi");
      case "drinks":
        return t("quickCategoryDrinks");
      case "groceries":
        return t("quickCategoryGroceries");
      default:
        return category.charAt(0).toUpperCase() + category.slice(1);
    }
  };

  const getExpectedSpendingForCategory = (
    category: string
  ): ExpectedCategorySpending | null => {
    return expectedSpending.find((s) => s.category === category) || null;
  };

  const allCategories = [...DEFAULT_CATEGORIES, ...customCategories];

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
          <Text style={styles.title}>{t("budgetSettings")}</Text>
          <Text style={styles.subtitle}>{t("setSpendingLimits")}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollContent}
        onScrollBeginDrag={() => setMenuOpenForCategory(null)}
      >
        {/* Period Budgets */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("periodBudgets")}</Text>
          <Text style={styles.sectionSubtitle}>
            {t("setOneLimitAutoCalculate")}
          </Text>

          {/* Period Dropdown - Only show if not locked */}
          {!isPeriodLocked && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t("period")}</Text>
              <TouchableOpacity
                style={styles.dropdown}
                onPress={() => setShowPeriodDropdown(true)}
              >
                <Text
                  style={[
                    styles.dropdownText,
                    !selectedPeriod && styles.dropdownPlaceholder,
                  ]}
                >
                  {selectedPeriod
                    ? getPeriodLabel(selectedPeriod)
                    : t("selectPeriod") || "Select Period"}
                </Text>
                <ChevronDown size={20} color="#666" />
              </TouchableOpacity>
            </View>
          )}

          {/* Show locked period info if locked */}
          {isPeriodLocked && selectedPeriod && (
            <View style={styles.lockedPeriodInfo}>
              <Text style={styles.lockedPeriodText}>
                {t("basePeriod")}: {getPeriodLabel(selectedPeriod)}
              </Text>
            </View>
          )}

          {/* Selected Period Input */}
          {selectedPeriod && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                {getPeriodLabel(selectedPeriod)} {t("limit")}
              </Text>
              <TextInput
                style={styles.input}
                value={selectedPeriodLimit}
                onChangeText={setSelectedPeriodLimit}
                placeholder="0.00"
                keyboardType="decimal-pad"
              />
            </View>
          )}

          {/* Calculated Limits Display */}
          {Object.keys(calculatedLimits).length > 0 && (
            <View style={styles.calculatedSection}>
              <Text style={styles.calculatedTitle}>
                {t("calculatedLimits")}
              </Text>
              {calculatedLimits.daily !== undefined && (
                <View style={styles.calculatedRow}>
                  <Text style={styles.calculatedLabel}>{t("dailyLimit")}:</Text>
                  <Text style={styles.calculatedValue}>
                    {calculatedLimits.daily.toFixed(2)} ETB
                  </Text>
                </View>
              )}
              {calculatedLimits.weekly !== undefined && (
                <View style={styles.calculatedRow}>
                  <Text style={styles.calculatedLabel}>
                    {t("weeklyLimit")}:
                  </Text>
                  <Text style={styles.calculatedValue}>
                    {calculatedLimits.weekly.toFixed(2)} ETB
                  </Text>
                </View>
              )}
              {calculatedLimits.monthly !== undefined && (
                <View style={styles.calculatedRow}>
                  <Text style={styles.calculatedLabel}>
                    {t("monthlyLimit")}:
                  </Text>
                  <Text style={styles.calculatedValue}>
                    {calculatedLimits.monthly.toFixed(2)} ETB
                  </Text>
                </View>
              )}
              {calculatedLimits.annual !== undefined && (
                <View style={styles.calculatedRow}>
                  <Text style={styles.calculatedLabel}>
                    {t("annualLimit")}:
                  </Text>
                  <Text style={styles.calculatedValue}>
                    {calculatedLimits.annual.toFixed(2)} ETB
                  </Text>
                </View>
              )}
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.saveButton,
              (isSaving ||
                !selectedPeriod ||
                !selectedPeriodLimit ||
                !hasChanges) &&
                styles.saveButtonDisabled,
            ]}
            onPress={handleSavePeriodBudgets}
            disabled={
              isSaving || !selectedPeriod || !selectedPeriodLimit || !hasChanges
            }
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>{t("save")}</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Expected Category Spending */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("expectedSpending")}</Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowAddCategoryModal(true)}
            >
              <Plus size={20} color="#4CAF50" />
            </TouchableOpacity>
          </View>
          <Text style={styles.sectionSubtitle}>
            {t("setExpectedSpendingPerCategory")}
          </Text>

          {allCategories.map((category) => {
            const existing = getExpectedSpendingForCategory(category);
            const isEditing = editingCategory?.category === category;
            const currentPeriod =
              editingCategory?.category === category
                ? editingCategory.period
                : existing?.period || "monthly";
            const currentAmount = isEditing
              ? expectedSpending
                  .find(
                    (s) => s.category === category && s.period === currentPeriod
                  )
                  ?.expectedAmount.toString() || ""
              : existing?.expectedAmount.toString() || "";

            return (
              <View key={category} style={styles.categorySection}>
                <View style={styles.categoryHeader}>
                  <Text style={styles.categoryTitle}>
                    {getCategoryLabel(category)}
                  </Text>
                  {(existing || customCategories.includes(category)) && (
                    <TouchableOpacity
                      style={styles.menuButton}
                      onPress={() => {
                        setMenuOpenForCategory(
                          menuOpenForCategory === category ? null : category
                        );
                      }}
                    >
                      <MoreVertical size={20} color="#666" />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Three-dots menu */}
                {menuOpenForCategory === category && (
                  <View style={styles.menuContainer}>
                    {existing && (
                      <TouchableOpacity
                        style={styles.menuItem}
                        onPress={() => {
                          setEditingCategory({
                            category,
                            period: existing.period,
                          });
                          setMenuOpenForCategory(null);
                        }}
                      >
                        <Text style={styles.menuItemText}>{t("edit")}</Text>
                      </TouchableOpacity>
                    )}
                    {customCategories.includes(category) && (
                      <TouchableOpacity
                        style={[styles.menuItem, styles.menuItemDanger]}
                        onPress={() => {
                          setMenuOpenForCategory(null);
                          handleDeleteCustomCategory(category);
                        }}
                      >
                        <Text
                          style={[
                            styles.menuItemText,
                            styles.menuItemTextDanger,
                          ]}
                        >
                          {t("delete")}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {isEditing ? (
                  <View>
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>{t("period")}</Text>
                      <TouchableOpacity
                        style={styles.dropdown}
                        onPress={() => setShowCategoryPeriodDropdown(category)}
                      >
                        <Text style={styles.dropdownText}>
                          {getPeriodLabel(currentPeriod)}
                        </Text>
                        <ChevronDown size={20} color="#666" />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>
                        {t("expectedAmount")} ({t("currency")})
                      </Text>
                      <TextInput
                        style={styles.input}
                        value={currentAmount}
                        onChangeText={(amount) => {
                          // Update local state immediately for better UX
                          const updated = expectedSpending.filter(
                            (s) =>
                              !(
                                s.category === category &&
                                s.period === currentPeriod
                              )
                          );
                          if (
                            amount &&
                            parseFloat(amount) > 0 &&
                            currentPeriod
                          ) {
                            updated.push({
                              id: existing?.id || "",
                              userId: currentUserId || "",
                              category,
                              period: currentPeriod,
                              expectedAmount: parseFloat(amount),
                              currency: "ETB",
                              updatedAt: new Date().toISOString(),
                            });
                          }
                          setExpectedSpending(updated);
                        }}
                        placeholder="0.00"
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <View style={styles.categoryActionRow}>
                      <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={() => {
                          setEditingCategory(null);
                          // Just close, don't reload
                        }}
                      >
                        <Text style={styles.cancelButtonText}>
                          {t("cancel")}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.saveCategoryButton}
                        onPress={async () => {
                          if (currentPeriod && currentAmount) {
                            await handleSaveExpectedSpending(
                              category,
                              currentPeriod,
                              currentAmount
                            );
                            setEditingCategory(null);
                            // Don't reload, just update local state to show immediately
                          }
                        }}
                      >
                        <Text style={styles.saveCategoryButtonText}>
                          {t("save")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : existing ? (
                  // Show existing expected spending immediately
                  <View style={styles.existingExpectedSpending}>
                    <Text style={styles.existingPeriodLabel}>
                      {getPeriodLabel(existing.period)}
                    </Text>
                    <Text style={styles.existingAmountLabel}>
                      {existing.expectedAmount.toFixed(2)} ETB
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.addExpectedButton}
                    onPress={() => {
                      setEditingCategory({ category, period: "monthly" });
                    }}
                  >
                    <Plus size={18} color="#4CAF50" />
                    <Text style={styles.addExpectedButtonText}>
                      {t("addExpectedSpending")}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>

        {/* Period Dropdown Modal */}
        <Modal
          visible={showPeriodDropdown}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPeriodDropdown(false)}
          statusBarTranslucent
        >
          <TouchableOpacity
            style={styles.modalOverlayFull}
            activeOpacity={1}
            onPress={() => setShowPeriodDropdown(false)}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
              style={styles.dropdownModalContent}
            >
              {PERIODS.map((period) => (
                <TouchableOpacity
                  key={period}
                  style={[
                    styles.dropdownOption,
                    selectedPeriod === period && styles.dropdownOptionSelected,
                  ]}
                  onPress={() => {
                    setSelectedPeriod(period);
                    setSelectedPeriodLimit("");
                    setShowPeriodDropdown(false);
                  }}
                >
                  <Text
                    style={[
                      styles.dropdownOptionText,
                      selectedPeriod === period &&
                        styles.dropdownOptionTextSelected,
                    ]}
                  >
                    {getPeriodLabel(period)}
                  </Text>
                  {selectedPeriod === period && (
                    <Text style={styles.dropdownCheckmark}>✓</Text>
                  )}
                </TouchableOpacity>
              ))}
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Category Period Dropdown Modal */}
        <Modal
          visible={showCategoryPeriodDropdown !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setShowCategoryPeriodDropdown(null)}
          statusBarTranslucent
        >
          <TouchableOpacity
            style={styles.modalOverlayFull}
            activeOpacity={1}
            onPress={() => setShowCategoryPeriodDropdown(null)}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
              style={styles.dropdownModalContent}
            >
              {PERIODS.map((period) => {
                const category = showCategoryPeriodDropdown;
                if (!category) return null;
                const categoryExpected =
                  getExpectedSpendingForCategory(category);
                const currentPeriod =
                  editingCategory?.category === category
                    ? editingCategory.period
                    : categoryExpected?.period || "monthly";
                return (
                  <TouchableOpacity
                    key={period}
                    style={[
                      styles.dropdownOption,
                      currentPeriod === period && styles.dropdownOptionSelected,
                    ]}
                    onPress={() => {
                      if (editingCategory) {
                        setEditingCategory({ category, period });
                      }
                      setShowCategoryPeriodDropdown(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        currentPeriod === period &&
                          styles.dropdownOptionTextSelected,
                      ]}
                    >
                      {getPeriodLabel(period)}
                    </Text>
                    {currentPeriod === period && (
                      <Text style={styles.dropdownCheckmark}>✓</Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Add Category Modal */}
        <Modal
          visible={showAddCategoryModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowAddCategoryModal(false)}
          statusBarTranslucent
        >
          <TouchableOpacity
            style={styles.modalOverlayFull}
            activeOpacity={1}
            onPress={() => setShowAddCategoryModal(false)}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
              style={styles.modalContent}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{t("addCategory")}</Text>
                <TouchableOpacity
                  onPress={() => setShowAddCategoryModal(false)}
                  style={styles.closeButton}
                >
                  <X size={24} color="#666" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.modalInput}
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder={t("categoryName")}
                autoCapitalize="words"
              />
              <TouchableOpacity
                style={styles.modalSaveButton}
                onPress={handleAddCustomCategory}
              >
                <Text style={styles.modalSaveButtonText}>{t("add")}</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </ScrollView>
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
  section: {
    backgroundColor: "#fff",
    margin: 15,
    padding: 20,
    paddingTop: 16,
    paddingBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  calculatedHint: {
    fontSize: 12,
    color: "#4CAF50",
    marginTop: 4,
    fontStyle: "italic",
  },
  saveButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 8,
    padding: 15,
    alignItems: "center",
    marginTop: 10,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f0fdf4",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  categorySection: {
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  categoryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  categoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  categoryPeriodLabel: {
    fontSize: 14,
    color: "#333",
    flex: 1,
  },
  categoryInput: {
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    width: 100,
    textAlign: "right",
  },
  categoryActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  menuButton: {
    padding: 4,
  },
  menuContainer: {
    position: "absolute",
    right: 0,
    top: 40,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 1000,
    minWidth: 120,
  },
  menuItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  menuItemDanger: {
    borderBottomWidth: 0,
  },
  menuItemText: {
    fontSize: 14,
    color: "#333",
  },
  menuItemTextDanger: {
    color: "#f44336",
  },
  lockedPeriodInfo: {
    backgroundColor: "#f0fdf4",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  lockedPeriodText: {
    fontSize: 14,
    color: "#4CAF50",
    fontWeight: "600",
  },
  periodSelector: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 8,
  },
  periodOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#e0e0e0",
    backgroundColor: "#fff",
    minWidth: 100,
  },
  periodOptionSelected: {
    borderColor: "#4CAF50",
    backgroundColor: "#f0fdf4",
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#666",
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  radioButtonInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#4CAF50",
  },
  periodOptionText: {
    fontSize: 14,
    color: "#333",
  },
  periodOptionTextSelected: {
    color: "#4CAF50",
    fontWeight: "600",
  },
  calculatedSection: {
    backgroundColor: "#f0fdf4",
    borderRadius: 8,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  calculatedTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 12,
  },
  calculatedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  calculatedLabel: {
    fontSize: 14,
    color: "#666",
  },
  calculatedValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4CAF50",
  },
  categoryActionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  cancelButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#666",
    fontSize: 14,
    fontWeight: "600",
  },
  saveCategoryButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#4CAF50",
    alignItems: "center",
  },
  saveCategoryButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  addExpectedButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderStyle: "dashed",
    gap: 8,
  },
  addExpectedButtonText: {
    color: "#4CAF50",
    fontSize: 14,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalOverlayFull: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 0,
    marginTop: 0,
  },
  dropdown: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    padding: 15,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  dropdownText: {
    fontSize: 16,
    color: "#333",
  },
  dropdownPlaceholder: {
    color: "#999",
  },
  dropdownModalContent: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 8,
    width: "80%",
    maxWidth: 300,
  },
  dropdownOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderRadius: 8,
  },
  dropdownOptionSelected: {
    backgroundColor: "#f0fdf4",
  },
  dropdownOptionText: {
    fontSize: 16,
    color: "#333",
  },
  dropdownOptionTextSelected: {
    color: "#4CAF50",
    fontWeight: "600",
  },
  dropdownCheckmark: {
    fontSize: 18,
    color: "#4CAF50",
    fontWeight: "bold",
  },
  existingExpectedSpending: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#f0fdf4",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  existingPeriodLabel: {
    fontSize: 14,
    color: "#4CAF50",
    fontWeight: "600",
  },
  existingAmountLabel: {
    fontSize: 16,
    color: "#333",
    fontWeight: "bold",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    width: "85%",
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f5f5f5",
    justifyContent: "center",
    alignItems: "center",
  },
  modalInput: {
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    marginBottom: 16,
  },
  modalSaveButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 8,
    padding: 15,
    alignItems: "center",
  },
  modalSaveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});
