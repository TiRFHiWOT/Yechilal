-- Migration: Remove email column from users table
-- This makes the app phone-only for registration

-- Step 1: Drop the email unique constraint
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_email_key;

-- Step 2: Drop the email column
ALTER TABLE public.users DROP COLUMN IF EXISTS email;

-- Step 3: Update the trigger function to not reference email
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

-- Verify the change
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'users';



