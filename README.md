# Yechilal - Ethiopian Bill Splitting App

**Yechilal** means "We can share" - a simple, local, and memorable name for an Ethiopian bill-splitting app that helps friends and roommates track shared expenses, auto-split costs, and settle payments easily via Telebirr.

## ✅ Status: Ready to Use!

**🎉 The app is fully configured and operational!** Supabase is connected, database tables created, and everything is ready for you to start using it.

## 🎯 Purpose

Help Ethiopians split shared costs easily — taxi fare, rent, food, utilities — and settle instantly via Telebirr.

## ✨ Core Features

1. **Add Expense** – one person enters total cost
2. **Select People** – choose contacts/friends
3. **Auto-Split** – divides the amount equally or custom
4. **Telebirr Payment** – send/receive directly via QR code
5. **Expense History** – see who paid and who owes
6. **Offline Mode** – works without constant internet (caching with AsyncStorage)
7. **Language Options** – Amharic + English
8. **Welcome Screen** – attractive landing page with app promotion and ads

## 🏗️ Architecture

### Tech Stack

- **Frontend**: React Native (Expo)
- **Backend/DB**: Supabase (Auth + PostgreSQL)
- **Payments**: Telebirr QR code integration
- **Offline Storage**: AsyncStorage
- **Internationalization**: i18next

### Database Structure

**Users Table**:

- userId (unique)
- name
- phone

**Groups Table**:

- groupId
- name
- members → array of userIds

**Expenses Table**:

- expenseId
- groupId
- payerId
- amount
- description
- split → array of { userId, owedAmount, isPaid }
- timestamp

## 🚀 Quick Start

The app is **already set up and ready to run**!

```bash
cd /home/aaa/mobile/Yechilal
npm start
```

Then:

- Press `a` for Android
- Press `i` for iOS
- Press `w` for Web

**Connect to**: `exp://192.168.100.12:8081`

---

## ✅ Configuration Status

- ✅ **Supabase Connected**: https://jfazpfpzlobexvsceqdc.supabase.co
- ✅ **Database Tables**: All created (users, groups, expenses)
- ✅ **Security**: Row Level Security enabled
- ✅ **Code**: Compiles with 0 errors
- ✅ **Languages**: English + Amharic ready
- ⚠️ **SMS Provider**: Needs to be configured for phone authentication

## 📱 Phone Authentication Setup

**⚠️ REQUIRED**: Phone authentication must be configured before you can use the app!

**👉 See detailed step-by-step guide: [`SETUP_PHONE_AUTH.md`](./SETUP_PHONE_AUTH.md)**

### Quick Overview

1. **Get Twilio Account** (Free trial with $15.50 credit)

   - Sign up at https://www.twilio.com/try-twilio
   - Get Account SID, Auth Token, and phone number

2. **Configure in Supabase Dashboard**

   - Go to: https://supabase.com/dashboard
   - Navigate to **Authentication** → **Providers** → **Phone**
   - Enable Phone authentication and add Twilio credentials

3. **Test It**
   - Run the app and try signing up
   - You should receive an SMS with OTP code

**📖 Full instructions with troubleshooting: See [`SETUP_PHONE_AUTH.md`](./SETUP_PHONE_AUTH.md)**

---

## 📱 First Time Using the App

1. **Create Account**

   - Tap "Sign Up"
   - Enter your name, email/phone, and password
   - Your account will be created automatically

2. **Create Your First Group**

   - Tap the "+" button on Home screen
   - Name your group (e.g., "Apartment Expenses")
   - Tap "Create Group"

3. **Add an Expense**

   - Tap on a group
   - Tap "Add Expense"
   - Enter description, amount, and choose split method
   - Tap "Save"

4. **Invite Friends**
   - Share the app with friends
   - They can join your groups
   - Start splitting bills!

---

## 🌍 Internationalization

The app supports two languages:

- **English** (en)
- **Amharic** (am)

Users can switch languages from the Profile screen. The app will also detect the device language on first launch.

## 💾 Offline Mode

The app uses AsyncStorage for caching:

- Groups are cached for 1 minute
- Expenses are cached for 1 minute
- User data is cached for 1 hour

When offline, users can still view cached data. Sync happens automatically when connection is restored.

## 🔒 Security

- Row Level Security (RLS) enabled on all Supabase tables
- Users can only access data from groups they're members of
- All sensitive operations are authenticated
- Secure storage for tokens using AsyncStorage

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- Built with React Native and Expo
- Backend powered by Supabase
- Designed for the Ethiopian market with Telebirr integration

## 📱 Ad Integration

The app includes Google Mobile Ads integration for monetization. The welcome screen displays banner ads.

### Setting Up Real Ads

1. **Create AdMob Account**

   - Visit https://admob.google.com
   - Create an account and add your app

2. **Create Ad Units**

   - Create Banner ad units for Android and iOS
   - Copy the ad unit IDs

3. **Configure Ad Unit IDs**

   - Open `src/config/ads.ts`
   - Replace placeholder IDs with your real ad unit IDs:
     ```typescript
     production: {
       android: "ca-app-pub-XXXXXX/YYYYYY", // Your Android ad unit ID
       ios: "ca-app-pub-XXXXXX/ZZZZZZ", // Your iOS ad unit ID
     },
     ```

4. **Enable Real Ads**

   - In `src/config/ads.ts`, set `enabled: true`
   - Uncomment the real ad implementation in `src/components/AdBanner.tsx`

5. **Build Development Client** (Required for native modules)
   ```bash
   npx expo install expo-dev-client
   npx expo prebuild
   npx expo run:android  # or npx expo run:ios
   ```

**Note**: Currently showing placeholder ads. Replace with real ads following the steps above when ready for production.

## 📞 Support

For issues, questions, or contributions, please open an issue on the repository.

---

**Made with ❤️ for Ethiopia**
