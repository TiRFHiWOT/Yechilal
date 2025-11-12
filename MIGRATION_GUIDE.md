# Migration Guide: Remove Email Column

This guide explains how to migrate your Supabase database to remove the email column and make the app phone-only.

## ✅ Changes Made

### Code Changes (Already Applied)

- ✅ Removed `email` field from `User` TypeScript interface
- ✅ Updated `mapUserFromDb()` to not map email field
- ✅ Updated `database/schema.sql` to remove email column
- ✅ Updated trigger function to not reference email
- ✅ Updated README to reflect phone-only registration

### Database Changes (You Need to Apply)

## 🔧 How to Apply the Migration

### Option 1: Using Supabase Dashboard (Recommended)

1. **Go to your Supabase Dashboard**

   - Visit: https://supabase.com/dashboard
   - Select your project: `jfazpfpzlobexvsceqdc`

2. **Open SQL Editor**

   - Click on "SQL Editor" in the left sidebar
   - Click "New Query"

3. **Run the Migration Script**

   - Copy the contents of `database/migration_remove_email.sql`
   - Paste it into the SQL editor
   - Click "Run" or press Ctrl+Enter

4. **Verify the Changes**
   - Go to "Table Editor" → "users"
   - Confirm that the `email` column is no longer present
   - You should only see: `id`, `name`, `phone`, `created_at`

### Option 2: Using Supabase CLI

```bash
# If you have Supabase CLI installed
supabase db push --file database/migration_remove_email.sql
```

## 📋 What This Migration Does

1. **Drops email unique constraint** - Removes the unique index on email
2. **Drops email column** - Removes the email column from public.users table
3. **Updates trigger function** - Modifies `handle_new_user()` to not reference email
4. **Verifies changes** - Shows remaining columns in the users table

## ⚠️ Important Notes

- **Backup First**: The Supabase dashboard automatically backs up your data, but it's good practice to export your users table before running migrations
- **Existing Users**: Any existing email data will be permanently deleted when you drop the column
- **Auth.users Table**: The Supabase `auth.users` table will still have email addresses for dev accounts created with the bypass. This is normal and doesn't affect functionality.

## 🧪 Testing After Migration

1. **Test Signup**:

   ```
   - Enter name and phone number
   - Receive OTP (123456 in dev mode)
   - Verify OTP
   - Check that user is created with only name and phone
   ```

2. **Test Login**:

   ```
   - Enter phone number
   - Login should work with existing phone number
   ```

3. **Verify Database**:
   ```sql
   SELECT id, name, phone, created_at FROM public.users;
   ```
   - Should show users with phone numbers, no email column

## 🔄 Rollback (If Needed)

If you need to restore the email column:

```sql
-- Add email column back
ALTER TABLE public.users ADD COLUMN email TEXT UNIQUE;

-- Update trigger to include email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.users (id, name, email, phone)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'name', 'User'),
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'phone', NEW.phone)
    )
    ON CONFLICT (id) DO UPDATE
    SET
        name = COALESCE(EXCLUDED.name, users.name),
        email = COALESCE(EXCLUDED.email, users.email),
        phone = COALESCE(EXCLUDED.phone, users.phone);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

## ✅ Success Indicators

After successful migration:

- ✅ Users table has no email column
- ✅ New signups only require name + phone + OTP
- ✅ Phone numbers are stored in `public.users.phone`
- ✅ No errors when creating new users
- ✅ Login with phone number works correctly

## 🆘 Troubleshooting

### Error: "column email does not exist"

- **Solution**: The migration was successful! This error might appear in old code. Restart your app.

### Error: "violates row-level security policy"

- **Solution**: Ensure RLS policies allow INSERT on users table:
  ```sql
  CREATE POLICY "Users can insert their own profile"
      ON public.users FOR INSERT
      WITH CHECK (auth.uid() = id);
  ```

### Users not being created

- **Solution**: Check that the trigger is active:
  ```sql
  SELECT * FROM information_schema.triggers
  WHERE trigger_name = 'on_auth_user_created';
  ```


