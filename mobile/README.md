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
- Dine-in checkout with customer details and an optional table number.
- Orders are saved to Supabase and marked for payment at the reception counter.
- No delivery address or delivery fee is collected at checkout.
- For home delivery, customers are asked to call the restaurant.
- Customer order history through the secured `restaurant-orders` Edge Function.
- Olive AI chat through the Supabase `olive-chat` Edge Function; menu pairings use the shared `menu-recommendations` Edge Function.

## Order behaviour

The mobile app submits authenticated dine-in orders to Supabase. The database calculates totals using stored menu prices. Dine-in orders have no delivery fee and use `payment_method = counter`, with payment remaining unpaid until settled at reception.

The website and app use the same dine-in order endpoint. Online payment is not integrated. Home delivery is not an in-app option; customers must call the restaurant.

**Operational limitation:** orders are saved in the database and appear in the customer's Order History, but an owner/staff order queue and automatic restaurant alerts have not yet been connected. Staff will not be notified automatically. Add and test that restaurant-side workflow before promoting QR ordering to customers.

## Configuration and secrets

The mobile `.env.example` contains the public Supabase URL, Supabase Publishable key and API endpoints. These public client values are protected by authentication and Row Level Security.

Never put a Supabase Secret/service-role key or Gemini API key in the mobile app. Gemini credentials must be stored as Supabase Edge Function secrets (`GEMINI_API_KEY` and optional `GEMINI_MODEL`). Never put them in the mobile app.

## Distribution

- Expo Go QR code: developer preview only; the development server must remain running.
- EAS internal Android build: shareable APK link for testers.
- Google Play: production Android App Bundle submission.
- iOS: TestFlight for beta testing, then App Store review.

See [EAS build profiles](eas.json) for Android APK and production build settings.
