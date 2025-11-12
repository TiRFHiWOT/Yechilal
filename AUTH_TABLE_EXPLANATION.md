# Why Phone Numbers Don't Show in auth.users Table

## 🔍 The Issue

You're seeing this in Supabase's `auth.users` table:

- ✅ Email: `user-37qk5dn4@devyechilal.test`
- ❌ Phone: `(empty)`

But you want:

- ❌ Email: `(empty)`
- ✅ Phone: `+251935932498`

## 📊 Understanding Supabase Auth Tables

Supabase has TWO user tables:

### 1. `auth.users` (Supabase's Internal Auth Table)

- Managed by Supabase Auth system
- Contains: `id`, `email`, `phone`, `provider`, `raw_user_meta_data`, etc.
- **Phone column is ONLY populated when using Phone Authentication with SMS**

### 2. `public.users` (Your App's User Table)

- Managed by your application
- Contains: `id`, `name`, `phone`, `created_at`
- ✅ **This is where your phone numbers ARE stored correctly**

## 🚫 Why Phone Column is Empty in auth.users

### In Dev Mode (Current Setup):

```javascript
// We use EMAIL authentication as a workaround
await supabase.auth.signUp({
  email: "user-abc123@devyechilal.test", // Required for email auth
  password: "dev123456",
  options: {
    data: {
      phone: "+251935932498", // Stored in raw_user_meta_data
      name: "User Name",
    },
  },
});
```

**Result in auth.users:**

- `email`: `user-abc123@devyechilal.test` ← Set because we used email auth
- `phone`: `NULL` ← Empty because we didn't use phone auth
- `raw_user_meta_data.phone`: `+251935932498` ← Stored here!
- `provider`: `email`

### With Real Phone Auth (Production):

```javascript
// Use PHONE authentication with SMS
await supabase.auth.signInWithOtp({
  phone: "+251935932498",
  options: {
    channel: "sms",
  },
});
```

**Result in auth.users:**

- `email`: `NULL` ← Empty because we used phone auth
- `phone`: `+251935932498` ← Set by Supabase!
- `raw_user_meta_data.phone`: `+251935932498`
- `provider`: `phone`

## 🎯 The Real Solution

### Option 1: Accept Dev Mode Limitations (Recommended)

**Current State:**

- ✅ Your app works perfectly
- ✅ Phone numbers stored in `public.users.phone`
- ✅ Users register with phone only
- ❌ `auth.users.phone` is empty (but this doesn't matter!)

**Why this is fine:**

- Your app NEVER uses `auth.users.phone`
- Your app ALWAYS uses `public.users.phone`
- The synthetic emails are hidden from users
- Everything works as expected

### Option 2: Set Up Real Phone Authentication

To populate `auth.users.phone`, you MUST use real phone authentication:

1. **Configure SMS Provider** (Twilio, MessageBird, etc.)

   - See: `SETUP_PHONE_AUTH.md`

2. **Disable Dev Bypass:**

   ```bash
   export PHONE_AUTH_DEV_BYPASS=false
   ```

3. **Use Real OTPs:**
   - Users receive real SMS
   - Supabase handles phone verification
   - `auth.users.phone` gets populated automatically

### Option 3: Manually Update auth.users (NOT Recommended)

You CANNOT directly update `auth.users.phone` via the API when using email auth. Supabase blocks this for security reasons. The only way is:

1. Use Supabase Dashboard SQL Editor
2. Run raw SQL (bypasses security):
   ```sql
   UPDATE auth.users
   SET phone = '+251935932498'
   WHERE email = 'user-abc123@devyechilal.test';
   ```

**Problems:**

- Manual process for each user
- Breaks on every new signup
- Goes against Supabase's auth model
- Not maintainable

## 📝 What Your App Actually Uses

```javascript
// Your app fetches from public.users, NOT auth.users
const { data: user } = await supabase
  .from("users") // ← public.users table
  .select("*")
  .eq("id", userId)
  .single();

console.log(user.phone); // ✅ +251935932498
```

The `auth.users.phone` field is **never accessed by your application**.

## 🎉 Summary

### Current Reality:

- ✅ Users register with phone + OTP
- ✅ Phone stored in `public.users.phone`
- ✅ App works perfectly
- ❌ `auth.users.phone` is empty (cosmetic issue only)

### To Fix auth.users.phone:

You MUST use real phone authentication with SMS provider. There's no workaround.

### Recommendation:

**Keep using dev mode** until you're ready to set up SMS. The empty `auth.users.phone` field doesn't affect your app's functionality at all. It's purely a visual thing in the Supabase dashboard.

## 🔬 Verify This Yourself

Run the check script:

```bash
node scripts/check-database.js
```

You'll see:

- ✅ `public.users` has all phone numbers
- ✅ Your app uses `public.users`
- ✅ Everything works correctly

The `auth.users` table is just Supabase's internal bookkeeping. Your app doesn't care about it.


