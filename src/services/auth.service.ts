import { supabase } from "../config/supabase";
import Toast from "react-native-toast-message";

// Development bypass: enabled by default in __DEV__ unless explicitly disabled
const PHONE_AUTH_DEV_BYPASS =
  process.env.PHONE_AUTH_DEV_BYPASS === "true" ||
  process.env.EXPO_PUBLIC_PHONE_AUTH_DEV_BYPASS === "true" ||
  (__DEV__ &&
    process.env.PHONE_AUTH_DEV_BYPASS !== "false" &&
    process.env.EXPO_PUBLIC_PHONE_AUTH_DEV_BYPASS !== "false");
// Test OTP code for development (use this to verify)
const DEV_OTP_CODE = "123456";

// Store OTPs in development mode (in production, use real SMS)
const devOTPStore: { [phone: string]: string } = {};

const DEV_EMAIL_DOMAIN = "dev.yechilal.test";

const getDevEmailForPhone = (phoneDigits: string) => {
  const base36 = Number(phoneDigits).toString(36);
  return `user-${base36}@${DEV_EMAIL_DOMAIN}`;
};

type ProfilePayload = {
  name?: string;
  phone?: string;
};

const updateAuthProfile = async (metadata: ProfilePayload) => {
  try {
    // Store phone in user metadata (visible in auth.users.raw_user_meta_data)
    const { data, error } = await supabase.auth.updateUser({
      data: {
        name: metadata.name,
        phone: metadata.phone,
      },
    });

    if (error) {
      console.error("❌ Error updating user metadata:", error);
    } else {
      console.log("✅ Auth metadata updated:", {
        name: metadata.name,
        phone: metadata.phone,
      });
    }

    return data;
  } catch (err) {
    console.error("❌ Unexpected error updating auth profile:", err);
    return null;
  }
};

// Helper to update existing profile row without triggering RLS insert violations
const saveUserProfile = async (userId: string, payload: ProfilePayload) => {
  const cleanedPayload = Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined)
  );

  // Try update first (row is usually created by Supabase auth trigger)
  const { data: updateData, error: updateError } = await supabase
    .from("users")
    .update(cleanedPayload)
    .eq("id", userId)
    .select()
    .maybeSingle();

  if (updateError) {
    console.error("❌ Error updating user profile:", updateError);
    return null;
  }

  if (updateData) {
    return updateData;
  }

  // If no row existed, attempt insert (may be blocked by RLS policies)
  const { data: insertData, error: insertError } = await supabase
    .from("users")
    .insert({ id: userId, ...cleanedPayload })
    .select()
    .maybeSingle();

  if (insertError) {
    if (insertError.code === "42501") {
      console.warn(
        "⚠️ Unable to insert user profile due to RLS policy. Ensure an insert policy exists for table `users`."
      );
      return null;
    }

    console.error("❌ Error inserting user profile:", insertError);
    return null;
  }

  return insertData;
};

// Helper function to format phone number with country code
const formatPhoneNumber = (phone: string): string => {
  // Remove any spaces, dashes, or parentheses
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");

  // If it doesn't start with +, assume it's Ethiopian and add +251
  if (!cleaned.startsWith("+")) {
    // If it starts with 0, replace with +251
    if (cleaned.startsWith("0")) {
      cleaned = "+251" + cleaned.substring(1);
    } else if (cleaned.startsWith("251")) {
      cleaned = "+" + cleaned;
    } else {
      // Assume it's a 9-digit Ethiopian number
      cleaned = "+251" + cleaned;
    }
  }

  return cleaned;
};

