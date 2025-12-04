-- Clear All Expense Data from Yechilal Database
-- Run this in Supabase SQL Editor (bypasses RLS automatically)
-- WARNING: This will delete ALL data from these tables!

-- Delete all expenses
DELETE FROM public.expenses;

-- Delete all groups
DELETE FROM public.groups;

-- Delete all borrowings
DELETE FROM public.borrowings;

-- Delete all budgets
DELETE FROM public.budgets;

-- Delete all expected category spending
DELETE FROM public.expected_category_spending;

-- Verify deletion (optional - run separately to check)
-- SELECT COUNT(*) as expenses_count FROM public.expenses;
-- SELECT COUNT(*) as groups_count FROM public.groups;
-- SELECT COUNT(*) as borrowings_count FROM public.borrowings;
-- SELECT COUNT(*) as budgets_count FROM public.budgets;
-- SELECT COUNT(*) as expected_spending_count FROM public.expected_category_spending;

