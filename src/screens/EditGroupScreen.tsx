import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useRoute, useNavigation } from "@react-navigation/native";
import { groupService } from "../services/group.service";

export default function EditGroupScreen() {
  const { t } = useTranslation();
  const route = useRoute();
  const navigation = useNavigation();
  const groupId = (route.params as any)?.groupId || "";
  const currentName = (route.params as any)?.groupName || "";

  const [groupName, setGroupName] = useState(currentName);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (currentName) {
      setGroupName(currentName);
    }
  }, [currentName]);

  const handleUpdate = async () => {
    if (!groupName.trim()) {
      Alert.alert(t("error"), t("enterGroupName"));
      return;
    }

    if (groupName.trim() === currentName) {
      Alert.alert(t("info"), t("noChangesMade"));
      return;
    }

    try {
      setIsLoading(true);
      await groupService.updateGroupName(groupId, groupName.trim());
      Alert.alert(t("success"), t("groupUpdated"));
      navigation.goBack();
    } catch (error: any) {
      Alert.alert(t("error"), error.message || t("tryAgain"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.form}>
        <Text style={styles.label}>{t("groupName")}</Text>
        <TextInput
          style={styles.input}
          placeholder={t("enterGroupName")}
          value={groupName}
          onChangeText={setGroupName}
          editable={!isLoading}
          autoFocus
        />

        <TouchableOpacity
          style={[
            styles.updateButton,
            isLoading && styles.updateButtonDisabled,
          ]}
          onPress={handleUpdate}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.updateButtonText}>{t("update")}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}
          disabled={isLoading}
        >
          <Text style={styles.cancelButtonText}>{t("cancel")}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  form: {
    padding: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  updateButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 8,
    padding: 15,
    alignItems: "center",
    marginTop: 20,
  },
  updateButtonDisabled: {
    opacity: 0.6,
  },
  updateButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  cancelButton: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 15,
    alignItems: "center",
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  cancelButtonText: {
    color: "#666",
    fontSize: 16,
  },
});



