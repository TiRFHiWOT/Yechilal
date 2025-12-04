import React, { useState, useEffect } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { authService } from "../services/auth.service";
import { isSupabaseConfigured } from "../config/supabase";

import LoginScreen from "../screens/LoginScreen";
import SignupScreen from "../screens/SignupScreen";
import OTPVerificationScreen from "../screens/OTPVerificationScreen";
import SetupScreen from "../screens/SetupScreen";
import WelcomeScreen from "../screens/WelcomeScreen";
import HomeScreen from "../screens/HomeScreen";
import AddExpenseScreen from "../screens/AddExpenseScreen";
import GroupDetailScreen from "../screens/GroupDetailScreen";
import CreateGroupScreen from "../screens/CreateGroupScreen";
import EditGroupScreen from "../screens/EditGroupScreen";
import AddFriendScreen from "../screens/AddFriendScreen";
import ProfileScreen from "../screens/ProfileScreen";
import ActivityHistoryScreen from "../screens/ActivityHistoryScreen";
import SpendingDashboardScreen from "../screens/SpendingDashboardScreen";
import BudgetSettingsScreen from "../screens/BudgetSettingsScreen";
import { ActivityIndicator, View } from "react-native";
import { Home, User, Bell, Wallet } from "lucide-react-native";

const WELCOME_SEEN_KEY = "@yechilal_welcome_seen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: "#4CAF50",
        tabBarInactiveTintColor: "#666",
        headerShown: false,
        tabBarStyle: {
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="ActivityTab"
        component={ActivityHistoryScreen}
        options={{
          tabBarLabel: "Activity",
          tabBarIcon: ({ color, size }) => <Bell size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="SpendingTab"
        component={SpendingDashboardScreen}
        options={{
          tabBarLabel: "Spending",
          tabBarIcon: ({ color, size }) => <Wallet size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          tabBarLabel: "Profile",
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    checkAuth();

    const {
      data: { subscription },
    } = authService.onAuthStateChange(async (user) => {
      setIsAuthenticated(!!user);
      if (user) {
        // Check if user has seen welcome screen
        const welcomeSeen = await AsyncStorage.getItem(WELCOME_SEEN_KEY);
        setShowWelcome(welcomeSeen !== "true");
      } else {
        setShowWelcome(false);
      }
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const checkAuth = async () => {
    try {
      const user = await authService.getCurrentUser();
      setIsAuthenticated(!!user);
      if (user) {
        // Check if user has seen welcome screen
        const welcomeSeen = await AsyncStorage.getItem(WELCOME_SEEN_KEY);
        setShowWelcome(welcomeSeen !== "true");
      }
    } catch (error) {
      setIsAuthenticated(false);
      setShowWelcome(false);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  // Show setup screen if Supabase is not configured
  if (!isSupabaseConfigured) {
    return (
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="Setup"
            component={SetupScreen}
            options={{ headerShown: false }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <Stack.Navigator initialRouteName={showWelcome ? "Welcome" : "Main"}>
          <Stack.Screen
            name="Welcome"
            options={{ headerShown: false }}
            component={WelcomeScreen}
          />
          <Stack.Screen
            name="Main"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen name="GroupDetail" component={GroupDetailScreen} />
          <Stack.Screen name="AddExpense" component={AddExpenseScreen} />
          <Stack.Screen name="CreateGroup" component={CreateGroupScreen} />
          <Stack.Screen name="EditGroup" component={EditGroupScreen} />
          <Stack.Screen
            name="AddFriend"
            component={AddFriendScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="BudgetSettings"
            component={BudgetSettingsScreen}
            options={{ title: "Budget Settings", headerShown: true }}
          />
        </Stack.Navigator>
      ) : (
        <Stack.Navigator>
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Signup"
            component={SignupScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="OTPVerification"
            component={OTPVerificationScreen}
            options={{ headerShown: false }}
          />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}

// Export function to mark welcome as seen
export const markWelcomeAsSeen = async () => {
  await AsyncStorage.setItem(WELCOME_SEEN_KEY, "true");
};
