/**
 * Ad Configuration for Yechilal App
 *
 * To enable real ads:
 * 1. Create a Google AdMob account at https://admob.google.com
 * 2. Create ad units for your app (Banner ads)
 * 3. Replace the placeholder IDs below with your real ad unit IDs
 * 4. Uncomment the real ad implementation in src/components/AdBanner.tsx
 * 5. Build a development client: npx expo install expo-dev-client && npx expo prebuild
 * 6. Run: npx expo run:android or npx expo run:ios
 */

export const AdConfig = {
  // Test ad unit IDs (use these for development/testing)
  testAdUnitId: "ca-app-pub-3940256099942544/6300978111",

  // Production ad unit IDs - Replace these with your real ad unit IDs from AdMob
  production: {
    android: "ca-app-pub-XXXXXX/YYYYYY", // Replace with your Android banner ad unit ID
    ios: "ca-app-pub-XXXXXX/ZZZZZZ", // Replace with your iOS banner ad unit ID
  },

  // Ad placement settings
  enabled: __DEV__ ? false : true, // Set to true when ready to show real ads

  // Ad refresh interval (in milliseconds) - how often to refresh ads
  refreshInterval: 60000, // 60 seconds
};



