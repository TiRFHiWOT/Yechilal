import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
  Vibration,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useRoute, useNavigation } from "@react-navigation/native";
import { expenseService } from "../services/expense.service";
import { userService } from "../services/user.service";
import { groupService } from "../services/group.service";
import { Group, ExpenseSplit, SplitMethod, User } from "../types";
import { authService } from "../services/auth.service";

export default function AddExpenseScreen() {
  const { t } = useTranslation();
  const route = useRoute();
  const navigation = useNavigation();
  const groupId = (route.params as any)?.groupId || "";

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [splitMethod, setSplitMethod] = useState<SplitMethod>("equal");
  const [groupMembers, setGroupMembers] = useState<User[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [customSplits, setCustomSplits] = useState<{
    [userId: string]: string;
  }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState(
    t("expenseAddedSubtitle")
  );
  const [isYouGroup, setIsYouGroup] = useState(false);

  const successAnim = useRef(new Animated.Value(0)).current;

  const [expectedSpendingCategories, setExpectedSpendingCategories] = useState<
    Array<{ id: string; emoji: string; label: string; period?: string }>
  >([]);

  const quickCategories = useMemo(() => {
    // Start with default categories
    const defaults = [
      {
        id: "rent",
        emoji: "🏠",
        label: t("quickCategoryRent"),
      },
      {
        id: "taxi",
        emoji: "🚌",
        label: t("quickCategoryTaxi"),
      },
      {
        id: "drinks",
        emoji: "🍻",
        label: t("quickCategoryDrinks"),
      },
      {
        id: "groceries",
        emoji: "🛒",
        label: t("quickCategoryGroceries"),
      },
    ];

    // Add expected spending categories (avoid duplicates)
    const expectedIds = new Set(expectedSpendingCategories.map((c) => c.id));
    const defaultsFiltered = defaults.filter((d) => !expectedIds.has(d.id));

    // Merge: expected spending first, then defaults
    return [...expectedSpendingCategories, ...defaultsFiltered];
  }, [t, expectedSpendingCategories]);

  useEffect(() => {
    loadGroupMembers();
    loadExpectedSpendingCategories();
  }, []);

  const loadExpectedSpendingCategories = async () => {
    try {
      const user = await authService.getCurrentUser();
      if (!user) return;

      const { budgetService } = await import("../services/budget.service");
      const expectedSpending =
        await budgetService.getUserExpectedCategorySpending(user.id);

      // Map expected spending to quick pick format
      const categoryMap: { [key: string]: string } = {
        rent: "🏠",
        taxi: "🚌",
        drinks: "🍻",
        groceries: "🛒",
        food: "🍕",
        transport: "🚗",
        entertainment: "🎬",
        utilities: "💡",
        insurance: "🛡️",
        school_fees: "📚",
      };

      const categories = expectedSpending.map((e) => ({
        id: e.category,
        emoji: categoryMap[e.category] || "💰",
        label:
          e.category.charAt(0).toUpperCase() +
          e.category.slice(1).replace(/_/g, " "),
        period: e.period,
      }));

      setExpectedSpendingCategories(categories);
    } catch (error) {
      console.error("Error loading expected spending categories:", error);
    }
  };

  useEffect(() => {
    // When split method changes to custom, initialize custom splits for selected members
    if (splitMethod === "custom" && amount && selectedMembers.length > 0) {
      const totalAmount = parseFloat(amount) || 0;
      const splitAmount = totalAmount / selectedMembers.length;
      const newSplits: { [userId: string]: string } = {};
      selectedMembers.forEach((userId) => {
        if (!customSplits[userId]) {
          newSplits[userId] = splitAmount.toFixed(2);
        } else {
          newSplits[userId] = customSplits[userId];
        }
      });
      setCustomSplits(newSplits);
    }
  }, [splitMethod, amount]);

  const loadGroupMembers = async () => {
    try {
      const user = await authService.getCurrentUser();
      if (!user) return;

      // Load group to get member IDs
      const group = await groupService.getGroupById(groupId);
      if (!group) {
        Alert.alert(t("error"), "Group not found");
        setLoadingMembers(false);
        return;
      }

      // Check if this is the "You" group
      const isYou = group.name === "You";
      setIsYouGroup(isYou);

      if (isYou) {
        // For "You" group, get the full user profile
        const userProfile = await userService.getUserById(user.id);
        if (userProfile) {
          setGroupMembers([userProfile]);
          setSelectedMembers([user.id]);
        }
        setLoadingMembers(false);
        return;
      }

      // Load user details for each member
      const memberPromises = group.members.map((memberId) =>
        userService.getUserById(memberId)
      );
      const members = (await Promise.all(memberPromises)).filter(
        (m): m is User => m !== null
      );

      setGroupMembers(members);
      // Default to selecting the current user
      setSelectedMembers([user.id]);
      setLoadingMembers(false);
    } catch (error) {
      console.error("Error loading members:", error);
      setLoadingMembers(false);
    }
  };

  const calculateEqualSplit = (total: number, memberCount: number) => {
    return total / memberCount;
  };

  const triggerSuccessFeedback = (overrideMessage?: string) => {
    setSuccessMessage(overrideMessage || t("expenseAddedSubtitle"));
    setShowSuccess(true);
    Vibration.vibrate(40);
    successAnim.setValue(0);
    Animated.timing(successAnim, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(() => {
      setTimeout(() => {
        setShowSuccess(false);
        navigation.goBack();
      }, 600);
    });
  };

  const handleSave = async () => {
    if (!description || !amount) {
      Alert.alert(t("error"), "Please fill all fields");
      return;
    }

    try {
      setIsLoading(true);
      const user = await authService.getCurrentUser();
      if (!user) throw new Error("User not authenticated");

      const totalAmount = parseFloat(amount);
      if (isNaN(totalAmount) || totalAmount <= 0) {
        Alert.alert(t("error"), "Invalid amount");
        return;
      }

      let splits: ExpenseSplit[];

      // For "You" group, create a simple split with just the user
      if (isYouGroup) {
        splits = [
          {
            userId: user.id,
            owedAmount: totalAmount,
            isPaid: false,
          },
        ];
      } else {
        // For shared groups, use the existing logic
        if (selectedMembers.length === 0) {
          Alert.alert(t("error"), "Please select at least one member");
          return;
        }

        if (splitMethod === "equal") {
          const splitAmount = calculateEqualSplit(
            totalAmount,
            selectedMembers.length
          );
          splits = selectedMembers.map((userId) => ({
            userId,
            owedAmount: splitAmount,
            isPaid: false,
          }));
        } else {
          const totalCustom = Object.values(customSplits).reduce((sum, val) => {
            return sum + (parseFloat(val) || 0);
          }, 0);

          if (Math.abs(totalCustom - totalAmount) > 0.01) {
            Alert.alert(
              t("error"),
              "Custom splits must equal the total amount"
            );
            return;
          }

          splits = Object.entries(customSplits).map(([userId, amountStr]) => ({
            userId,
            owedAmount: parseFloat(amountStr) || 0,
            isPaid: false,
          }));
        }
      }

      const createdExpense = await expenseService.createExpense(
        groupId,
        user.id,
        totalAmount,
        description,
        splits,
        selectedCategory || undefined
      );

      // Check budget status after expense creation
      if (!createdExpense?.isPending) {
        const { budgetNotificationService } = await import(
          "../services/budget-notification.service"
        );
        await budgetNotificationService.checkAllBudgetsAfterExpense(user.id);
      }

      triggerSuccessFeedback(
        createdExpense?.isPending ? t("expenseQueuedOffline") : undefined
      );
      return;
    } catch (error: any) {
      Alert.alert(t("error"), error.message || t("tryAgain"));
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMember = (userId: string) => {
    if (selectedMembers.includes(userId)) {
      // Don't allow deselecting if it's the last member
      if (selectedMembers.length === 1) {
        Alert.alert(t("error"), "At least one member must be selected");
        return;
      }
      setSelectedMembers(selectedMembers.filter((id) => id !== userId));
      if (splitMethod === "custom") {
        const newSplits = { ...customSplits };
        delete newSplits[userId];
        setCustomSplits(newSplits);
      }
    } else {
      setSelectedMembers([...selectedMembers, userId]);
      if (splitMethod === "custom" && amount) {
        const totalAmount = parseFloat(amount) || 0;
        const memberCount = selectedMembers.length + 1;
        const splitAmount = totalAmount / memberCount;
        setCustomSplits({ ...customSplits, [userId]: splitAmount.toFixed(2) });
      }
    }
  };

  const handleCategoryPress = (categoryId: string, label: string) => {
    setSelectedCategory(categoryId);
    setDescription(label);
  };

  const handleDescriptionChange = (text: string) => {
    setDescription(text);
    if (selectedCategory) {
      const activeCategory = quickCategories.find(
        (category) => category.id === selectedCategory
      );
      if (!activeCategory || activeCategory.label !== text) {
        setSelectedCategory(null);
      }
    }
  };

  if (loadingMembers) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  return (
    <>
      <ScrollView style={styles.container}>
        <View style={styles.form}>
          <Text style={styles.label}>{t("description")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("enterDescription")}
            value={description}
            onChangeText={handleDescriptionChange}
            editable={!isLoading}
          />

          <View style={styles.quickCategoriesWrapper}>
            <Text style={styles.quickCategoriesLabel}>
              {t("quickAddTitle")}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickCategoriesContainer}
            >
              {quickCategories.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={[
                    styles.quickCategoryItem,
                    selectedCategory === category.id &&
                      styles.quickCategoryItemSelected,
                  ]}
                  onPress={() =>
                    handleCategoryPress(category.id, category.label)
                  }
                  disabled={isLoading}
                >
                  <Text style={styles.quickCategoryEmoji}>
                    {category.emoji}
                  </Text>
                  <Text style={styles.quickCategoryText}>{category.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <Text style={styles.label}>{t("amount")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("enterAmount")}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            editable={!isLoading}
          />

          {/* Only show friend selection and split method for shared groups */}
          {!isYouGroup && (
            <>
              <Text style={styles.label}>{t("selectFriends")}</Text>
              <View style={styles.membersContainer}>
                {groupMembers.map((member) => (
                  <TouchableOpacity
                    key={member.id}
                    style={[
                      styles.memberItem,
                      selectedMembers.includes(member.id) &&
                        styles.memberItemSelected,
                    ]}
                    onPress={() => toggleMember(member.id)}
                    disabled={isLoading}
                  >
                    <Text
                      style={[
                        styles.memberName,
                        selectedMembers.includes(member.id) &&
                          styles.memberNameSelected,
                      ]}
                    >
                      {member.name}
                    </Text>
                    {selectedMembers.includes(member.id) && (
                      <Text style={styles.checkmark}>✓</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>{t("splitMethod")}</Text>
              <View style={styles.methodContainer}>
                <TouchableOpacity
                  style={[
                    styles.methodButton,
                    splitMethod === "equal" && styles.methodButtonActive,
                  ]}
                  onPress={() => setSplitMethod("equal")}
                  disabled={isLoading}
                >
                  <Text
                    style={[
                      styles.methodButtonText,
                      splitMethod === "equal" && styles.methodButtonTextActive,
                    ]}
                  >
                    {t("equal")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.methodButton,
                    splitMethod === "custom" && styles.methodButtonActive,
                  ]}
                  onPress={() => setSplitMethod("custom")}
                  disabled={isLoading}
                >
                  <Text
                    style={[
                      styles.methodButtonText,
                      splitMethod === "custom" && styles.methodButtonTextActive,
                    ]}
                  >
                    {t("custom")}
                  </Text>
                </TouchableOpacity>
              </View>

              {splitMethod === "custom" &&
                amount &&
                selectedMembers.length > 0 && (
                  <View style={styles.customSplits}>
                    <Text style={styles.label}>{t("customSplits")}</Text>
                    {selectedMembers.map((userId) => {
                      const member = groupMembers.find((m) => m.id === userId);
                      return (
                        <View key={userId} style={styles.customSplitItem}>
                          <Text style={styles.customSplitLabel}>
                            {member?.name || "User"}
                          </Text>
                          <TextInput
                            style={styles.customSplitInput}
                            placeholder="0.00"
                            value={customSplits[userId] || ""}
                            onChangeText={(text) => {
                              const newValue = parseFloat(text) || 0;
                              const totalAmount = parseFloat(amount) || 0;

                              // Calculate the sum of other splits
                              const otherSplitsSum = Object.entries(
                                customSplits
                              )
                                .filter(([id]) => id !== userId)
                                .reduce(
                                  (sum, [, val]) =>
                                    sum + (parseFloat(val) || 0),
                                  0
                                );

                              // Calculate remaining amount for others
                              const remainingForOthers = totalAmount - newValue;

                              // Get other member IDs
                              const otherMemberIds = selectedMembers.filter(
                                (id) => id !== userId
                              );

                              if (
                                otherMemberIds.length > 0 &&
                                remainingForOthers >= 0
                              ) {
                                // Distribute remaining amount equally among others
                                const splitForOthers =
                                  remainingForOthers / otherMemberIds.length;

                                const newSplits = {
                                  ...customSplits,
                                  [userId]: text,
                                };

                                // Update other members' splits
                                otherMemberIds.forEach((id) => {
                                  newSplits[id] = splitForOthers.toFixed(2);
                                });

                                setCustomSplits(newSplits);
                              } else {
                                // Just update the current field
                                setCustomSplits({
                                  ...customSplits,
                                  [userId]: text,
                                });
                              }
                            }}
                            keyboardType="decimal-pad"
                            editable={!isLoading}
                          />
                        </View>
                      );
                    })}
                    <Text style={styles.totalHint}>
                      {t("total")}:{" "}
                      {Object.values(customSplits)
                        .reduce((sum, val) => sum + (parseFloat(val) || 0), 0)
                        .toFixed(2)}{" "}
                      ETB
                    </Text>
                  </View>
                )}

              {selectedMembers.length > 0 &&
                amount &&
                splitMethod === "equal" && (
                  <View style={styles.splitPreview}>
                    <Text style={styles.splitPreviewText}>
                      {t("splitAmount")}:{" "}
                      {(parseFloat(amount) / selectedMembers.length).toFixed(2)}{" "}
                      ETB {t("perPerson")}
                    </Text>
                  </View>
                )}
            </>
          )}

          <TouchableOpacity
            style={[styles.saveButton, isLoading && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>{t("save")}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => navigation.goBack()}
            disabled={isLoading}
          >
            <Text style={styles.cancelButtonText}>{t("cancel")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      {showSuccess && (
        <View style={styles.successOverlay}>
          <Animated.View
            style={[
              styles.successContent,
              {
                opacity: successAnim,
                transform: [
                  {
                    scale: successAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.8, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.successEmoji}>🎉</Text>
            <Text style={styles.successTitle}>{t("expenseAddedTitle")}</Text>
            <Text style={styles.successSubtitle}>{successMessage}</Text>
          </Animated.View>
        </View>
      )}
    </>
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
  form: {
    padding: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  methodContainer: {
    flexDirection: "row",
    marginVertical: 10,
  },
  methodButton: {
    flex: 1,
    padding: 12,
    backgroundColor: "#fff",
    borderRadius: 8,
    marginRight: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  methodButtonActive: {
    backgroundColor: "#4CAF50",
    borderColor: "#4CAF50",
  },
  methodButtonText: {
    fontSize: 16,
    color: "#666",
  },
  methodButtonTextActive: {
    color: "#fff",
    fontWeight: "bold",
  },
  saveButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 8,
    padding: 15,
    alignItems: "center",
    marginTop: 20,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  cancelButton: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 15,
    alignItems: "center",
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  cancelButtonText: {
    color: "#666",
    fontSize: 16,
  },
  membersContainer: {
    marginVertical: 10,
  },
  memberItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: "#e0e0e0",
  },
  memberItemSelected: {
    borderColor: "#4CAF50",
    backgroundColor: "#f1f8f4",
  },
  memberName: {
    fontSize: 16,
    color: "#333",
  },
  memberNameSelected: {
    fontWeight: "bold",
    color: "#4CAF50",
  },
  checkmark: {
    fontSize: 18,
    color: "#4CAF50",
    fontWeight: "bold",
  },
  customSplits: {
    marginTop: 10,
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 8,
  },
  customSplitItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  customSplitLabel: {
    fontSize: 16,
    color: "#333",
    flex: 1,
  },
  customSplitInput: {
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    width: 120,
    textAlign: "right",
  },
  totalHint: {
    fontSize: 14,
    color: "#666",
    fontStyle: "italic",
    marginTop: 10,
    textAlign: "right",
  },
  splitPreview: {
    backgroundColor: "#e8f5e9",
    padding: 12,
    borderRadius: 8,
    marginTop: 10,
  },
  splitPreviewText: {
    fontSize: 14,
    color: "#2e7d32",
    textAlign: "center",
    fontWeight: "500",
  },
  quickCategoriesWrapper: {
    marginTop: 12,
    marginBottom: 6,
  },
  quickCategoriesLabel: {
    fontSize: 14,
    color: "#666",
    marginBottom: 6,
    fontWeight: "500",
  },
  quickCategoriesContainer: {
    paddingRight: 4,
  },
  quickCategoryItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    marginRight: 8,
    gap: 6,
  },
  quickCategoryItemSelected: {
    backgroundColor: "#e8f5e9",
    borderColor: "#4CAF50",
  },
  quickCategoryEmoji: {
    fontSize: 18,
  },
  quickCategoryText: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  successOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  successContent: {
    backgroundColor: "#fff",
    padding: 28,
    borderRadius: 24,
    alignItems: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  successEmoji: {
    fontSize: 42,
  },
  successTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  successSubtitle: {
    fontSize: 14,
    color: "#4CAF50",
    textAlign: "center",
  },
});
