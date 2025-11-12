# 📱 Phone Authentication Setup Guide

This guide will walk you through setting up phone authentication for Yechilal in Supabase.

## 🎯 Quick Setup (5 minutes)

### Step 1: Get Twilio Account (Free Trial Available)

1. Go to https://www.twilio.com/try-twilio
2. Sign up for a free account (includes $15.50 credit for testing)
3. Verify your email and phone number
4. Once logged in, go to **Console Dashboard**
5. You'll see your credentials:
   - **Account SID**: Starts with `AC...`
   - **Auth Token**: Click to reveal (starts with `...`)
6. Get a phone number:
   - Go to **Phone Numbers** → **Buy a Number**
   - Select your country (Ethiopia if available, or use US for testing)
   - Choose a number and buy it (free on trial)

### Step 2: Configure Supabase

1. **Open Supabase Dashboard**

   - Go to: https://supabase.com/dashboard
   - Sign in with your account
   - Select project: **jfazpfpzlobexvsceqdc** (or your project name)

2. **Enable Phone Authentication**

   - Click on **Authentication** in the left sidebar
   - Click on **Providers** tab
   - Find **Phone** in the list
   - Toggle it **ON** (enable it)

3. **Configure Twilio**

   - Still in **Authentication** → **Providers** → **Phone**
   - You'll see fields for Twilio configuration:
     - **Twilio Account SID**: Paste your Account SID from Step 1
     - **Twilio Auth Token**: Paste your Auth Token from Step 1
     - **Twilio Phone Number**: Paste your Twilio phone number (format: +1234567890)
   - Click **Save**

4. **Configure Phone Settings** (Optional but recommended)
   - In **Authentication** → **Settings**
   - Under **Phone Auth**:
     - Enable **Enable phone confirmations**
     - Set **OTP expiry** (default 3600 seconds = 1 hour)
     - Set **Max attempts** (default 10)

### Step 3: Test It

1. **Run your app**

   ```bash
   npm start
   ```

2. **Try signing up**
   - Enter your name
   - Enter a phone number (format: +251912345678 or 0912345678)
   - Tap "Send OTP"
   - You should receive an SMS with a 6-digit code
   - Enter the code to verify

## ✅ Verification Checklist

- [ ] Twilio account created
- [ ] Twilio Account SID obtained
- [ ] Twilio Auth Token obtained
- [ ] Twilio phone number purchased
- [ ] Supabase project opened
- [ ] Phone provider enabled in Supabase
- [ ] Twilio credentials added to Supabase
- [ ] Test signup successful

## 🐛 Troubleshooting

### Error: "unsupported phone provider"

- **Solution**: Make sure you've enabled Phone authentication in Supabase and added Twilio credentials

### Error: "Invalid phone number"

- **Solution**: Use E.164 format: `+251912345678` (with country code)

### No SMS received

- **Check**: Twilio account balance (should have credit)
- **Check**: Phone number format is correct
- **Check**: Twilio credentials are correct in Supabase
- **Check**: Twilio phone number is verified/active

### SMS received but OTP doesn't work

- **Check**: OTP expiry time (default is 1 hour)
- **Check**: You're entering the correct 6-digit code
- **Check**: Using the same phone number for verification as you used for sending

## 💰 Cost Notes

- **Twilio Trial**: Free $15.50 credit (enough for ~1,550 SMS messages)
- **Twilio Pricing**: ~$0.0075 per SMS after trial
- **Ethiopia**: Twilio may not support all Ethiopian carriers; check Twilio coverage

## 🔄 Alternative SMS Providers

If Twilio doesn't work for Ethiopia, you can use:

1. **MessageBird** - Supports Ethiopia
2. **Vonage (Nexmo)** - Check coverage
3. **Textlocal** - Check coverage

To use alternatives:

- Sign up with the provider
- Get credentials
- Configure in Supabase: **Authentication** → **Providers** → **Phone** → Select provider

## 📞 Support

If you encounter issues:

1. Check Supabase logs: **Dashboard** → **Logs** → **Auth**
2. Check Twilio logs: **Twilio Console** → **Monitor** → **Logs**
3. Verify phone number format is correct
4. Ensure all credentials are entered correctly

---

**Need help?** Check Supabase docs: https://supabase.com/docs/guides/auth/phone-login
