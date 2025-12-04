-- Migration: Add budgets, expected_category_spending tables and category column to expenses
-- Run this in Supabase SQL Editor
-- Note: expected_category_spending stores expected spending amounts (not limits)

-- Add category column to expenses table
ALTER TABLE public.expenses 
ADD COLUMN IF NOT EXISTS category TEXT;

-- Create budgets table for period-based budgets
CREATE TABLE IF NOT EXISTS public.budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    daily_limit DECIMAL(10, 2),
    weekly_limit DECIMAL(10, 2),
    monthly_limit DECIMAL(10, 2),
    annual_limit DECIMAL(10, 2),
    currency TEXT DEFAULT 'ETB',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Create expected_category_spending table for expected spending amounts (not limits)
CREATE TABLE IF NOT EXISTS public.expected_category_spending (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly', 'annual')),
    expected_amount DECIMAL(10, 2) NOT NULL,
    currency TEXT DEFAULT 'ETB',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, category, period)
);

-- Enable Row Level Security
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expected_category_spending ENABLE ROW LEVEL SECURITY;

-- RLS Policies for budgets table
DROP POLICY IF EXISTS "Users can view their own budgets" ON public.budgets;
CREATE POLICY "Users can view their own budgets"
    ON public.budgets FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own budgets" ON public.budgets;
CREATE POLICY "Users can insert their own budgets"
    ON public.budgets FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own budgets" ON public.budgets;
CREATE POLICY "Users can update their own budgets"
    ON public.budgets FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own budgets" ON public.budgets;
CREATE POLICY "Users can delete their own budgets"
    ON public.budgets FOR DELETE
    USING (auth.uid() = user_id);

-- RLS Policies for expected_category_spending table
DROP POLICY IF EXISTS "Users can view their own expected category spending" ON public.expected_category_spending;
CREATE POLICY "Users can view their own expected category spending"
    ON public.expected_category_spending FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own expected category spending" ON public.expected_category_spending;
CREATE POLICY "Users can insert their own expected category spending"
    ON public.expected_category_spending FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own expected category spending" ON public.expected_category_spending;
CREATE POLICY "Users can update their own expected category spending"
    ON public.expected_category_spending FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own expected category spending" ON public.expected_category_spending;
CREATE POLICY "Users can delete their own expected category spending"
    ON public.expected_category_spending FOR DELETE
    USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON public.budgets(user_id);
CREATE INDEX IF NOT EXISTS idx_expected_category_spending_user_id ON public.expected_category_spending(user_id);
CREATE INDEX IF NOT EXISTS idx_expected_category_spending_category ON public.expected_category_spending(category);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON public.expenses(category);
CREATE INDEX IF NOT EXISTS idx_expenses_payer_timestamp ON public.expenses(payer_id, timestamp);