export const authService = {
  // Login with phone number (no OTP needed)
  async loginWithPhone(phone: string) {
    const formattedPhone = formatPhoneNumber(phone);
    const phoneDigits = formattedPhone.replace(/[^0-9]/g, "");

    // Development bypass: use email auth as workaround
    if (PHONE_AUTH_DEV_BYPASS) {
      console.log("🔧 DEV MODE: Logging in with phone");
      console.log("📱 Phone input:", phone);
      console.log("📱 Formatted phone:", formattedPhone);
      console.log("📱 Phone digits:", phoneDigits);

      // Get all users and match by phone digits (flexible format matching)
      const { data: allUsers, error: usersError } = await supabase
        .from("users")
        .select("id, phone");

      if (usersError) {
        console.error("Error fetching users:", usersError);
      }

      console.log("🔍 All users in DB:", allUsers);

      // Find user by matching phone digits (handles +251, 251, 0 formats)
      const matchingUser = allUsers?.find((u: any) => {
        if (!u.phone) return false;
        const storedDigits = u.phone.replace(/[^0-9]/g, "");
        console.log("🔍 Comparing:", {
          stored: u.phone,
          storedDigits,
          searchDigits: phoneDigits,
          match: storedDigits === phoneDigits,
        });
        return storedDigits === phoneDigits;
      });

      console.log("🔍 Matching user:", matchingUser);

      if (!matchingUser) {
        throw new Error("Phone number not registered. Please sign up first.");
      }

      const devEmail = getDevEmailForPhone(phoneDigits);
      const devPassword = "dev123456";

      // Sign in with email (dev workaround)
      const { data: signInData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: devEmail,
          password: devPassword,
        });

      if (signInError || !signInData) {
        throw new Error("Failed to sign in. Please try again.");
      }

      return signInData;
    }

    // Production mode: check if phone exists (flexible format matching)
    const { data: allUsers } = await supabase.from("users").select("id, phone");

    const matchingUser = allUsers?.find((u: any) => {
      if (!u.phone) return false;
      const storedDigits = u.phone.replace(/[^0-9]/g, "");
      return storedDigits === phoneDigits;
    });

    if (!matchingUser) {
      throw new Error("Phone number not registered. Please sign up first.");
    }

    // Production mode: use phone auth (would need SMS provider)
    // For now, throw error since phone auth requires SMS
    throw new Error(
      "Phone login requires SMS provider. Please configure one in Supabase."
    );
  },

  // Send OTP to phone number (for signup only)
  async sendOTP(phone: string) {
    const formattedPhone = formatPhoneNumber(phone);

    // Check if phone already exists (user already signed up)
    const { data: existingUser } = await supabase
      .from("users")
      .select("phone")
      .eq("phone", formattedPhone)
      .single();

    if (existingUser) {
      throw new Error(
        "Phone number already registered. Please sign in instead."
      );
    }

    // Development bypass: bypass real SMS
    if (PHONE_AUTH_DEV_BYPASS) {
      console.log("🔧 DEV MODE: OTP bypass enabled");
      console.log("📱 Phone:", formattedPhone);
      console.log("🔑 OTP Code:", DEV_OTP_CODE);

      // Store OTP for this phone number
      devOTPStore[formattedPhone] = DEV_OTP_CODE;

      // Return success without calling Supabase (for dev mode)
      return { message: "OTP sent (DEV MODE)" };
    }

    // Production mode: use real Supabase SMS
    const { data, error } = await supabase.auth.signInWithOtp({
      phone: formattedPhone,
      options: {
        channel: "sms",
      },
    });
    if (error) {
      // Provide more helpful error messages
      if (
        error.message?.includes("unsupported phone provider") ||
        error.message?.includes("phone provider") ||
        error.code === "sms_provider_not_configured"
      ) {
        throw new Error(
          "SMS provider not configured. Please configure Twilio or another SMS provider in your Supabase dashboard. " +
            "For testing, you can use Supabase's test phone numbers or configure a development SMS provider."
        );
      }
      throw error;
    }
    return data;
  },

  // Verify OTP code (for signup only)
  async verifyOTP(phone: string, token: string) {
    const formattedPhone = formatPhoneNumber(phone);

    // Check if phone already exists (shouldn't happen if signup flow is correct)
    const { data: existingUser } = await supabase
      .from("users")
      .select("phone")
      .eq("phone", formattedPhone)
      .single();

    if (existingUser) {
      throw new Error(
        "Phone number already registered. Please sign in instead."
      );
    }

    // Development bypass: bypass real verification
    if (PHONE_AUTH_DEV_BYPASS) {
      console.log("🔧 DEV MODE: Verifying OTP for signup");
      console.log("📱 Phone:", formattedPhone);
      console.log("🔑 Entered OTP:", token);
      console.log("✅ Expected OTP:", DEV_OTP_CODE);

      // Check if OTP matches
      if (token === DEV_OTP_CODE || devOTPStore[formattedPhone] === token) {
        console.log("✅ OTP verified successfully (DEV MODE)");

        // In dev mode, create new user using email auth as workaround
        const phoneDigits = formattedPhone.replace(/[^0-9]/g, "");
        const devEmail = getDevEmailForPhone(phoneDigits);
        const devPassword = "dev123456";

        try {
          // Create new user (signup)
          const { data: signUpData, error: signUpError } =
            await supabase.auth.signUp({
              email: devEmail,
              password: devPassword,
              options: {
                data: {
                  phone: formattedPhone,
                  name: "Dev User",
                },
              },
            });

          if (signUpData && !signUpError && signUpData.user) {
            console.log("✅ DEV MODE: Created new dev account");
            console.log("📱 Phone to save:", formattedPhone);

            await updateAuthProfile({
              name: "Dev User",
              phone: formattedPhone,
            });

            // Wait a moment for the trigger to run (if it exists)
            await new Promise((resolve) => setTimeout(resolve, 1000));

            // Create user profile in public.users table
            // Always use upsert to ensure phone number is saved
            const profileData = await saveUserProfile(signUpData.user.id, {
              name: "Dev User",
              phone: formattedPhone,
            });

            if (profileData) {
              console.log("✅ User profile created:", profileData);
              console.log("📱 Phone saved:", profileData?.phone);
            }

            return signUpData;
          }

          throw signUpError || new Error("Failed to create user in dev mode");
        } catch (err: any) {
          throw new Error(
            err.message ||
              "Failed in dev mode. Enable email auth and disable email confirmation in Supabase."
          );
        }
      } else {
        throw new Error("Invalid OTP code");
      }
    }

    // Production mode: use real Supabase verification
    const { data, error } = await supabase.auth.verifyOtp({
      phone: formattedPhone,
      token,
      type: "sms",
    });
    if (error) throw error;
    return data;
  },

  // Sign up with phone (first time) - sends OTP
  async signUpWithPhone(phone: string, name: string) {
    const formattedPhone = formatPhoneNumber(phone);

    // Development bypass: bypass real SMS
    if (PHONE_AUTH_DEV_BYPASS) {
      console.log("🔧 DEV BYPASS: Signup OTP bypass enabled");
      console.log("📱 Phone:", formattedPhone);
      console.log("👤 Name:", name);
      console.log("🔑 OTP Code:", DEV_OTP_CODE);

      // Store OTP for this phone number
      devOTPStore[formattedPhone] = DEV_OTP_CODE;

      // In React Native, Alert will be shown in the screen component

      return { message: "OTP sent (DEV MODE)" };
    }

    // Production mode: use real Supabase SMS
    const { data, error } = await supabase.auth.signInWithOtp({
      phone: formattedPhone,
      options: {
        channel: "sms",
        data: {
          name,
        },
      },
    });
    if (error) {
      // Provide more helpful error messages
      if (
        error.message?.includes("unsupported phone provider") ||
        error.message?.includes("phone provider") ||
        error.code === "sms_provider_not_configured"
      ) {
        throw new Error(
          "SMS provider not configured. Please configure Twilio or another SMS provider in your Supabase dashboard. " +
            "For testing, you can use Supabase's test phone numbers or configure a development SMS provider."
        );
      }
      throw error;
    }
    return data;
  },

  // Verify OTP and create user profile if new user
  async verifyOTPAndCreateUser(phone: string, token: string, name: string) {
    const formattedPhone = formatPhoneNumber(phone);

    // Development bypass: use email auth as workaround
    if (PHONE_AUTH_DEV_BYPASS) {
      console.log("🔧 DEV BYPASS: Verifying OTP and creating user");
      console.log("📱 Phone:", formattedPhone);
      console.log("👤 Name:", name);
      console.log("🔑 Entered OTP:", token);

      // Check if OTP matches
      if (token === DEV_OTP_CODE || devOTPStore[formattedPhone] === token) {
        console.log("✅ OTP verified successfully (DEV MODE)");

        // In dev mode, use email auth as workaround
        const phoneDigits = formattedPhone.replace(/[^0-9]/g, "");
        const devEmail = getDevEmailForPhone(phoneDigits);
        const devPassword = "dev123456";

        try {
          // Try to sign in with email (if user exists)
          const { data: signInData, error: signInError } =
            await supabase.auth.signInWithPassword({
              email: devEmail,
              password: devPassword,
            });

          if (signInData && !signInError) {
            console.log("✅ DEV MODE: Signed in with existing dev account");
            await updateAuthProfile({ name, phone: formattedPhone });

            // Update user profile in public.users table
            await saveUserProfile(signInData.user.id, {
              name,
              phone: formattedPhone,
            });

            return signInData;
          }

          // If sign in fails, create new user
          const { data: signUpData, error: signUpError } =
            await supabase.auth.signUp({
              email: devEmail,
              password: devPassword,
              options: {
                data: {
                  phone: formattedPhone,
                  name,
                },
              },
            });

          if (signUpData && !signUpError && signUpData.user) {
            console.log("✅ DEV MODE: Created new dev account");
            console.log("📱 User ID:", signUpData.user.id);
            console.log("📱 Phone to save:", formattedPhone);
            console.log("👤 Name to save:", name);

            await updateAuthProfile({ name, phone: formattedPhone });

            // Wait a moment for the trigger to run (if it exists)
            await new Promise((resolve) => setTimeout(resolve, 1000));

            // Always use upsert to ensure phone number is saved
            // The trigger might have created the user, but without phone number
            const profileData = await saveUserProfile(signUpData.user.id, {
              name,
              phone: formattedPhone,
            });

            if (profileData) {
              console.log("✅ User profile created/updated:", profileData);
              console.log("📱 Phone saved:", profileData?.phone);
            }

            return signUpData;
          }

          throw (
            signUpError ||
            signInError ||
            new Error("Failed to create user in dev mode")
          );
        } catch (err: any) {
          throw new Error(
            err.message ||
              "Failed in dev mode. Enable email auth and disable email confirmation in Supabase."
          );
        }
      } else {
        throw new Error("Invalid OTP code");
      }
    }

    // Production mode: use real Supabase phone verification
    const { data, error } = await supabase.auth.verifyOtp({
      phone: formattedPhone,
      token,
      type: "sms",
    });

    if (error) throw error;

    // If user is new, update their metadata with name
    if (data.user) {
      await updateAuthProfile({ name, phone: formattedPhone });

      const profileData = await saveUserProfile(data.user.id, {
        name,
        phone: formattedPhone,
      });

      if (profileData) {
        console.log("✅ User profile created:", profileData);
      }
    }

    return data;
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  async getCurrentUser() {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
  },

  onAuthStateChange(callback: (user: any) => void) {
    return supabase.auth.onAuthStateChange((event, session) => {
      callback(session?.user ?? null);
    });
  },
};
