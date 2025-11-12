import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import enTranslations from "../translations/en";
import amTranslations from "../translations/am";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";

const LANGUAGE_KEY = "@yechilal_language";

// Initialize translations
const resources = {
  en: { translation: enTranslations },
  am: { translation: amTranslations },
};

i18n.use(initReactI18next).init({
  resources,
  lng: "en", // default language
  fallbackLng: "en",
  compatibilityJSON: "v4",
  interpolation: {
    escapeValue: false,
  },
} as any);

// Load saved language preference
AsyncStorage.getItem(LANGUAGE_KEY)
  .then((savedLang) => {
    if (savedLang) {
      i18n.changeLanguage(savedLang).catch(() => {});
    } else {
      // Try to detect device language
      const locale =
        Localization.getLocales && Localization.getLocales().length > 0
          ? Localization.getLocales()[0].languageCode || "en"
          : "en";
      if (resources[locale as keyof typeof resources]) {
        i18n.changeLanguage(locale).catch(() => {});
      }
    }
  })
  .catch(() => {});

export const changeLanguage = async (lang: string) => {
  await AsyncStorage.setItem(LANGUAGE_KEY, lang);
  i18n.changeLanguage(lang);
};

export default i18n;
