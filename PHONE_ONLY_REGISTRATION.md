# Phone-Only Registration System

## 📱 Overview

Yechilal now uses **phone-only registration** - no email required!

## ✨ How It Works

### User Registration Flow

1. **User enters**:

   - Name (required)
   - Phone number (required, Ethiopian format: +251 or 09...)

2. **OTP Verification**:

   - In **dev mode**: Use hardcoded OTP `123456`
   - In **production**: Real SMS OTP via Twilio/SMS provider

3. **Account Created**:
   - User profile stored with: `id`, `name`, `phone`, `created_at`
   - No email field anywhere

## 🔧 Development Mode

### Current Setup (Dev Bypass Enabled)

The app runs in dev mode by default (`__DEV__` flag):

```typescript
// Dev bypass is ON by default in development
const PHONE_AUTH_DEV_BYPASS =
  process.env.PHONE_AUTH_DEV_BYPASS === "true" ||
  process.env.EXPO_PUBLIC_PHONE_AUTH_DEV_BYPASS === "true" ||
  (__DEV__ &&
    process.env.PHONE_AUTH_DEV_BYPASS !== "false" &&
    process.env.EXPO_PUBLIC_PHONE_AUTH_DEV_BYPASS !== "false");
```

### How Dev Mode Works

1. **No Real SMS**: OTP is hardcoded to `123456`
2. **Email Workaround**: Internally uses email auth as a workaround
   - Creates synthetic email: `user-[base36hash]@dev.yechilal.test`
   - This is **only** in `auth.users` table (Supabase internal)
   - **NOT** stored in your `public.users` table
3. **Phone Stored**: Your `public.users` table only has phone numbers

### Why the Email Workaround?

Supabase requires **either** email **or** phone auth to be configured. Since we don't have SMS configured yet, dev mode uses email auth behind the scenes, but:

- ✅ Users never see or enter email
- ✅ Your database only stores phone numbers
- ✅ The synthetic emails are obfuscated and meaningless

## 🚀 Production Mode (Real SMS)

To use real phone authentication:

1. **Configure SMS Provider** (Twilio recommended)

   - See: `SETUP_PHONE_AUTH.md`

2. **Disable Dev Bypass**:

   ```bash
   export PHONE_AUTH_DEV_BYPASS=false
   # or
   export EXPO_PUBLIC_PHONE_AUTH_DEV_BYPASS=false
   ```

3. **Real Flow**:
   - User enters phone number
   - Real SMS sent with OTP
   - User verifies OTP
   - Account created with phone provider (no email anywhere)

## 📊 Database Structure

### public.users Table

```sql
CREATE TABLE public.users (
    id UUID PRIMARY KEY,           -- References auth.users(id)
    name TEXT NOT NULL,            -- User's display name
    phone TEXT UNIQUE,             -- Phone number (+251...)
    created_at TIMESTAMP           -- Account creation time
);
```

**No email column!** ✅

### What About auth.users?

The Supabase `auth.users` table (internal) may have:

- **Dev mode**: Synthetic email addresses (e.g., `user-abc123@dev.yechilal.test`)
- **Production**: Phone numbers in the phone column, email is NULL

This is fine! Your app only uses `public.users` which is phone-only.

## 🎯 Key Points

1. **User Experience**: Users only provide name and phone
2. **Database**: Only stores name and phone (no email)
3. **Dev Mode**: Works without SMS using hardcoded OTP
4. **Production**: Requires SMS provider for real OTPs
5. **Auth Provider**:
   - Dev: Email (internal workaround, hidden from users)
   - Production: Phone (true phone authentication)

## 🔍 Verification

### Check Your Database

```sql
-- Should only show: id, name, phone, created_at
SELECT column_name
FROM information_schema.columns
WHERE table_name = 'users' AND table_schema = 'public';

-- View users (no email column)
SELECT * FROM public.users;
```

### Check User Registration

1. Open app
2. Tap "Sign Up"
3. Enter name and phone
4. Enter OTP: `123456`
5. Check database - should see user with phone only

## 📝 Migration Status

- ✅ Code updated (email removed from types)
- ✅ Schema updated (email column removed)
- ✅ Trigger updated (no email reference)
- ⚠️ **Database migration needed** - Run `database/migration_remove_email.sql`

See `MIGRATION_GUIDE.md` for instructions.

## 🐛 Troubleshooting

### "Invalid OTP" Error

- **Dev Mode**: Make sure `PHONE_AUTH_DEV_BYPASS` is enabled (default in `__DEV__`)
- **OTP**: Use `123456` in dev mode

### "Email already exists" Error

- **Solution**: This shouldn't happen anymore. If it does, clear old dev accounts from Supabase dashboard.

### Phone Not Saving

- **Solution**: Check RLS policies allow INSERT:
  ```sql
  CREATE POLICY "Users can insert their own profile"
      ON public.users FOR INSERT
      WITH CHECK (auth.uid() = id);
  ```

### Seeing Email in Supabase Dashboard

- **auth.users table**: This is normal for dev mode (internal workaround)
- **public.users table**: Should NOT have email column after migration

## 🎉 Summary

Your app is now **100% phone-based**:

- ✅ No email field in signup form
- ✅ No email column in database
- ✅ Users register with phone + OTP only
- ✅ Dev mode works with hardcoded OTP
- ✅ Production ready for real SMS


