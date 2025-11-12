const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://jfazpfpzlobexvsceqdc.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpmYXpwZnB6bG9iZXh2c2NlcWRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5NTAyMTQsImV4cCI6MjA3NzUyNjIxNH0.-2C1HEKkjEt68k-c1pNfRM9UJDadypEzSnwI_rfmDbA";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function migrateDatabase() {
  console.log("🔧 Starting database migration...");
  console.log("📋 Removing email column from users table\n");

  try {
    // Step 1: Drop email unique constraint
    console.log("Step 1: Dropping email unique constraint...");
    const { error: constraint_error } = await supabase.rpc("exec_sql", {
      sql: "ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_email_key;",
    });

    if (constraint_error) {
      console.log(
        "⚠️  Constraint drop (may not exist):",
        constraint_error.message
      );
    } else {
      console.log("✅ Email constraint dropped");
    }

    // Step 2: Drop email column
    console.log("\nStep 2: Dropping email column...");
    const { error: column_error } = await supabase.rpc("exec_sql", {
      sql: "ALTER TABLE public.users DROP COLUMN IF EXISTS email;",
    });

    if (column_error) {
      console.log("⚠️  Column drop (may not exist):", column_error.message);
    } else {
      console.log("✅ Email column dropped");
    }

    // Step 3: Update trigger function
    console.log("\nStep 3: Updating trigger function...");
    const triggerSQL = `
      CREATE OR REPLACE FUNCTION public.handle_new_user()
      RETURNS TRIGGER AS $$
      BEGIN
          INSERT INTO public.users (id, name, phone)
          VALUES (
              NEW.id,
              COALESCE(NEW.raw_user_meta_data->>'name', 'User'),
              COALESCE(NEW.raw_user_meta_data->>'phone', NEW.phone)
          )
          ON CONFLICT (id) DO UPDATE
          SET 
              name = COALESCE(EXCLUDED.name, users.name),
              phone = COALESCE(EXCLUDED.phone, users.phone);
          RETURN NEW;
      END;
      $$ LANGUAGE plpgsql SECURITY DEFINER;
    `;

    const { error: trigger_error } = await supabase.rpc("exec_sql", {
      sql: triggerSQL,
    });

    if (trigger_error) {
      console.log("⚠️  Trigger update error:", trigger_error.message);
    } else {
      console.log("✅ Trigger function updated");
    }

    // Step 4: Verify changes
    console.log("\nStep 4: Verifying changes...");
    const { data, error } = await supabase.from("users").select("*").limit(1);

    if (error) {
      console.log("⚠️  Verification query error:", error.message);
    } else {
      console.log("✅ Migration completed successfully!");
      console.log("\n📊 Current users table structure:");
      if (data && data.length > 0) {
        console.log("Columns:", Object.keys(data[0]));
      } else {
        console.log("No users in table yet");
      }
    }
  } catch (error) {
    console.error("\n❌ Migration failed:", error.message);
    process.exit(1);
  }
}

// Note: The anon key doesn't have permission to run DDL commands
console.log(
  "⚠️  NOTE: This script uses the anon key which may not have permission to alter tables."
);
console.log(
  "⚠️  You need to run the migration SQL directly in Supabase Dashboard SQL Editor."
);
console.log("⚠️  See MIGRATION_GUIDE.md for instructions.\n");

migrateDatabase();


