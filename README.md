# Saffron & Stone 🍽️

Saffron & Stone is a responsive restaurant and café platform with a public website and an Expo / React Native mobile app.

**Live website:** https://tanshi2003.github.io/Restaurant-website/

## Current menu

The source catalogue in `menu-data.js` contains 780 records. The customer-facing menu currently shows **313 dishes and drinks across 11 collections**. Of those visible items, 308 are labelled vegetarian and five are marked **Check with kitchen**.

The customer menu hides dishes that are unavailable, have no suitable image, belong to a hidden collection, or are labelled non-vegetarian. Olive receives the customer-visible catalogue and should not recommend or add hidden dishes. Image credits and licence information are recorded in `assets/dishes/ATTRIBUTION.md` where available.

## Features

- Responsive restaurant website with searchable menu and category filters.
- Customer-facing dish cards with prices and image credits.
- Shopping bag with quantity controls and browser-side persistence.
- Olive, an AI food guide powered by Google Gemini, for menu questions, recommendations and bag management.
- Supabase customer accounts: sign-up, sign-in, password reset, profiles and preferences.
- Customer order history through an authenticated Supabase Edge Function.
- Dine-in ordering on the website and mobile app, with payment at the reception counter.
- Expo / React Native app for Android and iOS.

## Platform and service status

| Capability | Implementation / status |
| --- | --- |
| Public website hosting | GitHub Pages |
| Mobile app | Expo / React Native |
| Customer authentication | Supabase Auth |
| Customer profiles and preferences | Supabase user metadata |
| Database | Supabase Postgres |
| Order history and dine-in order creation | Authenticated Supabase Edge Function |
| Olive AI chat | Google Gemini through the existing Vercel-hosted API endpoint |
| Add, update and remove bag items | Website and mobile app; Olive supports validated bag actions |
| Dine-in order payment | Pay at the reception counter |
| Online payment transactions | Not integrated |
| Table reservations | Not integrated |
| Live staff messaging / handoff | Not integrated |
| WhatsApp ordering | Not integrated |
| Home delivery checkout | Not available; customers are asked to call the restaurant |

**Hosting clarification:** GitHub Pages serves the public website. Supabase handles authentication, database and order services. The repository also currently contains a Vercel deployment configuration for the Olive API only. Vercel does not host the public website, customer accounts or order database. The Vercel reference is still present in the source code and must remain documented unless the Olive API is migrated to another backend.

Olive can currently add items, update quantities, remove items, show the bag and open checkout. It must not claim that a booking or staff handoff has been submitted.

## Mobile app (Android + iOS)

The Expo / React Native app is maintained in [mobile/](mobile/).

It includes Home, Menu, Bag, Orders, Account, dine-in checkout, optional table number, counter-payment instructions, order confirmation and Olive AI.

For home delivery, customers are asked to call the restaurant. Orders are stored in Supabase, but a restaurant-side order queue and automatic staff alerts are not yet connected.

See [mobile/README.md](mobile/README.md) for setup instructions and Android Expo Go testing.

## Architecture

- **GitHub Pages:** serves the static public website.
- **Expo / React Native:** mobile application.
- **Supabase Auth and Postgres:** customer authentication, profiles, preferences and order data.
- **Supabase Edge Function:** `restaurant-orders` provides authenticated order history and dine-in order creation.
- **Vercel:** currently hosts the serverless API in `api/chat.mjs`, which calls Google Gemini for Olive AI. It is not used for the website frontend or Supabase account/order services.

### Olive AI API

The website and mobile app call the existing Olive API endpoint:

```text
https://restaurant-website-psi-umber.vercel.app/api/chat
```

The API source is `api/chat.mjs`, and `vercel.json` contains its deployment configuration.

The API requires a server-side `GEMINI_API_KEY`. Keep this secret out of browser code and the mobile app. The optional `GEMINI_MODEL` environment variable overrides the default model configured in `api/chat.mjs`.

For local or alternate deployments, configure the website's `RESTAURANT_CHAT_ENDPOINT` or the mobile app's `EXPO_PUBLIC_OLIVE_CHAT_URL` to point to the appropriate API endpoint. The replacement endpoint must implement the same request and response contract used by the clients. Changing these URLs alone does not migrate or deploy the backend.

### Supabase accounts and orders

The public Supabase project URL and Publishable key are stored in `config.js`. A Publishable key is intended for browser use. Never put a Supabase Secret/service-role key in public website code or the mobile app.

The order function is:

```text
https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/restaurant-orders
```

Its source is `supabase/functions/restaurant-orders/index.ts`. JWT verification is enabled. The function verifies the signed-in customer's session, returns only that customer's orders, and supports dine-in order creation from the website and mobile app.

Orders can include an optional table number and are marked for payment at the reception counter. Online payment and in-app home delivery are not enabled.

For project configuration, schema deployment, authentication redirect URLs and testing steps, see [supabase/SETUP.md](supabase/SETUP.md).

**Before public launch:** add and test a restaurant-side order queue or alert workflow so staff can see incoming orders. Customer order history alone does not notify the kitchen or reception.

## Run the website locally

From the repository root:

```bash
python -m http.server 8000
```

Open http://localhost:8000/.

The static website can be previewed locally. Olive requires its configured API endpoint and a valid server-side Gemini API key. Supabase-backed account and order features require the configured Supabase project.

For mobile setup and testing, follow [mobile/README.md](mobile/README.md).

## Main files

```text
.
├── index.html
├── menu-data.js
├── config.js
├── account-checkout.js
├── api/
│   └── chat.mjs
├── vercel.json
├── supabase/
│   ├── schema.sql
│   ├── migrations/
│   │   └── 20261214_dine_in_counter_orders.sql
│   ├── SETUP.md
│   └── functions/
│       └── restaurant-orders/
│           └── index.ts
├── mobile/
│   ├── app/
│   ├── src/
│   └── README.md
└── assets/
    └── dishes/
        └── ATTRIBUTION.md
```

## Before enabling real orders

Confirm the restaurant's identity and contact details, current menu prices, table numbering, operating hours and cancellation policy. Review dish images and their licences. Verify dietary and allergen information with the kitchen. Test dine-in ordering end to end and add the restaurant-side order queue before promoting QR ordering to customers.

No payment gateway is connected. Dine-in customers pay at reception.
