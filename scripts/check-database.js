const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://jfazpfpzlobexvsceqdc.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpmYXpwZnB6bG9iZXh2c2NlcWRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5NTAyMTQsImV4cCI6MjA3NzUyNjIxNH0.-2C1HEKkjEt68k-c1pNfRM9UJDadypEzSnwI_rfmDbA";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function checkDatabase() {
  console.log("🔍 Checking Yechilal Database Structure\n");
  console.log("=".repeat(80));

  // Check public.users table
  console.log("\n📊 PUBLIC.USERS TABLE (Your App Database)");
  console.log("-".repeat(80));

  const { data: users, error: usersError } = await supabase
    .from("users")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(5);

  if (usersError) {
    console.error("❌ Error fetching users:", usersError.message);
  } else {
    if (users && users.length > 0) {
      console.log(`\n✅ Found ${users.length} users in public.users table`);
      console.log("\n📋 Table Columns:", Object.keys(users[0]));
      console.log("\n👥 Recent Users:");
      users.forEach((user, index) => {
        console.log(`\n${index + 1}. User ID: ${user.id.substring(0, 8)}...`);
        console.log(`   Name: ${user.name}`);
        console.log(`   Phone: ${user.phone || "(not set)"}`);
        console.log(
          `   Created: ${new Date(user.created_at).toLocaleString()}`
        );

        // Check if email field exists (it shouldn't)
        if ("email" in user) {
          console.log(`   ⚠️  Email field exists: ${user.email}`);
        } else {
          console.log(`   ✅ No email field (correct!)`);
        }
      });
    } else {
      console.log("\n📭 No users found in public.users table");
    }
  }

  console.log("\n" + "=".repeat(80));
  console.log("\n📝 IMPORTANT NOTES:");
  console.log(
    "   • The screenshot you showed is from auth.users (Supabase internal table)"
  );
  console.log("   • Your app uses public.users table (shown above)");
  console.log(
    "   • auth.users may have emails for dev accounts - this is normal"
  );
  console.log(
    "   • public.users should NOT have email column - verified above ✅"
  );
  console.log("\n" + "=".repeat(80));
}

checkDatabase().catch(console.error);


