import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { X } from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import { useTranslation } from "react-i18next";

interface PaymentQRCodeProps {
  visible: boolean;
  onClose: () => void;
  amount: number;
  description: string;
  paymentLink?: string;
  onConfirmPayment: () => void;
  isConfirming?: boolean;
  helperText?: string;
}

export default function PaymentQRCode({
  visible,
  onClose,
  amount,
  description,
  paymentLink,
  onConfirmPayment,
  isConfirming = false,
  helperText,
}: PaymentQRCodeProps) {
  const { t } = useTranslation();

  // Generate QR code data
  const qrData =
    paymentLink ||
    JSON.stringify({
      amount,
      description,
      timestamp: new Date().toISOString(),
    });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>{t("payViaTelebirr")}</Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityLabel={t("close")}
              style={styles.closeButton}
            >
              <X size={18} color="#555" />
            </TouchableOpacity>
          </View>

          <View style={styles.amountContainer}>
            <Text style={styles.amountLabel}>{t("amount")}</Text>
            <Text style={styles.amountValue}>{amount.toFixed(2)} ETB</Text>
          </View>

          <View style={styles.qrContainer}>
            <QRCode
              value={qrData}
              size={200}
              backgroundColor="white"
              color="black"
            />
          </View>

          <Text style={styles.description}>{description}</Text>

          {helperText ? (
            <Text style={styles.helperText}>{helperText}</Text>
          ) : (
            <Text style={styles.helperText}>{t("scanQrInstructions")}</Text>
          )}

          <TouchableOpacity
            style={[styles.button, isConfirming && styles.buttonDisabled]}
            onPress={onConfirmPayment}
            disabled={isConfirming}
          >
            {isConfirming ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>{t("confirmPayment")}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryButton,
              isConfirming && styles.buttonDisabled,
            ]}
            onPress={onClose}
            disabled={isConfirming}
          >
            <Text style={styles.secondaryButtonText}>{t("close")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    width: "85%",
    gap: 16,
  },
  header: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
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
  amountContainer: {
    width: "100%",
    alignItems: "center",
  },
  amountLabel: {
    fontSize: 14,
    color: "#666",
    marginBottom: 5,
  },
  amountValue: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#4CAF50",
  },
  qrContainer: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  description: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 20,
  },
  helperText: {
    fontSize: 13,
    color: "#666",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 18,
  },
  button: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: 40,
    paddingVertical: 12,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
    marginBottom: 12,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  secondaryButton: {
    backgroundColor: "#f0f0f0",
    paddingHorizontal: 40,
    paddingVertical: 12,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#333",
    fontSize: 15,
    fontWeight: "600",
  },
});
