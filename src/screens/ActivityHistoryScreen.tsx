import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback } from "react";
import { expenseService } from "../services/expense.service";
import { groupService } from "../services/group.service";
import { userService } from "../services/user.service";
import { authService } from "../services/auth.service";
import { Expense, Group, User } from "../types";
import { Clock, DollarSign, Users, UserPlus } from "lucide-react-native";

interface ActivityItem {
  id: string;
  type: "expense" | "group_created" | "member_added";
  title: string;
  description: string;
  timestamp: string;
  icon: string;
}

export default function ActivityHistoryScreen() {
  const { t } = useTranslation();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadActivities();
    }, [])
  );

  const loadActivities = async () => {
    try {
      const user = await authService.getCurrentUser();
      if (!user) return;

      // Get all user's groups
      const groups = await groupService.getUserGroups();

      // Get all expenses from all groups
      const allExpenses: Expense[] = [];
      for (const group of groups) {
        const expenses = await expenseService.getGroupExpenses(group.id);
        allExpenses.push(...expenses);
      }

      // Create activity items
      const activityItems: ActivityItem[] = [];

      // Add expense activities
      for (const expense of allExpenses) {
        const payer = await userService.getUserById(expense.payerId);
        const group = groups.find((g) => g.id === expense.groupId);

        activityItems.push({
          id: `expense-${expense.id}`,
          type: "expense",
          title: expense.description,
          description: `${
            payer?.name || "Someone"
          } paid ${expense.amount.toFixed(2)} ETB in ${
            group?.name || "a group"
          }`,
          timestamp: expense.timestamp,
          icon: "expense",
        });
      }

      // Sort by timestamp (most recent first)
      activityItems.sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      setActivities(activityItems);
    } catch (error) {
      console.error("Error loading activities:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadActivities();
    setRefreshing(false);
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

  const renderActivityItem = ({ item }: { item: ActivityItem }) => {
    const IconComponent =
      item.type === "expense"
        ? DollarSign
        : item.type === "group_created"
        ? Users
        : UserPlus;

    return (
      <View style={styles.activityCard}>
        <View style={styles.activityIcon}>
          <IconComponent size={24} color="#4CAF50" />
        </View>
        <View style={styles.activityContent}>
          <Text style={styles.activityTitle}>{item.title}</Text>
          <Text style={styles.activityDescription}>{item.description}</Text>
          <View style={styles.activityFooter}>
            <Clock size={14} color="#999" />
            <Text style={styles.activityTime}>
              {formatDate(item.timestamp)}
            </Text>
          </View>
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

  return (
    <SafeAreaView style={styles.container}>
      {activities.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Clock size={64} color="#ccc" />
          <Text style={styles.emptyText}>{t("noActivity")}</Text>
          <Text style={styles.emptySubtext}>
            Your activity history will appear here
          </Text>
        </View>
      ) : (
        <FlatList
          data={activities}
          renderItem={renderActivityItem}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={styles.listContent}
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
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
  },
  activityCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    flexDirection: "row",
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  activityIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 4,
  },
  activityDescription: {
    fontSize: 14,
    color: "#666",
    marginBottom: 8,
  },
  activityFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  activityTime: {
    fontSize: 12,
    color: "#999",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginTop: 20,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
  },
});
