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
  Modal,
  ScrollView,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { authService } from "../services/auth.service";
import { userService } from "../services/user.service";
import { friendService } from "../services/friend.service";
import { groupService } from "../services/group.service";
import { User } from "../types";
import {
  X,
  UserPlus,
  Users,
  Search,
  Trash2,
  User as UserIcon,
  ArrowLeft,
} from "lucide-react-native";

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

type GroupType = "self" | "friends" | null;

export default function AddFriendScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const [groupType, setGroupType] = useState<GroupType>(null);
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [friends, setFriends] = useState<User[]>([]);
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoadingFriends, setIsLoadingFriends] = useState(true);
  const [showGroupNameModal, setShowGroupNameModal] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);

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
      // Reload friends list
      await loadFriends(currentUserId);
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

  const handleSelectGroupType = async (type: "self" | "friends") => {
    if (!currentUserId) return;

    if (type === "self") {
      try {
        setIsCreatingGroup(true);
        const youGroup = await groupService.getOrCreateYouGroup(currentUserId);
        (navigation as any).navigate("GroupDetail", { groupId: youGroup.id });
      } catch (error: any) {
        Alert.alert(t("error"), error.message || t("tryAgain"));
      } finally {
        setIsCreatingGroup(false);
      }
    } else {
      setGroupType("friends");
      await loadFriends(currentUserId);
    }
  };

  const handleToggleFriendSelection = (friendId: string) => {
    setSelectedFriends((prev) =>
      prev.includes(friendId)
        ? prev.filter((id) => id !== friendId)
        : [...prev, friendId]
    );
  };

  const handleContinueWithFriends = () => {
    if (selectedFriends.length === 0) {
      Alert.alert(t("error"), "Please select at least one friend");
      return;
    }
    setShowGroupNameModal(true);
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      Alert.alert(t("error"), t("enterGroupName"));
      return;
    }
    if (!currentUserId) return;

    try {
      setIsCreatingGroup(true);
      const group = await groupService.createGroup(
        groupName.trim(),
        selectedFriends
      );
      setShowGroupNameModal(false);
      setGroupName("");
      setSelectedFriends([]);
      (navigation as any).navigate("GroupDetail", { groupId: group.id });
    } catch (error: any) {
      Alert.alert(t("error"), error.message || t("tryAgain"));
    } finally {
      setIsCreatingGroup(false);
    }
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

  // Show group type selection screen first
  if (groupType === null) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityLabel={t("back")}
            style={styles.backButton}
          >
            <ArrowLeft size={20} color="#333" />
          </TouchableOpacity>
          <Text style={styles.title}>{t("selectType")}</Text>
          <View style={{ width: 32 }} />
        </View>

        <ScrollView style={styles.selectionContainer}>
          <View style={styles.selectionContent}>
            <TouchableOpacity
              style={styles.typeCard}
              onPress={() => handleSelectGroupType("self")}
              disabled={isCreatingGroup}
            >
              <View style={styles.typeIconContainer}>
                {isCreatingGroup ? (
                  <ActivityIndicator size="small" color="#4CAF50" />
                ) : (
                  <UserIcon size={32} color="#4CAF50" />
                )}
              </View>
              <Text style={styles.typeTitle}>{t("self")}</Text>
              <Text style={styles.typeDescription}>{t("selfDescription")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.typeCard}
              onPress={() => handleSelectGroupType("friends")}
              disabled={isCreatingGroup}
            >
              <View style={styles.typeIconContainer}>
                <Users size={32} color="#4CAF50" />
              </View>
              <Text style={styles.typeTitle}>{t("friends")}</Text>
              <Text style={styles.typeDescription}>
                {t("friendsDescription")}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // Show friends selection screen
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (showGroupNameModal) {
              setShowGroupNameModal(false);
            } else {
              setGroupType(null);
              setSelectedFriends([]);
            }
          }}
          accessibilityLabel={t("back")}
          style={styles.backButton}
        >
          <ArrowLeft size={20} color="#333" />
        </TouchableOpacity>
        <Text style={styles.title}>{t("selectFriends")}</Text>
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

      <ScrollView style={styles.friendsContainer}>
        {searchResults.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Search size={18} color="#4CAF50" />
              <Text style={styles.sectionTitle}>{t("searchResults")}</Text>
            </View>
            <FlatList
              data={searchResults}
              scrollEnabled={false}
              renderItem={renderSearchResult}
              keyExtractor={(item) => item.id}
              ItemSeparatorComponent={() => <View style={styles.listDivider} />}
            />
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Users size={18} color="#4CAF50" />
            <Text style={styles.sectionTitle}>{t("yourFriends")}</Text>
            {selectedFriends.length > 0 && (
              <Text style={styles.selectedCount}>
                {selectedFriends.length} {t("selected")}
              </Text>
            )}
          </View>
          {isLoadingFriends ? (
            <ActivityIndicator color="#4CAF50" />
          ) : sortedFriends.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateTitle}>{t("noFriendsYet")}</Text>
              <Text style={styles.emptyStateSubtitle}>
                {t("addFriendsHint")}
              </Text>
            </View>
          ) : (
            <FlatList
              data={sortedFriends}
              scrollEnabled={false}
              renderItem={({ item }) => {
                const isSelected = selectedFriends.includes(item.id);
                return (
                  <TouchableOpacity
                    style={[
                      styles.friendItem,
                      isSelected && styles.friendItemSelected,
                    ]}
                    onPress={() => handleToggleFriendSelection(item.id)}
                  >
                    <View style={styles.friendAvatar}>
                      <Text style={styles.friendAvatarText}>
                        {item.name ? item.name.charAt(0).toUpperCase() : "U"}
                      </Text>
                    </View>
                    <View style={styles.friendInfo}>
                      <Text style={styles.friendName}>
                        {item.name || "User"}
                      </Text>
                      {item.phone ? (
                        <Text style={styles.friendPhone}>{item.phone}</Text>
                      ) : null}
                    </View>
                    {isSelected && (
                      <View style={styles.selectedBadge}>
                        <Text style={styles.selectedBadgeText}>✓</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              }}
              keyExtractor={(item) => item.id}
              ItemSeparatorComponent={() => <View style={styles.listDivider} />}
            />
          )}
        </View>

        {selectedFriends.length > 0 && (
          <View style={styles.continueButtonContainer}>
            <TouchableOpacity
              style={styles.continueButton}
              onPress={handleContinueWithFriends}
            >
              <Text style={styles.continueButtonText}>
                {t("continue")} ({selectedFriends.length})
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Group Name Modal */}
      <Modal
        visible={showGroupNameModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGroupNameModal(false)}
        statusBarTranslucent
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowGroupNameModal(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.modalContent}
          >
            <Text style={styles.modalTitle}>{t("enterGroupName")}</Text>
            <TextInput
              style={styles.modalInput}
              placeholder={t("groupName")}
              value={groupName}
              onChangeText={setGroupName}
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowGroupNameModal(false);
                  setGroupName("");
                }}
                disabled={isCreatingGroup}
              >
                <Text style={styles.modalCancelButtonText}>{t("cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalConfirmButton,
                  isCreatingGroup && styles.modalConfirmButtonDisabled,
                ]}
                onPress={handleCreateGroup}
                disabled={isCreatingGroup}
              >
                {isCreatingGroup ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalConfirmButtonText}>
                    {t("createGroup")}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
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
  backButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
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
  selectionContainer: {
    flex: 1,
  },
  selectionContent: {
    padding: 20,
    gap: 16,
  },
  typeCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#e0e0e0",
    minHeight: 180,
    justifyContent: "center",
  },
  typeIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#f0fdf4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  typeTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 8,
  },
  typeDescription: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  loadingIndicator: {
    marginTop: 12,
  },
  friendsContainer: {
    flex: 1,
  },
  friendItemSelected: {
    backgroundColor: "#f0fdf4",
    borderWidth: 2,
    borderColor: "#4CAF50",
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  selectedBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#4CAF50",
    alignItems: "center",
    justifyContent: "center",
  },
  selectedBadgeText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  selectedCount: {
    fontSize: 14,
    color: "#4CAF50",
    fontWeight: "600",
    marginLeft: "auto",
  },
  continueButtonContainer: {
    padding: 20,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  continueButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
  },
  continueButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    width: "85%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
  },
  modalCancelButton: {
    flex: 1,
    padding: 15,
    borderRadius: 12,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
  },
  modalCancelButtonText: {
    color: "#666",
    fontSize: 16,
    fontWeight: "600",
  },
  modalConfirmButton: {
    flex: 1,
    padding: 15,
    borderRadius: 12,
    backgroundColor: "#4CAF50",
    alignItems: "center",
  },
  modalConfirmButtonDisabled: {
    opacity: 0.6,
  },
  modalConfirmButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});
