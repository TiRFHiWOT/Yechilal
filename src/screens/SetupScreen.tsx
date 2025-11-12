import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Linking,
  TouchableOpacity,
} from "react-native";
import { useTranslation } from "react-i18next";

export default function SetupScreen() {
  const { t } = useTranslation();

  const openSupabase = () => {
    Linking.openURL("https://supabase.com");
  };

  const openSetupGuide = () => {
    // You could open a local file or documentation
    console.log("See SETUP.md for instructions");
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.icon}>⚠️</Text>
        <Text style={styles.title}>Supabase Configuration Required</Text>

        <View style={styles.section}>
          <Text style={styles.heading}>Step 1: Create Supabase Project</Text>
          <Text style={styles.description}>
            1. Go to supabase.com and sign up/login
          </Text>
          <Text style={styles.description}>2. Create a new project</Text>
          <Text style={styles.description}>
            3. Wait for the database to finish provisioning
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>Step 2: Get API Credentials</Text>
          <Text style={styles.description}>
            1. Go to Settings → API in your Supabase project
          </Text>
          <Text style={styles.description}>2. Copy the "Project URL"</Text>
          <Text style={styles.description}>3. Copy the "anon/public" key</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>Step 3: Configure the App</Text>
          <Text style={styles.description}>1. Open src/config/supabase.ts</Text>
          <Text style={styles.description}>
            2. Replace YOUR_SUPABASE_URL with your Project URL
          </Text>
          <Text style={styles.description}>
            3. Replace YOUR_SUPABASE_ANON_KEY with your anon key
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>Step 4: Set Up Database</Text>
          <Text style={styles.description}>
            1. Go to SQL Editor in Supabase
          </Text>
          <Text style={styles.description}>
            2. Run the SQL from database/schema.sql
          </Text>
          <Text style={styles.description}>
            3. Restart the app (press R, R in the Expo app)
          </Text>
        </View>

        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.button} onPress={openSupabase}>
            <Text style={styles.buttonText}>Open Supabase</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={openSetupGuide}
          >
            <Text style={styles.secondaryButtonText}>
              View Full Setup Guide
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.note}>
          <Text style={styles.noteTitle}>📝 Note:</Text>
          <Text style={styles.noteText}>
            After configuring, you'll need to restart the Expo app. Press R, R
            to reload or restart the Metro bundler.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  content: {
    padding: 20,
  },
  icon: {
    fontSize: 64,
    textAlign: "center",
    marginBottom: 20,
    marginTop: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    color: "#333",
    marginBottom: 30,
  },
  section: {
    marginBottom: 25,
    backgroundColor: "#f5f5f5",
    padding: 15,
    borderRadius: 8,
  },
  heading: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4CAF50",
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    color: "#666",
    marginBottom: 8,
    lineHeight: 20,
  },
  buttonContainer: {
    marginTop: 20,
    marginBottom: 20,
  },
  button: {
    backgroundColor: "#4CAF50",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 10,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  secondaryButton: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#4CAF50",
  },
  secondaryButtonText: {
    color: "#4CAF50",
    fontSize: 16,
    fontWeight: "bold",
  },
  note: {
    backgroundColor: "#fff3cd",
    padding: 15,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#ffc107",
    marginTop: 10,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#856404",
    marginBottom: 8,
  },
  noteText: {
    fontSize: 14,
    color: "#856404",
    lineHeight: 20,
  },
});

