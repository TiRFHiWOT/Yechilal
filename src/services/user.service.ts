import { supabase } from "../config/supabase";
import { User } from "../types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { mapUserFromDb } from "../utils/db-mapper";

const USERS_CACHE_KEY = "@yechilal_users_cache";

export const userService = {
  async getUserById(userId: string): Promise<User | null> {
    // Try cache first
    const cacheKey = `${USERS_CACHE_KEY}_${userId}`;
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.timestamp < 3600000) {
        // Cache for 1 hour
        return parsed.data;
      }
    }

    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) throw error;

    // Map from snake_case to camelCase
    const mappedData = data ? mapUserFromDb(data) : null;

    // Cache the result
    if (mappedData) {
      await AsyncStorage.setItem(
        cacheKey,
        JSON.stringify({
          data: mappedData,
          timestamp: Date.now(),
        })
      );
    }

    return mappedData;
  },

  async getUserByPhone(phone: string): Promise<User | null> {
    // Normalize phone number to digits only for flexible matching
    let phoneDigits = phone.replace(/[^0-9]/g, "");

    // If starts with 0, convert to 251 format for matching
    if (phoneDigits.startsWith("0")) {
      phoneDigits = "251" + phoneDigits.substring(1);
    }
    // If doesn't start with 251, prepend it
    else if (!phoneDigits.startsWith("251")) {
      phoneDigits = "251" + phoneDigits;
    }

    // Get all users and match by phone digits (handles +251, 251, 0 formats)
    const { data: allUsers, error } = await supabase.from("users").select("*");

    if (error) throw error;

    // Find user by matching phone digits
    const matchingUser = allUsers?.find((u: any) => {
      if (!u.phone) return false;
      let storedDigits = u.phone.replace(/[^0-9]/g, "");

      // Normalize stored phone to 251 format for comparison
      if (storedDigits.startsWith("0")) {
        storedDigits = "251" + storedDigits.substring(1);
      } else if (!storedDigits.startsWith("251")) {
        storedDigits = "251" + storedDigits;
      }

      return storedDigits === phoneDigits;
    });

    return matchingUser ? mapUserFromDb(matchingUser) : null;
  },

  async searchUsers(query: string): Promise<User[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const sanitized = trimmed.replace(/[%_]/g, "\\$&");
    const digits = trimmed.replace(/[^0-9]/g, "");
    const normalizedDigits = digits
      ? digits.startsWith("251")
        ? digits
        : digits.startsWith("0")
        ? `251${digits.substring(1)}`
        : `251${digits}`
      : "";

    const orFilters = [
      `name.ilike.%${sanitized}%`,
      normalizedDigits
        ? `phone.ilike.%${normalizedDigits}%`
        : `phone.ilike.%${sanitized}%`,
    ].join(",");

    const { data, error } = await supabase
      .from("users")
      .select("*")
      .or(orFilters)
      .limit(20);

    if (error) throw error;
    return (data || []).map(mapUserFromDb);
  },

  async getUserByEmail(email: string): Promise<User | null> {
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .single();

    if (error) throw error;
    return data ? mapUserFromDb(data) : null;
  },

  async updateUser(userId: string, updates: Partial<User>) {
    const payload: Record<string, any> = { ...updates };
    if (typeof updates.profileImage !== "undefined") {
      payload.profile_image = updates.profileImage;
      delete payload.profileImage;
    }

    const { data, error } = await supabase
      .from("users")
      .update(payload)
      .eq("id", userId)
      .select()
      .single();

    if (error) throw error;
    await this.invalidateCache();
    return data ? mapUserFromDb(data) : null;
  },

  async invalidateCache() {
    const keys = await AsyncStorage.getAllKeys();
    const userKeys = keys.filter((key) => key.startsWith(USERS_CACHE_KEY));
    await AsyncStorage.multiRemove(userKeys);
  },
};
