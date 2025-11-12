/**
 * Helper script to check if phone authentication is configured
 * Run with: node scripts/check-phone-auth.js
 */

const SUPABASE_URL = "https://jfazpfpzlobexvsceqdc.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpmYXpwZnB6bG9iZXh2c2NlcWRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5NTAyMTQsImV4cCI6MjA3NzUyNjIxNH0.-2C1HEKkjEt68k-c1pNfRM9UJDadypEzSnwI_rfmDbA";

async function checkPhoneAuth() {
  console.log("🔍 Checking phone authentication configuration...\n");

  try {
    // Try to send an OTP to a test number
    const testPhone = "+251911111111"; // Test number

    const response = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        phone: testPhone,
      }),
    });

    const data = await response.json();

    if (response.ok) {
      console.log("✅ Phone authentication is configured!");
      console.log("📱 You can now use phone authentication in your app.\n");
      return true;
    } else {
      console.log("❌ Phone authentication is NOT configured properly.");
      console.log(
        "Error:",
        data.message || data.error_description || "Unknown error"
      );
      console.log("\n📋 Please follow the setup guide:");
      console.log("   1. Open SETUP_PHONE_AUTH.md");
      console.log("   2. Configure Twilio in Supabase dashboard\n");
      return false;
    }
  } catch (error) {
    console.log("❌ Error checking phone authentication:", error.message);
    console.log("\n📋 Please check:");
    console.log("   1. Supabase URL and key are correct");
    console.log("   2. You have internet connection");
    console.log("   3. Follow SETUP_PHONE_AUTH.md for configuration\n");
    return false;
  }
}

// Run the check
checkPhoneAuth().then((configured) => {
  process.exit(configured ? 0 : 1);
});



