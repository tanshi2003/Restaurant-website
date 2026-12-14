# Saffron & Stone Mobile App

Cross-platform Android and iOS application built with Expo, React Native and TypeScript.

## Requirements

- Node.js 22.13 or newer (Expo SDK 58 requirement).
- npm.
- Expo Go on an Android phone for the first device preview.
- A working internet connection.

## Start on Windows

Open PowerShell in this `mobile` directory:

```powershell
npm install
Copy-Item .env.example .env
npx expo install --fix
npx expo start
```

The Expo terminal displays a QR code.

## Open on Android

1. Install **Expo Go** from Google Play on your Android phone.
2. Connect the phone and development computer to the same Wi-Fi network.
3. Keep the Expo terminal running.
4. Open Expo Go on the phone and tap **Scan QR code**.
5. Scan the QR code shown in the terminal.
6. Expo Go opens the Saffron & Stone preview. Keep the terminal running while testing.

If the network blocks local connections, stop the server and run:

```powershell
npx expo start --tunnel
```

Then scan the new QR code. Tunnel mode can be slower, but it avoids many Wi-Fi/router restrictions.

## Keep the menu in sync

The app catalogue is generated from the website's `menu-data.js` source. After updating the website menu, run:

```powershell
npm run sync-menu
```

This regenerates `src/data/menu.json` with the same customer-visible rules used by the website (available, image-ready, non-hidden, non-veg excluded). Commit the updated JSON with the website menu changes.

## Development commands

```powershell
npm start
npm run android
npm run ios
npm run typecheck
```

On Windows, the Android phone + Expo Go path is the easiest first test. The iOS simulator requires macOS, but cloud builds and TestFlight can be used later for iPhone testing.

## Current implementation

- Native Home, Menu, Bag, Orders and Account tabs.
- Customer-visible menu data sourced from the website's 313 image-ready items.
- Existing website dish photography loaded from GitHub Pages.
- Persistent shopping bag using AsyncStorage.
- Supabase email/password sign-in and sign-up with a secure device session.
- Authenticated order history using the existing `restaurant-orders` Edge Function.
- Olive chat connected to the existing Vercel Gemini endpoint.
- Checkout is a review-only screen while actual order placement remains disabled.

## Configuration

The public Supabase URL and Publishable key are in `.env.example`. These are browser/mobile public credentials protected by Supabase Row Level Security. Do not put a Supabase Secret/service-role key or Gemini API key in the mobile app.

## Architecture

- Expo + React Native + TypeScript
- Expo Router
- Supabase Auth and PostgreSQL
- Supabase Edge Function for customer order history
- Existing Vercel API for Olive / Gemini
- Zustand + AsyncStorage for the shopping bag

The shared mobile app lives in this `mobile/` directory. It does not change the GitHub Pages website.
