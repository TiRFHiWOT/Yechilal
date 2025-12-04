import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { authService } from "../services/auth.service";
import { userService } from "../services/user.service";
import { friendService } from "../services/friend.service";
import { User } from "../types";
import { X, UserPlus, Users, Search, Trash2 } from "lucide-react-native";

interface FriendListItemProps {
  user: User;
  onRemove: (user: User) => void;
}

const FriendListItem = ({ user, onRemove }: FriendListItemProps) => {
  return (
    <View style={styles.friendItem}>
      <View style={styles.friendAvatar}>
        <Text style={styles.friendAvatarText}>
          {user.name ? user.name.charAt(0).toUpperCase() : "U"}
        </Text>
      </View>
      <View style={styles.friendInfo}>
        <Text style={styles.friendName}>{user.name || "User"}</Text>
        {user.phone ? (
          <Text style={styles.friendPhone}>{user.phone}</Text>
        ) : null}
      </View>
      <TouchableOpacity
        style={styles.friendActionButton}
        onPress={() => onRemove(user)}
      >
        <Trash2 size={18} color="#f44336" />
      </TouchableOpacity>
    </View>
  );
};

export default function AddFriendScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [friends, setFriends] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoadingFriends, setIsLoadingFriends] = useState(true);

  useEffect(() => {
    const init = async () => {
      const currentUser = await authService.getCurrentUser();
      if (!currentUser) {
        Alert.alert(t("error"), t("tryAgain"));
        navigation.goBack();
        return;
      }
      setCurrentUserId(currentUser.id);
      await loadFriends(currentUser.id);
    };

    init();
  }, []);

  const loadFriends = async (userId: string) => {
    try {
      setIsLoadingFriends(true);
      const ids = await friendService.getFriendIds(userId);
      setFriendIds(ids);
      if (ids.length === 0) {
        setFriends([]);
        return;
      }
      const friendPromises = ids.map((id) => userService.getUserById(id));
      const friendResults = await Promise.all(friendPromises);
      setFriends(friendResults.filter((user): user is User => user !== null));
    } catch (error) {
      console.warn("Failed to load friends", error);
      setFriends([]);
    } finally {
      setIsLoadingFriends(false);
    }
  };

  const handleSearch = async () => {
    if (!query.trim()) {
      Alert.alert(t("error"), t("searchByNameOrPhone"));
      return;
    }

    try {
      setIsSearching(true);
      const results = await userService.searchUsers(query.trim());
      const filtered = results.filter(
        (user) => user.id !== currentUserId && !friendIds.includes(user.id)
      );
      setSearchResults(filtered);
    } catch (error: any) {
      console.error("User search failed:", error);
      Alert.alert(t("error"), error.message || t("tryAgain"));
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddFriend = async (user: User) => {
    if (!currentUserId) return;
    try {
      await friendService.addFriend(currentUserId, user.id);
      Alert.alert(t("success"), t("friendAdded"));
      setFriendIds((prev) => [...prev, user.id]);
      setFriends((prev) => [...prev, user]);
      setSearchResults((prev) => prev.filter((item) => item.id !== user.id));
    } catch (error) {
      Alert.alert(t("error"), t("tryAgain"));
    }
  };

  const handleRemoveFriend = async (user: User) => {
    if (!currentUserId) return;
    await friendService.removeFriend(currentUserId, user.id);
    setFriendIds((prev) => prev.filter((id) => id !== user.id));
    setFriends((prev) => prev.filter((item) => item.id !== user.id));
  };

  const sortedFriends = useMemo(
    () =>
      [...friends].sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", undefined, {
          sensitivity: "base",
        })
      ),
    [friends]
  );

  const renderSearchResult = ({ item }: { item: User }) => (
    <View style={styles.resultItem}>
      <View style={styles.resultInfo}>
        <Text style={styles.resultName}>{item.name}</Text>
        {item.phone ? (
          <Text style={styles.resultPhone}>{item.phone}</Text>
        ) : null}
      </View>
      <TouchableOpacity
        style={styles.resultActionButton}
        onPress={() => handleAddFriend(item)}
      >
        <UserPlus size={18} color="#fff" />
        <Text style={styles.resultActionText}>{t("addFriend")}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          accessibilityLabel={t("close")}
          style={styles.closeButton}
        >
          <X size={18} color="#333" />
        </TouchableOpacity>
        <Text style={styles.title}>{t("addFriend")}</Text>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <Search size={18} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder={t("searchByNameOrPhone")}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
          />
        </View>
        <TouchableOpacity
          style={styles.searchButton}
          onPress={handleSearch}
          disabled={isSearching}
        >
          {isSearching ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.searchButtonText}>
              {t("searchUsersButton")}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Users size={18} color="#4CAF50" />
          <Text style={styles.sectionTitle}>{t("yourFriends")}</Text>
        </View>
        {isLoadingFriends ? (
          <ActivityIndicator color="#4CAF50" />
        ) : sortedFriends.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateTitle}>{t("noFriendsYet")}</Text>
            <Text style={styles.emptyStateSubtitle}>{t("addFriendsHint")}</Text>
          </View>
        ) : (
          <FlatList
            data={sortedFriends}
            renderItem={({ item }) => (
              <FriendListItem user={item} onRemove={handleRemoveFriend} />
            )}
            keyExtractor={(item) => item.id}
            ItemSeparatorComponent={() => <View style={styles.listDivider} />}
          />
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Search size={18} color="#4CAF50" />
          <Text style={styles.sectionTitle}>{t("searchResults")}</Text>
        </View>
        {isSearching ? (
          <ActivityIndicator color="#4CAF50" />
        ) : searchResults.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateTitle}>{t("noSearchResults")}</Text>
            <Text style={styles.emptyStateSubtitle}>{t("searchHint")}</Text>
          </View>
        ) : (
          <FlatList
            data={searchResults}
            renderItem={renderSearchResult}
            keyExtractor={(item) => item.id}
            ItemSeparatorComponent={() => <View style={styles.listDivider} />}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  searchContainer: {
    padding: 20,
    gap: 12,
    backgroundColor: "#fff",
  },
  searchInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f7f7f7",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: "#333",
  },
  searchButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  searchButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  section: {
    flex: 1,
    marginTop: 12,
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  emptyState: {
    paddingVertical: 20,
    alignItems: "center",
    gap: 6,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#666",
  },
  emptyStateSubtitle: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  friendItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  friendAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#e8f5e9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  friendAvatarText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4CAF50",
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  friendPhone: {
    fontSize: 13,
    color: "#666",
    marginTop: 2,
  },
  friendActionButton: {
    padding: 8,
  },
  listDivider: {
    height: 1,
    backgroundColor: "#f0f0f0",
  },
  resultItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  resultInfo: {
    flex: 1,
    gap: 2,
  },
  resultName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  resultPhone: {
    fontSize: 13,
    color: "#666",
  },
  resultActionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#4CAF50",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  resultActionText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
});
