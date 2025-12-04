import React, { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import AppNavigator from "./src/navigation/AppNavigator";
import Toast from "react-native-toast-message";
import "./src/utils/i18n";
import { syncService } from "./src/services/sync.service";

export default function App() {
  useEffect(() => {
    syncService.initialize();
  }, []);

  return (
    <>
      <AppNavigator />
      <StatusBar style="auto" />
      <Toast />
    </>
  );
}
