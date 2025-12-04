-- Migration: Add borrowings table for budget borrowing feature
-- Run this in Supabase SQL Editor

-- Create borrowings table
CREATE TABLE IF NOT EXISTS public.borrowings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    from_period TEXT NOT NULL CHECK (from_period IN ('daily', 'weekly', 'monthly', 'annual')),
    from_date DATE NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    borrowed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    week_id TEXT NOT NULL -- ISO week format: YYYY-WW for tracking 3 per week limit
);

-- Enable Row Level Security
ALTER TABLE public.borrowings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for borrowings table
DROP POLICY IF EXISTS "Users can view their own borrowings" ON public.borrowings;
CREATE POLICY "Users can view their own borrowings"
    ON public.borrowings FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own borrowings" ON public.borrowings;
CREATE POLICY "Users can insert their own borrowings"
    ON public.borrowings FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own borrowings" ON public.borrowings;
CREATE POLICY "Users can delete their own borrowings"
    ON public.borrowings FOR DELETE
    USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_borrowings_user_id ON public.borrowings(user_id);
CREATE INDEX IF NOT EXISTS idx_borrowings_week_id ON public.borrowings(week_id);
CREATE INDEX IF NOT EXISTS idx_borrowings_from_date ON public.borrowings(from_date);

