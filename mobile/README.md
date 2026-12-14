# Saffron & Stone Mobile App

Android and iOS restaurant app built with Expo, React Native and TypeScript.

## Requirements

- Node.js 22.13 or newer.
- npm.
- Expo Go on an Android phone for the first device preview.
- Internet connection.

## Start on Windows

Open PowerShell in this `mobile` directory:

```powershell
npm install
Copy-Item .env.example .env
npx expo start
```

If you already created `.env`, do not copy it again unless you need to recreate the local file.

The Expo terminal displays a QR code.

## Open on Android

1. Install [Expo Go from Google Play](https://play.google.com/store/apps/details?id=host.exp.exponent).
2. Connect the phone and development computer to the same Wi-Fi network.
3. Keep the Expo terminal running.
4. Open Expo Go and tap **Scan QR code**.
5. Scan the QR code shown in the terminal.

If the network blocks local connections, stop the server and run:

```powershell
npx expo start --tunnel
```

Then scan the new QR code.

## Keep the menu in sync

The app catalogue is generated from the website's `menu-data.js` source. After updating the website menu, run:

```powershell
npm run sync-menu
```

This regenerates `src/data/menu.json` using the customer-visible menu rules.

## Development commands

```powershell
npm start
npm run android
npm run ios
npm run typecheck
npm run sync-menu
```

## App features

- Home, Menu, Bag, Orders and Account tabs.
- Current customer-visible menu catalogue and dish photography.
- Search and category filters.
- Persistent bag using AsyncStorage.
- Supabase email/password sign-up and sign-in.
- Successful sign-in returns to Home. After account creation, the customer is returned to the Sign In form.
- Editable saved Home, Work and Other delivery addresses.
- Foreground location permission to suggest a delivery address. Customers review and edit the result before saving. The app does not track location in the background.
- COD checkout with order summary and confirmation.
- UPI, cards and wallets are marked **Coming soon** and are not charged.
- Customer order history through the secured `restaurant-orders` Edge Function.
- Olive AI chat through the existing Vercel Gemini endpoint.

## Order behaviour

The mobile app submits authenticated Cash on Delivery orders to Supabase. The database calculates totals using the stored menu prices and current order function rules. The configured delivery fee is ₹35 below ₹799 and free from ₹799.

Online payment is not integrated. Order placement in the existing GitHub Pages website remains disabled; COD checkout is currently enabled in the mobile app.

**Operational limitation:** orders are saved in the database and appear in the customer's Order History, but an owner/staff order dashboard and automatic restaurant alerts have not yet been connected. Add and test that restaurant-side workflow before promoting the app for public customer orders.

## Configuration and secrets

The mobile `.env.example` contains the public Supabase URL, Supabase Publishable key and API endpoints. These public client values are protected by authentication and Row Level Security.

Never put a Supabase Secret/service-role key or Gemini API key in the mobile app. Gemini credentials stay on Vercel.

## Distribution

- Expo Go QR code: developer preview only; the development server must remain running.
- EAS internal Android build: shareable APK link for testers.
- Google Play: production Android App Bundle submission.
- iOS: TestFlight for beta testing, then App Store review.

See [EAS build profiles](eas.json) for Android APK and production build settings.
