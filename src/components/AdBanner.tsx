import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { AdConfig } from "../config/ads";

// For production, import and use real ad SDK
// Uncomment the line below when ready to use real ads:
// import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

interface AdBannerProps {
  adUnitId?: string;
  size?: "banner" | "largeBanner" | "mediumRectangle";
  style?: any;
}

export default function AdBanner({
  adUnitId,
  size = "banner",
  style,
}: AdBannerProps) {
  const { t } = useTranslation();
  const [adError, setAdError] = useState(false);

  // Get ad unit ID from config or prop
  const AD_UNIT_ID =
    adUnitId ||
    (__DEV__ || !AdConfig.enabled
      ? AdConfig.testAdUnitId // Test ad unit ID for development
      : Platform.select(AdConfig.production));

  // Uncomment when you have configured the ad SDK and development build
  /*
  useEffect(() => {
    if (AD_UNIT_ID && !__DEV__) {
      // Real ad loading logic would go here
      // The ad component will handle loading automatically
    }
  }, [AD_UNIT_ID]);
  */

  // For now, show placeholder until ads are fully configured
  // Remove this when real ads are implemented
  if (__DEV__ || adError) {
    return (
      <View style={[styles.container, styles.placeholder, style]}>
        <View style={styles.adHeader}>
          <Text style={styles.adLabel}>{t("advertisement")}</Text>
        </View>
        <View style={styles.adContent}>
          <Text style={styles.adIcon}>📢</Text>
          <Text style={styles.adText}>{t("adPlaceholder")}</Text>
          <Text style={styles.adSubtext}>
            {size === "banner" ? "320 × 50" : "300 × 250"}
          </Text>
        </View>
      </View>
    );
  }

  // Real ad component - uncomment when configured
  /*
  return (
    <View style={[styles.container, style]}>
      <BannerAd
        unitId={AD_UNIT_ID || TestIds.BANNER}
        size={
          size === "banner"
            ? BannerAdSize.BANNER
            : size === "largeBanner"
            ? BannerAdSize.LARGE_BANNER
            : BannerAdSize.MEDIUM_RECTANGLE
        }
        requestOptions={{
          requestNonPersonalizedAdsOnly: false,
        }}
        onAdLoaded={() => {
          console.log("Ad loaded successfully");
        }}
        onAdFailedToLoad={(error) => {
          console.error("Ad failed to load:", error);
          setAdError(true);
        }}
      />
    </View>
  );
  */

  return null;
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    minHeight: 50,
  },
  placeholder: {
    backgroundColor: "#fff",
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#e0e0e0",
    borderStyle: "dashed",
  },
  adHeader: {
    backgroundColor: "#f5f5f5",
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  adLabel: {
    fontSize: 10,
    color: "#999",
    textTransform: "uppercase",
    letterSpacing: 1,
    fontWeight: "600",
  },
  adContent: {
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 80,
  },
  adIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  adText: {
    fontSize: 13,
    color: "#666",
    textAlign: "center",
    marginBottom: 5,
  },
  adSubtext: {
    fontSize: 10,
    color: "#999",
    fontStyle: "italic",
  },
});
