# Database Setup for Expense Tracking & Budget Feature

## Quick Setup

The error you're seeing (`Could not find the table 'public.budgets'`) means the database tables haven't been created yet. Follow these steps:

## Step 1: Run the Migration

1. **Open Supabase Dashboard**

   - Go to your Supabase project: https://jfazpfpzlobexvsceqdc.supabase.co
   - Navigate to **SQL Editor** (in the left sidebar)

2. **Copy and Run the Migration**

   - Open the file: `database/migration_add_budgets_and_category.sql`
   - Copy the entire contents
   - Paste into the SQL Editor
   - Click **Run** (or press Ctrl+Enter)

3. **Verify Tables Created**
   - Go to **Table Editor** in Supabase
   - You should see two new tables:
     - `budgets`
     - `category_budgets`
   - The `expenses` table should now have a `category` column

## Step 2: Verify RLS Policies

After running the migration, verify that Row Level Security (RLS) is enabled:

1. In Supabase Dashboard, go to **Authentication** → **Policies**
2. Check that policies exist for:
   - `budgets` table (4 policies)
   - `category_budgets` table (4 policies)

## Step 3: Test the Feature

1. **Restart your app** (if it's running)
2. Navigate to the **Spending** tab
3. You should see the spending dashboard (empty if no budgets set)
4. Go to **Budget Settings** to set your first budget

## Troubleshooting

### If you get "policy already exists" errors:

- The migration now includes `DROP POLICY IF EXISTS` statements
- Re-run the migration - it's safe to run multiple times

### If tables still don't appear:

- Check the SQL Editor for any error messages
- Make sure you're running the migration in the correct Supabase project
- Verify you have the necessary permissions

### If you see RLS errors:

- Make sure RLS is enabled on both tables
- Check that the policies are correctly created
- Verify your user is authenticated

## What the Migration Creates

1. **`budgets` table**: Stores period-based budgets (daily, weekly, monthly, annual)
2. **`category_budgets` table**: Stores category-specific budgets (rent, taxi, drinks, groceries)
3. **`category` column**: Added to `expenses` table for categorizing expenses
4. **RLS Policies**: Ensures users can only access their own budgets
5. **Indexes**: Improves query performance

## Next Steps

After running the migration:

- ✅ Set your first budget in the Budget Settings screen
- ✅ Create expenses with categories
- ✅ View your spending dashboard
- ✅ Receive notifications when approaching/exceeding limits


