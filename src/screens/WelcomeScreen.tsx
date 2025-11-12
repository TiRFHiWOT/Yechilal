import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import AdBanner from "../components/AdBanner";

const { width, height } = Dimensions.get("window");
const WELCOME_SEEN_KEY = "@yechilal_welcome_seen";

interface Feature {
  icon: string;
  title: string;
  description: string;
}

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();

  const features: Feature[] = [
    {
      icon: "💰",
      title: t("feature1Title"),
      description: t("feature1Desc"),
    },
    {
      icon: "👥",
      title: t("feature2Title"),
      description: t("feature2Desc"),
    },
    {
      icon: "📱",
      title: t("feature3Title"),
      description: t("feature3Desc"),
    },
    {
      icon: "📊",
      title: t("feature4Title"),
      description: t("feature4Desc"),
    },
  ];

  const handleGetStarted = async () => {
    await AsyncStorage.setItem(WELCOME_SEEN_KEY, "true");
    navigation.navigate("Main" as never);
  };

  const handleSkip = async () => {
    await AsyncStorage.setItem(WELCOME_SEEN_KEY, "true");
    navigation.navigate("Main" as never);
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Skip Button */}
      <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
        <Text style={styles.skipButtonText}>{t("skip")}</Text>
      </TouchableOpacity>

      {/* Hero Section */}
      <View style={styles.heroSection}>
        <View style={styles.logoContainer}>
          <Text style={styles.logoEmoji}>🤝</Text>
          <Text style={styles.logoText}>Yechilal</Text>
        </View>
        <Text style={styles.tagline}>{t("welcomeTagline")}</Text>
        <Text style={styles.subTagline}>{t("welcomeSubTagline")}</Text>
      </View>

      {/* Features Section */}
      <View style={styles.featuresSection}>
        <Text style={styles.sectionTitle}>{t("whyChooseYechilal")}</Text>
        {features.map((feature, index) => (
          <View key={index} style={styles.featureCard}>
            <Text style={styles.featureIcon}>{feature.icon}</Text>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>{feature.title}</Text>
              <Text style={styles.featureDescription}>
                {feature.description}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Ad Section */}
      <View style={styles.adContainer}>
        <AdBanner size="banner" />
      </View>

      {/* CTA Section */}
      <View style={styles.ctaSection}>
        <TouchableOpacity style={styles.ctaButton} onPress={handleGetStarted}>
          <Text style={styles.ctaButtonText}>{t("getStarted")}</Text>
        </TouchableOpacity>
        <Text style={styles.ctaSubtext}>{t("startSplittingBills")}</Text>
      </View>

      {/* Social Proof */}
      <View style={styles.socialProof}>
        <Text style={styles.socialProofText}>
          ⭐ {t("trustedBy")} 10,000+ {t("ethiopians")}
        </Text>
        <Text style={styles.socialProofSubtext}>{t("joinTheCommunity")}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  skipButton: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 20,
  },
  skipButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  heroSection: {
    paddingTop: 80,
    paddingBottom: 40,
    paddingHorizontal: 20,
    alignItems: "center",
    backgroundColor: "#4CAF50",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: "#4CAF50",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  logoEmoji: {
    fontSize: 48,
    marginRight: 10,
  },
  logoText: {
    fontSize: 42,
    fontWeight: "bold",
    color: "#fff",
    letterSpacing: 2,
  },
  tagline: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 10,
  },
  subTagline: {
    fontSize: 16,
    color: "#e8f5e9",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  featuresSection: {
    padding: 20,
    backgroundColor: "#fff",
    marginTop: 20,
    marginHorizontal: 15,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 20,
    textAlign: "center",
  },
  featureCard: {
    flexDirection: "row",
    backgroundColor: "#f8f9fa",
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
    alignItems: "center",
  },
  featureIcon: {
    fontSize: 32,
    marginRight: 15,
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 5,
  },
  featureDescription: {
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
  },
  adContainer: {
    margin: 15,
    marginTop: 20,
  },
  ctaSection: {
    padding: 20,
    alignItems: "center",
  },
  ctaButton: {
    backgroundColor: "#4CAF50",
    paddingVertical: 16,
    paddingHorizontal: 60,
    borderRadius: 30,
    shadowColor: "#4CAF50",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    marginBottom: 15,
  },
  ctaButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  ctaSubtext: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  socialProof: {
    padding: 20,
    paddingBottom: 40,
    alignItems: "center",
  },
  socialProofText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 5,
  },
  socialProofSubtext: {
    fontSize: 14,
    color: "#666",
  },
});
