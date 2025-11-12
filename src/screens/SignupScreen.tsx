import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useTranslation } from "react-i18next";
import { authService } from "../services/auth.service";
import { useNavigation } from "@react-navigation/native";

export default function SignupScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const [isLoading, setIsLoading] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const handleSendOTP = async () => {
    if (isLoading) return;

    if (!name) {
      Alert.alert(t("error"), t("enterName"));
      return;
    }

    if (!phone) {
      Alert.alert(t("error"), t("enterPhone"));
      return;
    }

    try {
      setIsLoading(true);
      await authService.signUpWithPhone(phone, name);

      // Navigate to OTP verification screen
      (navigation as any).navigate("OTPVerification", {
        phone,
        name,
        isSignup: true,
      });
    } catch (error: any) {
      Alert.alert(t("error"), error.message || t("tryAgain"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>{t("signup")}</Text>

        <View style={styles.form}>
          <Text style={styles.label}>{t("name")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("enterName")}
            value={name}
            onChangeText={setName}
            editable={!isLoading}
            autoFocus
          />

          <Text style={styles.label}>{t("phoneNumber")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("enterPhone")}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            editable={!isLoading}
          />
          <Text style={styles.hint}>
            {t("enterPhoneWithCountryCode")} (e.g., +251912345678 or 0912345678)
          </Text>

          <TouchableOpacity
            style={[styles.button, isLoading && styles.buttonDisabled]}
            onPress={handleSendOTP}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>{t("sendOTP")}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.goBack()}
            disabled={isLoading}
          >
            <Text style={styles.linkText}>
              {t("alreadyHaveAccount")} {t("login")}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#333",
    textAlign: "center",
    marginBottom: 40,
  },
  form: {
    width: "100%",
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 15,
    marginBottom: 8,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  hint: {
    fontSize: 12,
    color: "#999",
    marginBottom: 20,
  },
  button: {
    backgroundColor: "#4CAF50",
    borderRadius: 8,
    padding: 15,
    alignItems: "center",
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  linkText: {
    color: "#4CAF50",
    textAlign: "center",
    marginTop: 20,
    fontSize: 16,
  },
});
