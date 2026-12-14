# Saffron & Stone 🍽️

Saffron & Stone is a responsive restaurant and café website built with HTML, CSS and vanilla JavaScript. The public site is hosted on GitHub Pages.

**Live website:** https://tanshi2003.github.io/Restaurant-website/

## Current menu

The source catalogue in menu-data.js contains **780 records**. The customer-facing menu currently shows **313 items across 11 collections**. Of those visible items, 308 are labelled vegetarian and five are marked **Check with kitchen**.

The site hides dishes that are unavailable, have no suitable image, belong to a hidden collection, or are labelled non-vegetarian. Olive receives the same customer-visible catalogue, so it should not recommend or add hidden dishes. Photo credits and licence information are recorded in assets/dishes/ATTRIBUTION.md where available.

## Features

- Responsive restaurant landing page and category picker.
- Searchable menu with category and dietary filters.
- Customer-visible dish cards with prices and image credits.
- Shopping bag with quantity controls and browser-side persistence.
- Olive, an AI food guide powered by Google Gemini, for menu questions, recommendations and bag management.
- Supabase customer accounts with sign-up, sign-in, password reset, profile details, saved addresses and preferences.
- Customer order history through a secured Supabase Edge Function.
- Checkout UI with cash-on-delivery and a visual-only online-payment choice.

## What is and is not connected

| Capability | Current status |
| --- | --- |
| Customer accounts and profile | Supabase Auth |
| Saved addresses and preferences | Supabase user metadata |
| Order history | Supabase Edge Function, authenticated and user-scoped |
| Olive AI chat | Vercel serverless function + Google Gemini |
| Add/update/remove items in the bag | Supported by the website and Olive |
| Live order placement | **Disabled** until prices and fulfilment are verified |
| Online payment transactions | **Not integrated**; payment choice is display-only |
| Table reservations | Not integrated |
| Live staff messaging / handoff | Not integrated |
| WhatsApp ordering | Not integrated |

Olive only has tools for actions the website currently supports: add items, update quantities, remove items, show the bag and open checkout. It must not claim that a booking or staff handoff has been submitted.

## Mobile app (Android + iOS)

The Expo / React Native mobile app is maintained separately in [mobile/](mobile/).

It uses the Saffron & Stone design system and the existing Supabase project, order-history Edge Function and Olive AI endpoint. The mobile app currently includes Home, Menu, Bag, Orders, Account, dish details and Olive chat screens. Real order placement and payments remain disabled.

See [mobile/README.md](mobile/README.md) for setup instructions and the Android Expo Go QR-code testing flow.

## Architecture

- **GitHub Pages:** serves the static frontend.
- **Supabase Auth and Postgres:** customer authentication, profiles, saved preferences and order data.
- **Supabase Edge Function:** restaurant-orders serves authenticated order history and contains a guarded order-creation path.
- **Vercel:** runs api/chat.mjs for Olive AI only. Vercel is not used for customer accounts or order history.

### Olive AI deployment

The frontend calls the current Vercel endpoint:

~~~text
https://restaurant-website-psi-umber.vercel.app/api/chat
~~~

The endpoint source is api/chat.mjs; vercel.json configures the Vercel deployment.

1. Deploy this repository to Vercel with the project root as the root directory.
2. In Vercel **Settings → Environment Variables**, add GEMINI_API_KEY for the Production environment.
3. Keep the key server-side. Never add it to index.html, config.js, menu-data.js or any other browser file.
4. Redeploy the Vercel project after changing environment variables.
5. Open the endpoint URL above. A healthy GET response should report configured: true.

The default model is gemini-3.5-flash-lite. An optional GEMINI_MODEL environment variable can override it. Remove an override if that model is unavailable to the configured Gemini API key.

### Supabase accounts and order history

The public Supabase project URL and Publishable key are stored in config.js. A Publishable key is intended for browser use; never place a Supabase Secret/service-role key in this repository.

The order-history function is:

~~~text
https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/restaurant-orders
~~~

Its source is supabase/functions/restaurant-orders/index.ts. JWT verification is enabled. The function uses the signed-in customer's session and Row Level Security to return only that customer's orders.

For project configuration, schema deployment, authentication redirect URLs and testing steps, see [supabase/SETUP.md](supabase/SETUP.md).

**Order placement is intentionally disabled.** The Edge Function refuses order creation unless both ORDERS_ENABLED=true and MENU_PRICES_VERIFIED=true are configured server-side. The frontend also keeps orderPlacementEnabled: false in config.js. Do not enable these until menu prices, delivery coverage, opening hours and fulfilment have been confirmed. Online payment remains display-only.

## Run locally

From the repository root:

~~~bash
python -m http.server 8000
~~~

Open http://localhost:8000/ when serving from the repository root.

The customer site can be previewed locally. Olive still requires the Vercel chat endpoint and a valid server-side Gemini API key. The Supabase functions also need the configured Supabase project.

## Main files

~~~text
.
├── index.html
├── menu-data.js
├── config.js
├── account-checkout.js
├── api/
│   └── chat.mjs
├── supabase/
│   ├── schema.sql
│   ├── SETUP.md
│   └── functions/
│       └── restaurant-orders/
│           └── index.ts
└── assets/
    └── dishes/
        └── ATTRIBUTION.md
~~~

## Before enabling real orders

Confirm the restaurant's identity and contact details, current menu prices, delivery area, hours, cancellation/refund policy and fulfilment process. Review every dish image and its licence. Verify dietary and allergen information with the kitchen. Test authenticated order history before enabling order creation. No payment gateway is currently connected.
