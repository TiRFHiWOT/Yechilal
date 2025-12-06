import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Alert,
  Modal,
  Dimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useCallback } from "react";
import { groupService } from "../services/group.service";
import { expenseService } from "../services/expense.service";
import { authService } from "../services/auth.service";
import { userService } from "../services/user.service";
import { Group, Expense, User } from "../types";
import {
  Users,
  Wallet,
  Clock,
  Plus,
  Search,
  Menu,
  BarChart3,
  Edit2,
  Trash2,
  Check,
  UserPlus,
  User as UserIcon,
} from "lucide-react-native";

type NavigationProp = StackNavigationProp<any>;

interface GroupWithStats extends Group {
  totalBalance: number;
  expenseCount: number;
  lastActivity?: string;
  memberNames: string[];
  totalSpent?: number; // For "You" group
}

type SortOption = "name" | "recent" | "balance";

export default function HomeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp>();
  const [groups, setGroups] = useState<GroupWithStats[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<GroupWithStats[]>([]);
  const [youGroup, setYouGroup] = useState<GroupWithStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>("recent");
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [totalStats, setTotalStats] = useState({
    totalGroups: 0,
    totalOwed: 0,
    totalOwing: 0,
    totalExpenses: 0,
  });
  const [actionMenuVisible, setActionMenuVisible] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<GroupWithStats | null>(
    null
  );
  const [popupPosition, setPopupPosition] = useState({ x: 0, y: 0 });
  const buttonRefs = useRef<{ [key: string]: View | null }>({});
  const flatListRef = useRef<FlatList>(null);

  useFocusEffect(
    useCallback(() => {
      loadGroups();
      // Scroll to top when screen is focused
      setTimeout(() => {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      }, 100);
    }, [])
  );

  useEffect(() => {
    loadGroups();
  }, []);

  useEffect(() => {
    filterAndSortGroups();
  }, [searchQuery, sortOption, groups]);

  const loadGroups = async () => {
    try {
      const user = await authService.getCurrentUser();
      if (user) {
        setCurrentUser(user);
      }

      if (!user) {
        setIsLoading(false);
        return;
      }

      const userGroups = await groupService.getUserGroups();

      // Separate "You" group from other groups
      const youGroupData = userGroups.find((g) => g.name === "You");
      const sharedGroups = userGroups.filter((g) => g.name !== "You");

      // Process "You" group separately
      if (youGroupData && user) {
        const expenses = await expenseService.getGroupExpenses(youGroupData.id);
        const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);
        const lastExpense = expenses[0];

        setYouGroup({
          ...youGroupData,
          totalBalance: 0, // Not applicable for personal expenses
          expenseCount: expenses.length,
          lastActivity: lastExpense?.timestamp,
          memberNames: [],
          totalSpent, // Add total spent for personal expenses
        });
      } else {
        setYouGroup(null);
      }

      // Process shared groups
      const groupsWithStats = await Promise.all(
        sharedGroups.map(async (group) => {
          const expenses = await expenseService.getGroupExpenses(group.id);

          let totalBalance = 0;
          if (user && expenses.length > 0) {
            const balances = expenseService.calculateBalances(
              expenses,
              user.id
            );
            // Calculate net balance: positive = owed to you, negative = you owe
            totalBalance = Object.values(balances).reduce(
              (sum, balance) => sum + balance,
              0
            );
          }

          // Get member names
          const memberPromises = group.members
            .slice(0, 3)
            .map((memberId) => userService.getUserById(memberId));
          const members = await Promise.all(memberPromises);
          const memberNames = members
            .filter((m): m is User => m !== null)
            .map((m) => m.name);

          const lastExpense = expenses[0];
          const lastActivity = lastExpense?.timestamp;

          return {
            ...group,
            totalBalance,
            expenseCount: expenses.length,
            lastActivity,
            memberNames,
          };
        })
      );

      setGroups(groupsWithStats);

      // Calculate total stats (excluding "You" group)
      if (user) {
        let totalOwed = 0;
        let totalOwing = 0;
        let totalExpenses = 0;

        for (const group of groupsWithStats) {
          const expenses = await expenseService.getGroupExpenses(group.id);
          totalExpenses += expenses.length;

          if (expenses.length > 0) {
            const balances = expenseService.calculateBalances(
              expenses,
              user.id
            );
            Object.values(balances).forEach((balance) => {
              if (balance > 0) totalOwed += balance;
              if (balance < 0) totalOwing += Math.abs(balance);
            });
          }
        }

        setTotalStats({
          totalGroups: groupsWithStats.length,
          totalOwed,
          totalOwing,
          totalExpenses,
        });
      }
    } catch (error) {
      console.error("Error loading groups:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const filterAndSortGroups = () => {
    let filtered = [...groups];

    // Filter by search query
    if (searchQuery.trim()) {
      filtered = filtered.filter((group) =>
        group.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Sort groups
    filtered.sort((a, b) => {
      switch (sortOption) {
        case "name":
          return a.name.localeCompare(b.name);
        case "recent":
          const aDate = a.lastActivity ? new Date(a.lastActivity).getTime() : 0;
          const bDate = b.lastActivity ? new Date(b.lastActivity).getTime() : 0;
          return bDate - aDate;
        case "balance":
          return b.totalBalance - a.totalBalance;
        default:
          return 0;
      }
    });

    setFilteredGroups(filtered);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadGroups();
    setRefreshing(false);
    // Scroll to top after refresh
    setTimeout(() => {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }, 100);
  };

  const handleSort = (option: SortOption) => {
    setSortOption(option);
    setShowSortMenu(false);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "";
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

  const handleEditGroup = (group: GroupWithStats) => {
    setActionMenuVisible(false);
    (navigation as any).navigate("EditGroup", {
      groupId: group.id,
      groupName: group.name,
    });
  };

  const handleDeleteGroup = (group: GroupWithStats) => {
    setActionMenuVisible(false);
    Alert.alert(
      t("deleteGroup"),
      `${t("deleteGroupConfirm")} "${group.name}"? ${t("deleteGroupWarning")}`,
      [
        {
          text: t("cancel"),
          style: "cancel",
        },
        {
          text: t("delete"),
          style: "destructive",
          onPress: async () => {
            try {
              await groupService.deleteGroup(group.id);
              Alert.alert(t("success"), t("groupDeleted"));
              await loadGroups();
            } catch (error: any) {
              Alert.alert(t("error"), error.message || t("tryAgain"));
            }
          },
        },
      ]
    );
  };

  const showActionMenu = (group: GroupWithStats) => {
    setSelectedGroup(group);

    const buttonRef = buttonRefs.current[group.id];
    if (buttonRef) {
      buttonRef.measureInWindow((x, y, width, height) => {
        // Position popup below the button with enough clearance, aligned to the right
        setPopupPosition({
          x: x + width - 140, // Align right edge of popup with button (smaller width)
          y: y + height + 40, // Enough space below button so it doesn't hide the dots
        });
        setActionMenuVisible(true);
      });
    } else {
      // Fallback if measurement not available
      setPopupPosition({ x: Dimensions.get("window").width - 160, y: 150 });
      setActionMenuVisible(true);
    }
  };

  const renderListHeader = () => (
    <>
      {/* Statistics Summary - Only for shared groups */}
      {groups.length > 0 && (
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalStats.totalGroups}</Text>
            <Text style={styles.statLabel}>{t("groups")}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, styles.statPositive]}>
              {totalStats.totalOwed.toFixed(2)}
            </Text>
            <Text style={styles.statLabel}>{t("owedToYou")}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, styles.statNegative]}>
              {totalStats.totalOwing.toFixed(2)}
            </Text>
            <Text style={styles.statLabel}>{t("youOwe")}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalStats.totalExpenses}</Text>
            <Text style={styles.statLabel}>{t("totalExpenses")}</Text>
          </View>
        </View>
      )}

      {/* Personal Expenses Section */}
      {renderPersonalExpensesCard()}

      {/* Shared Groups Section */}
      {filteredGroups.length > 0 && (
        <View style={styles.sharedGroupsSection}>
          <Text style={styles.sectionHeaderText}>{t("sharedGroups")}</Text>
        </View>
      )}
    </>
  );

  const renderPersonalExpensesCard = () => {
    if (!youGroup) return null;

    const totalSpent = youGroup.totalSpent || 0;

    return (
      <View style={styles.personalExpensesSection}>
        <Text style={styles.sectionHeaderText}>{t("personalExpenses")}</Text>
        <TouchableOpacity
          style={styles.personalExpensesCard}
          onPress={() =>
            navigation.navigate("GroupDetail", { groupId: youGroup.id })
          }
          activeOpacity={0.7}
        >
          <View style={styles.personalCardContent}>
            <View style={styles.personalCardLeft}>
              <View style={styles.personalIconContainer}>
                <UserIcon size={24} color="#4CAF50" />
              </View>
              <View style={styles.personalCardInfo}>
                <Text style={styles.personalCardTitle}>
                  {t("youGroupName")}
                </Text>
                <Text style={styles.personalCardSubtitle}>
                  {youGroup.expenseCount === 0
                    ? t("noPersonalExpenses")
                    : `${youGroup.expenseCount} ${t("expenses").toLowerCase()}`}
                </Text>
              </View>
            </View>
            {youGroup.expenseCount > 0 && (
              <View style={styles.personalCardRight}>
                <Text style={styles.personalTotalSpent}>
                  {totalSpent.toFixed(2)} ETB
                </Text>
                <Text style={styles.personalTotalLabel}>{t("totalSpent")}</Text>
              </View>
            )}
          </View>
          {youGroup.lastActivity && (
            <View style={styles.personalLastActivity}>
              <Clock size={12} color="#999" />
              <Text style={styles.personalLastActivityText}>
                {formatDate(youGroup.lastActivity)}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const renderGroupItem = ({ item }: { item: GroupWithStats }) => {
    const balanceText =
      item.totalBalance > 0
        ? `+${item.totalBalance.toFixed(2)}`
        : item.totalBalance < 0
        ? `${item.totalBalance.toFixed(2)}`
        : "0.00";

    const balanceLabel =
      item.totalBalance > 0
        ? t("owedToYou")
        : item.totalBalance < 0
        ? t("youOwe")
        : t("settled");

    return (
      <View style={styles.groupCard}>
        <TouchableOpacity
          onPress={() =>
            navigation.navigate("GroupDetail", { groupId: item.id })
          }
          onLongPress={() => showActionMenu(item)}
          activeOpacity={0.7}
        >
          <View style={styles.groupCardHeader}>
            <View style={styles.groupInfo}>
              <Text style={styles.groupName} numberOfLines={1}>
                {item.name}
              </Text>
              <View style={styles.groupMetaRow}>
                <View style={styles.metaBadge}>
                  <Users size={14} color="#666" />
                  <Text style={styles.metaBadgeText}>
                    {item.members.length}
                  </Text>
                </View>
                <View style={styles.metaBadge}>
                  <Wallet size={14} color="#666" />
                  <Text style={styles.metaBadgeText}>{item.expenseCount}</Text>
                </View>
              </View>
            </View>

            {/* Actions */}
            <View
              ref={(ref) => {
                buttonRefs.current[item.id] = ref;
              }}
              collapsable={false}
            >
              <TouchableOpacity
                style={styles.moreButton}
                onPress={() => showActionMenu(item)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.moreButtonText}>⋮</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Balance Card */}
          <View
            style={[
              styles.balanceCard,
              item.totalBalance > 0
                ? styles.balanceCardPositive
                : item.totalBalance < 0
                ? styles.balanceCardNegative
                : styles.balanceCardNeutral,
            ]}
          >
            <View style={styles.balanceCardContent}>
              <Text style={styles.balanceLabel}>{balanceLabel}</Text>
              <Text
                style={[
                  styles.balanceAmount,
                  item.totalBalance > 0
                    ? styles.balancePositive
                    : item.totalBalance < 0
                    ? styles.balanceNegative
                    : styles.balanceNeutral,
                ]}
              >
                {balanceText} ETB
              </Text>
            </View>
          </View>

          {/* Members Preview */}
          {item.memberNames.length > 0 && (
            <View style={styles.memberPreview}>
              <Text style={styles.memberPreviewLabel}>Members:</Text>
              <Text style={styles.memberPreviewText} numberOfLines={1}>
                {item.memberNames.slice(0, 3).join(", ")}
                {item.members.length > 3 && ` +${item.members.length - 3}`}
              </Text>
            </View>
          )}

          {/* Last Activity */}
          {item.lastActivity && (
            <View style={styles.lastActivity}>
              <Clock size={14} color="#999" />
              <Text style={styles.lastActivityText}>
                {formatDate(item.lastActivity)}
              </Text>
            </View>
          )}
        </TouchableOpacity>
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

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>{t("hello")},</Text>
            <Text style={styles.userName} numberOfLines={1}>
              {currentUser?.user_metadata?.name || t("user")}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => navigation.navigate("AddFriend")}
            >
              <Plus size={28} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder={t("searchGroups")}
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          <TouchableOpacity
            style={styles.sortButton}
            onPress={() => setShowSortMenu(true)}
          >
            <Menu size={24} color="#666" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Groups List */}
      <FlatList
        ref={flatListRef}
        data={filteredGroups}
        renderItem={renderGroupItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={
          filteredGroups.length === 0 && !youGroup ? (
            <View style={styles.emptyContainer}>
              <BarChart3 size={64} color="#ccc" />
              <Text style={styles.emptyText}>
                {searchQuery ? t("noGroupsFound") : t("startByAddingGroup")}
              </Text>
              <Text style={styles.emptySubtext}>
                {searchQuery
                  ? t("tryDifferentSearch")
                  : t("addGroupDescription")}
              </Text>
              {!searchQuery && (
                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={() => navigation.navigate("AddFriend")}
                >
                  <Text style={styles.emptyButtonText}>{t("startNow")}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* Sort Menu Modal */}
      <Modal
        visible={showSortMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSortMenu(false)}
        statusBarTranslucent
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowSortMenu(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.sortMenu}
          >
            <Text style={styles.sortMenuTitle}>{t("sortBy")}</Text>
            <TouchableOpacity
              style={[
                styles.sortOption,
                sortOption === "recent" && styles.sortOptionActive,
              ]}
              onPress={() => handleSort("recent")}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === "recent" && styles.sortOptionTextActive,
                ]}
              >
                {t("recentActivity")}
              </Text>
              {sortOption === "recent" && <Check size={18} color="#4CAF50" />}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sortOption,
                sortOption === "name" && styles.sortOptionActive,
              ]}
              onPress={() => handleSort("name")}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === "name" && styles.sortOptionTextActive,
                ]}
              >
                {t("name")}
              </Text>
              {sortOption === "name" && <Check size={18} color="#4CAF50" />}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sortOption,
                sortOption === "balance" && styles.sortOptionActive,
              ]}
              onPress={() => handleSort("balance")}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === "balance" && styles.sortOptionTextActive,
                ]}
              >
                {t("balance")}
              </Text>
              {sortOption === "balance" && <Check size={18} color="#4CAF50" />}
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Action Menu Popup */}
      {actionMenuVisible && (
        <>
          {/* Transparent overlay to close popup on outside tap */}
          <TouchableOpacity
            style={styles.transparentOverlay}
            activeOpacity={1}
            onPress={() => setActionMenuVisible(false)}
          />
          <View
            style={[
              styles.actionMenuPopup,
              {
                left: popupPosition.x,
                top: popupPosition.y,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.actionMenuItem}
              onPress={() => selectedGroup && handleEditGroup(selectedGroup)}
            >
              <Edit2 size={18} color="#333" style={{ marginRight: 10 }} />
              <Text style={styles.actionMenuText}>{t("edit")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionMenuItem, styles.actionMenuItemDanger]}
              onPress={() => selectedGroup && handleDeleteGroup(selectedGroup)}
            >
              <Trash2 size={18} color="#f44336" style={{ marginRight: 10 }} />
              <Text
                style={[styles.actionMenuText, styles.actionMenuTextDanger]}
              >
                {t("delete")}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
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
  header: {
    backgroundColor: "#fff",
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  friendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#f0fdf4",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  greeting: {
    fontSize: 14,
    color: "#666",
  },
  userName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
    marginTop: 2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#4CAF50",
    justifyContent: "center",
    alignItems: "center",
  },
  addButtonText: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "300",
  },
  searchContainer: {
    flexDirection: "row",
    gap: 10,
  },
  searchInput: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: "#333",
  },
  sortButton: {
    width: 48,
    height: 48,
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  sortButtonText: {
    fontSize: 20,
    color: "#666",
  },
  statsContainer: {
    flexDirection: "row",
    padding: 15,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 4,
  },
  statPositive: {
    color: "#4CAF50",
  },
  statNegative: {
    color: "#f44336",
  },
  statLabel: {
    fontSize: 11,
    color: "#666",
    textAlign: "center",
  },
  listContent: {
    padding: 15,
    paddingTop: 0,
  },
  groupCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    position: "relative",
  },
  groupCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  groupInfo: {
    flex: 1,
  },
  groupName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 4,
  },
  groupMeta: {
    fontSize: 13,
    color: "#666",
  },
  groupMetaRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6,
  },
  metaBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f0f0f0",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  metaBadgeText: {
    fontSize: 12,
    color: "#666",
    fontWeight: "500",
  },
  balanceCard: {
    borderRadius: 10,
    padding: 12,
    marginVertical: 12,
  },
  balanceCardPositive: {
    backgroundColor: "#E8F5E9",
  },
  balanceCardNegative: {
    backgroundColor: "#FFEBEE",
  },
  balanceCardNeutral: {
    backgroundColor: "#f5f5f5",
  },
  balanceCardContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  balanceLabel: {
    fontSize: 13,
    color: "#666",
    fontWeight: "500",
  },
  balanceAmount: {
    fontSize: 20,
    fontWeight: "bold",
  },
  balancePositive: {
    color: "#4CAF50",
  },
  balanceNegative: {
    color: "#f44336",
  },
  balanceNeutral: {
    color: "#666",
  },
  memberPreview: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  memberPreviewLabel: {
    fontSize: 12,
    color: "#999",
    marginRight: 6,
    fontWeight: "500",
  },
  memberPreviewText: {
    fontSize: 13,
    color: "#666",
    flex: 1,
  },
  lastActivity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  lastActivityIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  lastActivityText: {
    fontSize: 12,
    color: "#999",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 20,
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
  emptyButton: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 25,
  },
  emptyButtonText: {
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
  sortMenu: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    width: "80%",
    maxWidth: 300,
  },
  sortMenuTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 16,
  },
  sortOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  sortOptionActive: {
    backgroundColor: "#f8f9fa",
  },
  sortOptionText: {
    fontSize: 16,
    color: "#333",
  },
  sortOptionTextActive: {
    color: "#4CAF50",
    fontWeight: "600",
  },
  moreButton: {
    width: 32,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  moreButtonText: {
    fontSize: 24,
    color: "#666",
    fontWeight: "bold",
    lineHeight: 24,
  },
  transparentOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 998,
  },
  actionMenuPopup: {
    position: "absolute",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 4,
    width: 140,
    zIndex: 999,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  actionMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  actionMenuItemDanger: {
    borderBottomWidth: 0,
  },
  actionMenuIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  actionMenuText: {
    fontSize: 15,
    color: "#333",
  },
  actionMenuTextDanger: {
    color: "#f44336",
  },
  personalExpensesSection: {
    padding: 15,
    paddingTop: 0,
  },
  sectionHeaderText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#666",
    marginBottom: 12,
    marginLeft: 4,
  },
  personalExpensesCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  personalCardContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  personalCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  personalIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#f0fdf4",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  personalCardInfo: {
    flex: 1,
  },
  personalCardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 4,
  },
  personalCardSubtitle: {
    fontSize: 14,
    color: "#666",
  },
  personalCardRight: {
    alignItems: "flex-end",
  },
  personalTotalSpent: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#4CAF50",
    marginBottom: 2,
  },
  personalTotalLabel: {
    fontSize: 12,
    color: "#999",
  },
  personalLastActivity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  personalLastActivityText: {
    fontSize: 12,
    color: "#999",
  },
  sharedGroupsSection: {
    padding: 15,
    paddingTop: 20,
    paddingBottom: 0,
  },
});
