import AsyncStorage from "@react-native-async-storage/async-storage";

const FRIENDS_KEY_PREFIX = "@yechilal_friend_list_";

const buildKey = (userId: string) => `${FRIENDS_KEY_PREFIX}${userId}`;

const readFriendIds = async (userId: string): Promise<string[]> => {
  try {
    const stored = await AsyncStorage.getItem(buildKey(userId));
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed?.friendIds)) {
      return parsed.friendIds as string[];
    }
    return [];
  } catch (error) {
    console.warn("Failed to read friends from storage", error);
    return [];
  }
};

const writeFriendIds = async (userId: string, friendIds: string[]) => {
  try {
    await AsyncStorage.setItem(
      buildKey(userId),
      JSON.stringify({
        friendIds: Array.from(new Set(friendIds)),
        updatedAt: Date.now(),
      })
    );
  } catch (error) {
    console.warn("Failed to persist friends to storage", error);
  }
};

export const friendService = {
  async getFriendIds(userId: string): Promise<string[]> {
    return readFriendIds(userId);
  },

  async addFriend(userId: string, friendId: string) {
    if (userId === friendId) return;
    const existing = await readFriendIds(userId);
    if (existing.includes(friendId)) return;
    existing.push(friendId);
    await writeFriendIds(userId, existing);
  },

  async removeFriend(userId: string, friendId: string) {
    const existing = await readFriendIds(userId);
    const updated = existing.filter((id) => id !== friendId);
    await writeFriendIds(userId, updated);
  },

  async clearFriends(userId: string) {
    try {
      await AsyncStorage.removeItem(buildKey(userId));
    } catch (error) {
      console.warn("Failed to clear friends from storage", error);
    }
  },
};
