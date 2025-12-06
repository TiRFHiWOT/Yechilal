import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  FlatList,
} from "react-native";
import { useTranslation } from "react-i18next";
import {
  useRoute,
  useNavigation,
  useFocusEffect,
} from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useCallback } from "react";
import { groupService } from "../services/group.service";
import { expenseService } from "../services/expense.service";
import { userService } from "../services/user.service";
import { friendService } from "../services/friend.service";
import { authService } from "../services/auth.service";
import { Group, User, Expense } from "../types";
import { supabase } from "../config/supabase";
import {
  Users,
  Wallet,
  Receipt,
  Plus,
  Search,
  List,
  UserPlus,
  X,
  DollarSign,
} from "lucide-react-native";

type NavigationProp = StackNavigationProp<any>;

export default function GroupDetailScreen() {
  const { t } = useTranslation();
  const route = useRoute();
  const navigation = useNavigation<NavigationProp>();
  const groupId = (route.params as any)?.groupId || "";

  const [group, setGroup] = useState<Group | null>(null);
  const [balances, setBalances] = useState<{ [userId: string]: number }>({});
  const [users, setUsers] = useState<{ [userId: string]: User }>({});
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [addMemberModalVisible, setAddMemberModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  const [groupMembers, setGroupMembers] = useState<User[]>([]);
  const [friendSuggestions, setFriendSuggestions] = useState<User[]>([]);

  const refreshFriendSuggestions = async (
    userId: string,
    memberIds: string[]
  ) => {
    try {
      const friendIds = await friendService.getFriendIds(userId);
      if (friendIds.length === 0) {
        setFriendSuggestions([]);
        return;
      }
      const availableIds = friendIds.filter((id) => !memberIds.includes(id));
      if (availableIds.length === 0) {
        setFriendSuggestions([]);
        return;
      }
      const friendPromises = availableIds.map((id) =>
        userService.getUserById(id)
      );
      const friendResults = await Promise.all(friendPromises);
      setFriendSuggestions(
        friendResults.filter((user): user is User => user !== null)
      );
    } catch (error) {
      console.warn("Failed to load friend suggestions", error);
      setFriendSuggestions([]);
    }
  };

  useEffect(() => {
    loadGroupDetails();
  }, [groupId]);

  useEffect(() => {
    if (group) {
      navigation.setOptions({
        title: group.name,
      });
    }
  }, [group, navigation]);

  useFocusEffect(
    useCallback(() => {
      loadGroupDetails();
    }, [groupId])
  );

  const loadGroupDetails = async () => {
    try {
      const [groupData, expenses] = await Promise.all([
        groupService.getGroupById(groupId),
        expenseService.getGroupExpenses(groupId),
      ]);

      const user = await authService.getCurrentUser();
      if (user) {
        setCurrentUserId(user.id);

        if (groupData) {
          await refreshFriendSuggestions(user.id, groupData.members);
        } else {
          setFriendSuggestions([]);
        }

        if (expenses.length > 0) {
          const calculatedBalances = expenseService.calculateBalances(
            expenses,
            user.id
          );
          setBalances(calculatedBalances);

          // Load user details for balance display
          const userIds = new Set<string>();
          Object.keys(calculatedBalances).forEach((userId) =>
            userIds.add(userId)
          );

          const userPromises = Array.from(userIds).map((userId) =>
            userService.getUserById(userId).then((u) => ({ userId, user: u }))
          );
          const userResults = await Promise.all(userPromises);
          const usersMap: { [userId: string]: User } = {};
          userResults.forEach(({ userId, user }) => {
            if (user) usersMap[userId] = user;
          });
          setUsers(usersMap);
        }

        // Load recent expenses (last 5)
        setRecentExpenses(expenses.slice(0, 5));
      }

      // Load all group members
      if (groupData) {
        const memberPromises = groupData.members.map((memberId) =>
          userService.getUserById(memberId)
        );
        const members = await Promise.all(memberPromises);
        setGroupMembers(members.filter((m): m is User => m !== null));
      }

      setGroup(groupData);
    } catch (error) {
      console.error("Error loading group details:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchUser = async () => {
    if (!searchQuery.trim()) {
      Alert.alert(t("error"), t("searchByNameOrPhone"));
      return;
    }

    try {
      setIsSearching(true);
      const results = await userService.searchUsers(searchQuery.trim());
      const filtered = results.filter((user) => {
        if (user.id === currentUserId) return false;
        if (group?.members.includes(user.id)) return false;
        return true;
      });
      if (filtered.length === 0) {
        Alert.alert(t("info"), t("noSearchResults"));
      }
      setSearchResults(filtered);
    } catch (error) {
      Alert.alert(t("error"), t("searchFailed"));
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddMember = async (user: User) => {
    try {
      if (!group) return;

      const updatedMembers = [...group.members, user.id];
      await groupService.updateGroup(groupId, {
        name: group.name,
        members: updatedMembers,
      });

      if (currentUserId) {
        await friendService.addFriend(currentUserId, user.id);
      }

      Alert.alert(t("success"), `${user.name} added to the group!`);
      setAddMemberModalVisible(false);
      setSearchQuery("");
      setSearchResults([]);
      await loadGroupDetails();
    } catch (error: any) {
      Alert.alert(t("error"), error.message || "Failed to add member");
    }
  };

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

  const renderExpenseItem = ({ item }: { item: Expense }) => {
    const payer = users[item.payerId];
    const payerName = payer?.name || "Unknown";

    return (
      <View style={styles.expenseCard}>
        <View style={styles.expenseHeader}>
          <View style={styles.expenseIcon}>
            <DollarSign size={20} color="#4CAF50" />
          </View>
          <View style={styles.expenseInfo}>
            <Text style={styles.expenseDescription} numberOfLines={1}>
              {item.description}
            </Text>
            <Text style={styles.expenseMeta}>
              {t("paidBy")} {payerName} • {formatDate(item.timestamp)}
            </Text>
          </View>
          <Text style={styles.expenseAmount}>{item.amount.toFixed(2)} ETB</Text>
        </View>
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

  if (!group) {
    return (
      <View style={styles.centerContainer}>
        <Text>{t("error")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.containerWrapper}>
      {/* Header - Sticky */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Text style={styles.headerIconText}>
            {group.name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.groupName}>{group.name}</Text>
        <Text style={styles.memberCount}>
          {groupMembers.length} {t("members")}
        </Text>
      </View>

      <ScrollView style={styles.container}>
        {/* Members Section - Hide for "You" group */}
        {group.name !== "You" && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Users size={20} color="#4CAF50" />
                <Text style={styles.sectionTitle}>{t("members")}</Text>
              </View>
              <TouchableOpacity
                style={styles.addMemberButton}
                onPress={() => {
                  setSearchQuery("");
                  setSearchResults([]);
                  setAddMemberModalVisible(true);
                }}
              >
                <UserPlus size={16} color="#fff" style={{ marginRight: 4 }} />
                <Text style={styles.addMemberButtonText}>{t("addMember")}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.membersList}>
              {groupMembers.map((member, index) => (
                <View key={member.id} style={styles.memberItem}>
                  <View style={styles.memberAvatar}>
                    <Text style={styles.memberAvatarText}>
                      {member.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{member.name}</Text>
                    <Text style={styles.memberPhone}>{member.phone}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Balance Section */}
        <View style={styles.section}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginBottom: 15,
            }}
          >
            <Wallet size={20} color="#4CAF50" />
            <Text style={styles.sectionTitle}>{t("balance")}</Text>
          </View>
          {Object.entries(balances).length === 0 ? (
            <View style={styles.emptyState}>
              <Wallet size={48} color="#ccc" />
              <Text style={styles.emptyStateText}>{t("noExpenses")}</Text>
            </View>
          ) : (
            Object.entries(balances).map(([userId, balance]) => {
              const user = users[userId];
              const userName = user?.name || `User ${userId.slice(0, 8)}`;
              const isPositive = balance > 0;
              const absBalance = Math.abs(balance);

              return (
                <View key={userId} style={styles.balanceItem}>
                  <View style={styles.balanceLeft}>
                    <View
                      style={[
                        styles.balanceIndicator,
                        isPositive
                          ? styles.balanceIndicatorPositive
                          : styles.balanceIndicatorNegative,
                      ]}
                    />
                    <View>
                      <Text style={styles.balanceUser}>{userName}</Text>
                      <Text
                        style={[
                          styles.balanceDescription,
                          isPositive
                            ? styles.balanceDescriptionPositive
                            : styles.balanceDescriptionNegative,
                        ]}
                      >
                        {isPositive ? t("owesYou") : t("youOwe")}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.balanceAmount,
                      isPositive ? styles.positive : styles.negative,
                    ]}
                  >
                    {absBalance.toFixed(2)} ETB
                  </Text>
                </View>
              );
            })
          )}
        </View>

        {/* Recent Expenses */}
        {recentExpenses.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Receipt size={20} color="#4CAF50" />
                <Text style={styles.sectionTitle}>{t("recentExpenses")}</Text>
              </View>
              <TouchableOpacity
                onPress={() =>
                  (navigation as any).navigate("Main", {
                    screen: "ActivityTab",
                    params: { groupId },
                  })
                }
              >
                <Text style={styles.viewAllText}>{t("viewAll")}</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={recentExpenses}
              renderItem={renderExpenseItem}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
            />
          </View>
        )}

        {/* Add Member Modal */}
        <Modal
          visible={addMemberModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setAddMemberModalVisible(false)}
          statusBarTranslucent
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => {
              setAddMemberModalVisible(false);
              setSearchQuery("");
              setSearchResults([]);
            }}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
              style={styles.modalContentWrapper}
            >
              <View style={styles.modalContent}>
                <Text style={styles.modalTitle}>{t("addMember")}</Text>
                <Text style={styles.modalSubtitle}>
                  {t("searchByNameOrPhone")}
                </Text>

                <View style={styles.searchContainer}>
                  <TextInput
                    style={styles.searchInput}
                    placeholder={t("searchByNameOrPhone")}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    style={styles.searchButton}
                    onPress={handleSearchUser}
                    disabled={isSearching}
                  >
                    {isSearching ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Search size={24} color="#fff" />
                    )}
                  </TouchableOpacity>
                </View>

                {friendSuggestions.length > 0 && (
                  <View style={styles.friendSuggestionContainer}>
                    <Text style={styles.friendSuggestionTitle}>
                      {t("quickAddFromFriends")}
                    </Text>
                    <View style={styles.friendSuggestionList}>
                      {friendSuggestions.map((friend) => (
                        <TouchableOpacity
                          key={friend.id}
                          style={styles.friendSuggestionItem}
                          onPress={() => handleAddMember(friend)}
                        >
                          <View style={styles.friendSuggestionAvatar}>
                            <Text style={styles.friendSuggestionAvatarText}>
                              {friend.name.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <View style={styles.friendSuggestionInfo}>
                            <Text style={styles.friendSuggestionName}>
                              {friend.name}
                            </Text>
                            {friend.phone ? (
                              <Text style={styles.friendSuggestionPhone}>
                                {friend.phone}
                              </Text>
                            ) : null}
                          </View>
                          <View style={styles.friendSuggestionAction}>
                            <Plus size={16} color="#4CAF50" />
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {searchResults.length > 0 && (
                  <View style={styles.searchResults}>
                    {searchResults.map((user) => (
                      <View key={user.id} style={styles.searchResultItem}>
                        <View style={styles.searchResultAvatar}>
                          <Text style={styles.searchResultAvatarText}>
                            {user.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.searchResultInfo}>
                          <Text style={styles.searchResultName}>
                            {user.name}
                          </Text>
                          <Text style={styles.searchResultPhone}>
                            {user.phone}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.addButton}
                          onPress={() => handleAddMember(user)}
                        >
                          <Plus
                            size={18}
                            color="#fff"
                            style={{ marginRight: 4 }}
                          />
                          <Text style={styles.addButtonText}>{t("add")}</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => {
                    setAddMemberModalVisible(false);
                    setSearchQuery("");
                    setSearchResults([]);
                  }}
                >
                  <Text style={styles.closeButtonText}>{t("close")}</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </ScrollView>

      {/* Floating Action Button for Add Expense */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate("AddExpense", { groupId })}
        activeOpacity={0.8}
      >
        <Plus size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  containerWrapper: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    backgroundColor: "#4CAF50",
    paddingTop: 60,
    paddingBottom: 30,
    alignItems: "center",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 8,
  },
  headerIconText: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#4CAF50",
  },
  groupName: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 5,
  },
  memberCount: {
    fontSize: 16,
    color: "#fff",
    opacity: 0.9,
  },
  section: {
    backgroundColor: "#fff",
    margin: 15,
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  addMemberButton: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
  },
  addMemberButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
  membersList: {
    gap: 12,
  },
  memberItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  memberAvatar: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  memberAvatarText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4CAF50",
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 2,
  },
  memberPhone: {
    fontSize: 13,
    color: "#666",
  },
  balanceItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  balanceLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  balanceIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: 12,
  },
  balanceIndicatorPositive: {
    backgroundColor: "#4CAF50",
  },
  balanceIndicatorNegative: {
    backgroundColor: "#f44336",
  },
  balanceUser: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  balanceDescription: {
    fontSize: 13,
  },
  balanceDescriptionPositive: {
    color: "#4CAF50",
  },
  balanceDescriptionNegative: {
    color: "#f44336",
  },
  balanceAmount: {
    fontSize: 18,
    fontWeight: "bold",
  },
  positive: {
    color: "#4CAF50",
  },
  negative: {
    color: "#f44336",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 30,
    gap: 12,
  },
  emptyStateIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyStateText: {
    fontSize: 16,
    color: "#999",
    marginTop: 8,
  },
  expenseCard: {
    backgroundColor: "#f8f9fa",
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  expenseHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  expenseIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  expenseIconText: {
    fontSize: 20,
  },
  expenseInfo: {
    flex: 1,
  },
  expenseDescription: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  expenseMeta: {
    fontSize: 12,
    color: "#666",
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#4CAF50",
  },
  viewAllText: {
    fontSize: 14,
    color: "#4CAF50",
    fontWeight: "600",
  },
  actionsContainer: {
    padding: 15,
    gap: 12,
  },
  primaryButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  secondaryButton: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#4CAF50",
  },
  secondaryButtonIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  secondaryButtonText: {
    color: "#4CAF50",
    fontSize: 16,
    fontWeight: "bold",
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 20,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#4CAF50",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContentWrapper: {
    width: "90%",
    maxWidth: 400,
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 8,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 20,
  },
  searchContainer: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  searchButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 10,
    width: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  searchButtonText: {
    fontSize: 20,
  },
  searchResults: {
    marginBottom: 20,
  },
  friendSuggestionContainer: {
    marginBottom: 20,
  },
  friendSuggestionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
    marginBottom: 10,
  },
  friendSuggestionList: {
    gap: 10,
  },
  friendSuggestionItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    marginBottom: 8,
  },
  friendSuggestionAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#e8f5e9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  friendSuggestionAvatarText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#4CAF50",
  },
  friendSuggestionInfo: {
    flex: 1,
  },
  friendSuggestionName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
  },
  friendSuggestionPhone: {
    fontSize: 12,
    color: "#666",
    marginTop: 2,
  },
  friendSuggestionAction: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#bbf7d0",
    backgroundColor: "#f0fdf4",
    justifyContent: "center",
    alignItems: "center",
  },
  searchResultItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#f8f9fa",
    borderRadius: 10,
    marginBottom: 8,
  },
  searchResultAvatar: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  searchResultAvatarText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4CAF50",
  },
  searchResultInfo: {
    flex: 1,
  },
  searchResultName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 2,
  },
  searchResultPhone: {
    fontSize: 13,
    color: "#666",
  },
  addButton: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
  },
  addButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  closeButton: {
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
  },
  closeButtonText: {
    color: "#666",
    fontSize: 16,
    fontWeight: "600",
  },
});
