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
  reference?: string;
  expiresAt?: string;
  status?: "pending" | "confirmed" | "failed";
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
  reference,
  expiresAt,
  status = "pending",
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

  const formattedExpiry = React.useMemo(() => {
    if (!expiresAt) return undefined;
    try {
      const date = new Date(expiresAt);
      return date.toLocaleString();
    } catch {
      return expiresAt;
    }
  }, [expiresAt]);

  const statusText = React.useMemo(() => {
    switch (status) {
      case "confirmed":
        return t("paymentStatusConfirmed");
      case "failed":
        return t("paymentStatusFailed");
      default:
        return t("paymentStatusPending");
    }
  }, [status, t]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.container}>
          <View style={styles.dragIndicator} />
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

          {reference ? (
            <View style={styles.referenceContainer}>
              <Text style={styles.referenceLabel}>{t("paymentReference")}</Text>
              <Text style={styles.referenceValue}>{reference}</Text>
            </View>
          ) : null}

          <View
            style={[
              styles.statusBadge,
              status === "confirmed"
                ? styles.statusBadgeConfirmed
                : status === "failed"
                ? styles.statusBadgeFailed
                : styles.statusBadgePending,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                status === "confirmed"
                  ? styles.statusBadgeTextConfirmed
                  : status === "failed"
                  ? styles.statusBadgeTextFailed
                  : styles.statusBadgeTextPending,
              ]}
            >
              {statusText}
            </Text>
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

          {formattedExpiry ? (
            <Text style={styles.expiryText}>
              {t("paymentExpiresAt", { time: formattedExpiry })}
            </Text>
          ) : null}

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
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "flex-end",
  },
  backdrop: {
    flex: 1,
  },
  container: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    alignItems: "center",
    width: "100%",
    gap: 16,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -3 },
    elevation: 12,
  },
  dragIndicator: {
    width: 48,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#d0d0d0",
    alignSelf: "center",
    marginBottom: 12,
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
  referenceContainer: {
    width: "100%",
    backgroundColor: "#f7f7f7",
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
  },
  referenceLabel: {
    fontSize: 12,
    color: "#666",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  referenceValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
  },
  statusBadge: {
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  statusBadgePending: {
    backgroundColor: "#fff8e1",
    borderWidth: 1,
    borderColor: "#ffe082",
  },
  statusBadgeConfirmed: {
    backgroundColor: "#e8f5e9",
    borderWidth: 1,
    borderColor: "#c8e6c9",
  },
  statusBadgeFailed: {
    backgroundColor: "#ffebee",
    borderWidth: 1,
    borderColor: "#ffcdd2",
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  statusBadgeTextPending: {
    color: "#f9a825",
  },
  statusBadgeTextConfirmed: {
    color: "#2e7d32",
  },
  statusBadgeTextFailed: {
    color: "#c62828",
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
  expiryText: {
    fontSize: 13,
    color: "#777",
    textAlign: "center",
    marginBottom: 6,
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
