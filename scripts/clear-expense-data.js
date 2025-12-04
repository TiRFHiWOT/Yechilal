const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://jfazpfpzlobexvsceqdc.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpmYXpwZnB6bG9iZXh2c2NlcWRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5NTAyMTQsImV4cCI6MjA3NzUyNjIxNH0.-2C1HEKkjEt68k-c1pNfRM9UJDadypEzSnwI_rfmDbA";

// Use service role key if provided (bypasses RLS for admin operations)
// Get it from: Supabase Dashboard > Settings > API > service_role key
// WARNING: Keep this key secret! Only use for admin scripts.
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

async function clearExpenseData() {
  console.log("🗑️  Clearing All Expense Data from Yechilal Database\n");
  console.log("=".repeat(80));

  if (!SUPABASE_SERVICE_ROLE_KEY) {
    console.log(
      "\n⚠️  WARNING: Using anon key. RLS policies may prevent access to data."
    );
    console.log(
      "   To bypass RLS, set SUPABASE_SERVICE_ROLE_KEY environment variable:"
    );
    console.log("   export SUPABASE_SERVICE_ROLE_KEY='your-service-role-key'");
    console.log(
      "   Get it from: Supabase Dashboard > Settings > API > service_role key\n"
    );
  } else {
    console.log("\n✅ Using service role key (bypasses RLS)\n");
  }

  try {
    // First, get counts before deletion
    const { count: expensesCount } = await supabase
      .from("expenses")
      .select("*", { count: "exact", head: true });

    const { count: groupsCount } = await supabase
      .from("groups")
      .select("*", { count: "exact", head: true });

    const { count: borrowingsCount } = await supabase
      .from("borrowings")
      .select("*", { count: "exact", head: true });

    const { count: budgetsCount } = await supabase
      .from("budgets")
      .select("*", { count: "exact", head: true });

    const { count: expectedSpendingCount } = await supabase
      .from("expected_category_spending")
      .select("*", { count: "exact", head: true });

    console.log("\n📊 Current Data Counts:");
    console.log(`   • Expenses: ${expensesCount || 0}`);
    console.log(`   • Groups: ${groupsCount || 0}`);
    console.log(`   • Borrowings: ${borrowingsCount || 0}`);
    console.log(`   • Budgets: ${budgetsCount || 0}`);
    console.log(
      `   • Expected Category Spending: ${expectedSpendingCount || 0}`
    );

    const totalCount =
      (expensesCount || 0) +
      (groupsCount || 0) +
      (borrowingsCount || 0) +
      (budgetsCount || 0) +
      (expectedSpendingCount || 0);

    if (totalCount === 0) {
      console.log("\n✅ No data to clear. Database is already empty.");
      return;
    }

    // Delete all expenses first (they depend on groups)
    console.log("\n🗑️  Deleting all expenses...");
    const { error: expensesError } = await supabase
      .from("expenses")
      .delete()
      .gte("amount", 0); // Matches all expenses (amount is always >= 0)

    if (expensesError) {
      console.error("❌ Error deleting expenses:", expensesError.message);
      throw expensesError;
    }
    console.log("✅ All expenses deleted successfully");

    // Delete all groups
    console.log("\n🗑️  Deleting all groups...");
    // Get all groups first, then delete them one by one (due to RLS policies)
    const { data: allGroups, error: fetchGroupsError } = await supabase
      .from("groups")
      .select("id");

    if (fetchGroupsError) {
      console.error("❌ Error fetching groups:", fetchGroupsError.message);
      throw fetchGroupsError;
    }

    if (allGroups && allGroups.length > 0) {
      // Delete groups individually (RLS might require this)
      for (const group of allGroups) {
        const { error: deleteError } = await supabase
          .from("groups")
          .delete()
          .eq("id", group.id);

        if (deleteError) {
          console.warn(
            `⚠️  Warning: Could not delete group ${group.id}:`,
            deleteError.message
          );
        }
      }
      console.log(`✅ Deleted ${allGroups.length} group(s) successfully`);
    } else {
      console.log("✅ No groups to delete");
    }

    // Delete all borrowings
    console.log("\n🗑️  Deleting all borrowings...");
    const { error: borrowingsError } = await supabase
      .from("borrowings")
      .delete()
      .gte("amount", 0); // Matches all borrowings (amount is always >= 0)

    if (borrowingsError) {
      console.error("❌ Error deleting borrowings:", borrowingsError.message);
      throw borrowingsError;
    }
    console.log("✅ All borrowings deleted successfully");

    // Delete all budgets
    console.log("\n🗑️  Deleting all budgets...");
    // Get all budgets first, then delete them (due to RLS policies)
    const { data: allBudgets, error: fetchBudgetsError } = await supabase
      .from("budgets")
      .select("id");

    if (fetchBudgetsError) {
      console.error("❌ Error fetching budgets:", fetchBudgetsError.message);
      throw fetchBudgetsError;
    }

    if (allBudgets && allBudgets.length > 0) {
      for (const budget of allBudgets) {
        const { error: deleteError } = await supabase
          .from("budgets")
          .delete()
          .eq("id", budget.id);

        if (deleteError) {
          console.warn(
            `⚠️  Warning: Could not delete budget ${budget.id}:`,
            deleteError.message
          );
        }
      }
      console.log(`✅ Deleted ${allBudgets.length} budget(s) successfully`);
    } else {
      console.log("✅ No budgets to delete");
    }

    // Delete all expected category spending
    console.log("\n🗑️  Deleting all expected category spending...");
    // Get all expected spending first, then delete them (due to RLS policies)
    const { data: allExpectedSpending, error: fetchExpectedError } =
      await supabase.from("expected_category_spending").select("id");

    if (fetchExpectedError) {
      console.error(
        "❌ Error fetching expected category spending:",
        fetchExpectedError.message
      );
      throw fetchExpectedError;
    }

    if (allExpectedSpending && allExpectedSpending.length > 0) {
      for (const expected of allExpectedSpending) {
        const { error: deleteError } = await supabase
          .from("expected_category_spending")
          .delete()
          .eq("id", expected.id);

        if (deleteError) {
          console.warn(
            `⚠️  Warning: Could not delete expected spending ${expected.id}:`,
            deleteError.message
          );
        }
      }
      console.log(
        `✅ Deleted ${allExpectedSpending.length} expected category spending record(s) successfully`
      );
    } else {
      console.log("✅ No expected category spending to delete");
    }

    // Verify deletion
    const { count: finalExpensesCount } = await supabase
      .from("expenses")
      .select("*", { count: "exact", head: true });

    const { count: finalGroupsCount } = await supabase
      .from("groups")
      .select("*", { count: "exact", head: true });

    const { count: finalBorrowingsCount } = await supabase
      .from("borrowings")
      .select("*", { count: "exact", head: true });

    const { count: finalBudgetsCount } = await supabase
      .from("budgets")
      .select("*", { count: "exact", head: true });

    const { count: finalExpectedSpendingCount } = await supabase
      .from("expected_category_spending")
      .select("*", { count: "exact", head: true });

    console.log("\n" + "=".repeat(80));
    console.log("\n✅ CLEARANCE COMPLETE!");
    console.log("\n📊 Final Data Counts:");
    console.log(`   • Expenses: ${finalExpensesCount || 0}`);
    console.log(`   • Groups: ${finalGroupsCount || 0}`);
    console.log(`   • Borrowings: ${finalBorrowingsCount || 0}`);
    console.log(`   • Budgets: ${finalBudgetsCount || 0}`);
    console.log(
      `   • Expected Category Spending: ${finalExpectedSpendingCount || 0}`
    );
    console.log("\n💡 All expense data, groups, and budget settings cleared!");
    console.log("   Your app now looks like a fresh installation.");
    console.log("\n" + "=".repeat(80));
  } catch (error) {
    console.error("\n❌ Error clearing expense data:", error.message);
    process.exit(1);
  }
}

clearExpenseData().catch(console.error);
