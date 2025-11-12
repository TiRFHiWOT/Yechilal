# 🔧 Development Mode Setup (No SMS Required)

This guide shows you how to use the app in development mode **without needing an SMS provider**.

## ✅ What's Enabled

- ✅ **No SMS costs** - OTP codes are shown in console/alert
- ✅ **Test OTP code**: `123456` (always works)
- ✅ **Full app functionality** - Everything works except real SMS sending
- ✅ **Easy testing** - No need to wait for SMS

## 🚀 How to Use

### Step 1: Development Mode is Auto-Enabled

The app automatically uses development mode when:

- Running in `__DEV__` mode (default in Expo)
- Or when `DEV_MODE=true` environment variable is set

**No configuration needed!** It's already enabled.

### Step 2: Sign Up / Login

1. **Open the app**

   ```bash
   npm start
   ```

2. **Sign Up:**

   - Enter your name
   - Enter any phone number (e.g., `0912345678`)
   - Tap "Send OTP"
   - **An alert will show the OTP code: `123456`**

3. **Enter OTP:**
   - Enter `123456` in the OTP screen
   - Tap "Verify"
   - You're logged in! ✅

### Step 3: Check Console for Details

If you want to see detailed logs:

- Open your terminal/console
- You'll see:
  ```
  🔧 DEV MODE: OTP bypass enabled
  📱 Phone: +251912345678
  🔑 OTP Code: 123456
  ```

## 📝 Important Notes

### Test OTP Code

- **Always use**: `123456`
- Works for any phone number in dev mode
- No real SMS is sent

### Limitations

- ⚠️ **User creation may fail** if Supabase auth requires SMS provider
- ⚠️ **Some Supabase features may not work** without real SMS
- ✅ **App functionality works** - groups, expenses, etc.

### For Production

When ready for production:

1. Set up real SMS provider (Twilio, MessageBird, etc.)
2. Set `DEV_MODE=false` or build in production mode
3. Real SMS will be sent automatically

## 🐛 Troubleshooting

### "Invalid OTP" error

- Make sure you're entering `123456`
- Check console logs for actual OTP code

### "User creation failed"

- Dev mode bypasses SMS but may still need Supabase auth
- Try using a test phone number format: `+251911111111`

### Want to disable dev mode?

- Build in production: `expo build`
- Or set environment variable: `DEV_MODE=false`

---

**That's it!** You can now test the app without SMS costs. 🎉



