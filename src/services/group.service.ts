import { supabase } from "../config/supabase";
import { Group } from "../types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { mapGroupFromDb } from "../utils/db-mapper";

const GROUPS_CACHE_KEY = "@yechilal_groups_cache";

export const groupService = {
  async createGroup(name: string, memberIds: string[]): Promise<Group> {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) throw new Error("User not authenticated");

    const { data, error } = await supabase
      .from("groups")
      .insert([{ name, members: [user.id, ...memberIds] }])
      .select()
      .single();

    if (error) throw error;
    await this.invalidateCache();
    return mapGroupFromDb(data);
  },

  async getUserGroups(): Promise<Group[]> {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) throw new Error("User not authenticated");

    // Try cache first
    const cached = await AsyncStorage.getItem(GROUPS_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.timestamp < 60000) {
        // Cache for 1 minute
        return parsed.data;
      }
    }

    const { data, error } = await supabase
      .from("groups")
      .select("*")
      .contains("members", [user.id]);

    if (error) throw error;

    // Map from snake_case to camelCase
    const mappedData = (data || []).map(mapGroupFromDb);

    // Cache the result
    await AsyncStorage.setItem(
      GROUPS_CACHE_KEY,
      JSON.stringify({
        data: mappedData,
        timestamp: Date.now(),
      })
    );

    return mappedData;
  },

  async getGroupById(groupId: string): Promise<Group | null> {
    const { data, error } = await supabase
      .from("groups")
      .select("*")
      .eq("id", groupId)
      .single();

    if (error) throw error;
    return data ? mapGroupFromDb(data) : null;
  },

  async addMemberToGroup(groupId: string, userId: string) {
    const group = await this.getGroupById(groupId);
    if (!group) throw new Error("Group not found");

    const updatedMembers = [...group.members, userId];
    const { data, error } = await supabase
      .from("groups")
      .update({ members: updatedMembers })
      .eq("id", groupId)
      .select()
      .single();

    if (error) throw error;
    await this.invalidateCache();
    return mapGroupFromDb(data);
  },

  async updateGroup(
    groupId: string,
    updates: { name?: string; members?: string[] }
  ): Promise<Group> {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) throw new Error("User not authenticated");

    // Verify user is a member of the group
    const group = await this.getGroupById(groupId);
    if (!group) throw new Error("Group not found");
    if (!group.members.includes(user.id)) {
      throw new Error("You are not a member of this group");
    }

    const { data, error } = await supabase
      .from("groups")
      .update(updates)
      .eq("id", groupId)
      .select()
      .single();

    if (error) throw error;
    await this.invalidateCache();
    return mapGroupFromDb(data);
  },

  async updateGroupName(groupId: string, newName: string): Promise<Group> {
    return this.updateGroup(groupId, { name: newName });
  },

  async deleteGroup(groupId: string): Promise<void> {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) throw new Error("User not authenticated");

    // Verify user is a member of the group
    const group = await this.getGroupById(groupId);
    if (!group) throw new Error("Group not found");
    if (!group.members.includes(user.id)) {
      throw new Error("You are not a member of this group");
    }

    // Delete the group (expenses will be cascade deleted due to foreign key)
    const { error } = await supabase.from("groups").delete().eq("id", groupId);

    if (error) throw error;
    await this.invalidateCache();
  },

  async invalidateCache() {
    await AsyncStorage.removeItem(GROUPS_CACHE_KEY);
  },

  async getYouGroup(userId: string): Promise<Group | null> {
    const { data, error } = await supabase
      .from("groups")
      .select("*")
      .eq("name", "You")
      .contains("members", [userId])
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        // No rows returned
        return null;
      }
      throw error;
    }
    return data ? mapGroupFromDb(data) : null;
  },

  async getOrCreateYouGroup(userId: string): Promise<Group> {
    // First, try to find existing "You" group
    const existingGroup = await this.getYouGroup(userId);
    if (existingGroup) {
      return existingGroup;
    }

    // If not found, create it
    const { data, error } = await supabase
      .from("groups")
      .insert([{ name: "You", members: [userId] }])
      .select()
      .single();

    if (error) throw error;
    await this.invalidateCache();
    return mapGroupFromDb(data);
  },
};
