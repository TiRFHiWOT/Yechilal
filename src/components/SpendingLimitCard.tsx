import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { SpendingPeriod } from "../types";

interface SpendingLimitCardProps {
  period: SpendingPeriod;
  spent: number;
  limit?: number;
  currency?: string;
  category?: string;
  isExpected?: boolean; // If true, shows expected vs actual instead of limit
}

export default function SpendingLimitCard({
  period,
  spent,
  limit,
  currency = "ETB",
  category,
  isExpected = false,
}: SpendingLimitCardProps) {
  const getPeriodLabel = (): string => {
    switch (period) {
      case "daily":
        return "Today";
      case "weekly":
        return "This Week";
      case "monthly":
        return "This Month";
      case "annual":
        return "This Year";
      default:
        return period;
    }
  };

  const percentage = limit ? (spent / limit) * 100 : 0;
  const isExceeded = limit ? spent > limit : false;
  const isWarning = limit ? percentage >= 80 && percentage < 100 : false;

  const getProgressColor = (): string => {
    if (isExceeded) return "#f44336"; // Red
    if (isWarning) return "#ff9800"; // Orange
    return "#4CAF50"; // Green
  };

  const getBackgroundColor = (): string => {
    if (isExceeded) return "#FFEBEE";
    if (isWarning) return "#FFF3E0";
    return "#E8F5E9";
  };

  return (
    <View style={[styles.card, { backgroundColor: getBackgroundColor() }]}>
      <View style={styles.header}>
        <Text style={styles.periodLabel}>
          {category ? `${getPeriodLabel()} - ${category}` : getPeriodLabel()}
        </Text>
        {limit && (
          <Text style={styles.percentage}>{percentage.toFixed(0)}%</Text>
        )}
      </View>

      <View style={styles.amountRow}>
        <View>
          <Text style={styles.amountLabel}>
            {isExpected ? "Actual" : "Spent"}
          </Text>
          <Text style={[styles.amount, { color: getProgressColor() }]}>
            {spent.toFixed(2)} {currency}
          </Text>
        </View>
        {limit && (
          <View style={styles.limitContainer}>
            <Text style={styles.amountLabel}>
              {isExpected ? "Expected" : "Limit"}
            </Text>
            <Text style={styles.limitAmount}>
              {limit.toFixed(2)} {currency}
            </Text>
          </View>
        )}
      </View>

      {limit && (
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarBackground}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${Math.min(percentage, 100)}%`,
                  backgroundColor: getProgressColor(),
                },
              ]}
            />
          </View>
        </View>
      )}

      {!limit && (
        <Text style={styles.noLimitText}>
          {isExpected ? "No expected amount set" : "No limit set"}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  periodLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  percentage: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#666",
  },
  amountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  amountLabel: {
    fontSize: 12,
    color: "#666",
    marginBottom: 4,
  },
  amount: {
    fontSize: 20,
    fontWeight: "bold",
  },
  limitContainer: {
    alignItems: "flex-end",
  },
  limitAmount: {
    fontSize: 18,
    fontWeight: "600",
    color: "#666",
  },
  progressBarContainer: {
    marginTop: 8,
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: "#e0e0e0",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  noLimitText: {
    fontSize: 14,
    color: "#999",
    fontStyle: "italic",
    marginTop: 8,
  },
});
