const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://jfazpfpzlobexvsceqdc.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpmYXpwZnB6bG9iZXh2c2NlcWRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5NTAyMTQsImV4cCI6MjA3NzUyNjIxNH0.-2C1HEKkjEt68k-c1pNfRM9UJDadypEzSnwI_rfmDbA";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function checkAuthUsers() {
  console.log("🔍 Checking Auth System\n");
  console.log("=".repeat(80));

  // Get current authenticated user
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    console.log("⚠️  Not authenticated. Please sign in first.");
    console.log(
      "\nℹ️  This script can only check the currently logged-in user."
    );
    console.log(
      "   The anon key doesn't have permission to query auth.users directly."
    );
  } else if (user) {
    console.log("\n✅ Current User (from auth.users):");
    console.log("-".repeat(80));
    console.log(`ID: ${user.id}`);
    console.log(`Email: ${user.email || "(not set)"}`);
    console.log(`Phone: ${user.phone || "(not set)"}`);
    console.log(`Provider: ${user.app_metadata?.provider || "unknown"}`);
    console.log(`\nUser Metadata (raw_user_meta_data):`);
    console.log(JSON.stringify(user.user_metadata, null, 2));

    // Check public.users table
    const { data: publicUser, error: publicError } = await supabase
      .from("users")
      .select("*")
      .eq("id", user.id)
      .single();

    if (publicError) {
      console.log(
        "\n⚠️  Error fetching from public.users:",
        publicError.message
      );
    } else {
      console.log(`\n✅ Public User Record:`);
      console.log("-".repeat(80));
      console.log(JSON.stringify(publicUser, null, 2));
    }
  } else {
    console.log("⚠️  No user session found.");
  }

  console.log("\n" + "=".repeat(80));
  console.log("\n📝 EXPLANATION:");
  console.log(
    "   • auth.users.phone: Only populated with real phone authentication"
  );
  console.log(
    "   • auth.users.raw_user_meta_data.phone: Stores phone for dev accounts"
  );
  console.log(
    "   • public.users.phone: Your app's phone storage (always used)"
  );
  console.log("\n" + "=".repeat(80));
}

checkAuthUsers().catch(console.error);


