# Saffron & Stone 🍽️

Saffron & Stone is a responsive restaurant ordering platform with a public website and an Expo / React Native Android and iOS app.

**Live website:** https://tanshi2003.github.io/Restaurant-website/

## Current menu

The customer-facing menu currently shows 313 dishes and drinks across 11 collections. The app menu is generated from the website's customer-visible catalogue. Only visible, available menu entries should be recommended.

## Features

- Responsive website with searchable menu, categories and dietary filters.
- Expo / React Native mobile app with Home, Menu, Bag, Orders and Account.
- Shared customer-visible menu catalogue and current prices.
- Persistent bag and dine-in checkout.
- Olive AI chat powered by Google Gemini through Supabase Edge Functions.
- Menu-aware food pairing recommendations shared by website and mobile app.
- Supabase Auth, Postgres, order history and dine-in order creation.
- Counter payment at reception. Online payment is not integrated.

## Architecture

| Capability | Technology |
| --- | --- |
| Public website | GitHub Pages |
| Mobile app | Expo / React Native |
| Authentication and database | Supabase Auth + Postgres |
| Order history and dine-in orders | Supabase Edge Function: `restaurant-orders` |
| Olive AI chat | Supabase Edge Function: `olive-chat` |
| Cart and taste recommendations | Supabase Edge Function: `menu-recommendations` |
| Language model | Google Gemini |

No Vercel deployment or Vercel-specific API is required.

### Supabase Edge Functions

- `supabase/functions/olive-chat/index.ts`: existing Olive chat behaviour migrated to Supabase Edge Functions.
- `supabase/functions/menu-recommendations/index.ts`: validates candidates against the supplied live menu and cart, applies deterministic pairing and taste rules, and optionally uses Gemini to rank safe candidates.
- `supabase/functions/restaurant-orders/index.ts`: authenticated order and history workflow.

Function endpoints:

```text
https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/olive-chat
https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/menu-recommendations
https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/restaurant-orders
```

Set `GEMINI_API_KEY` and optional `GEMINI_MODEL` as Supabase Edge Function secrets. Never expose the Gemini key in website files, GitHub Pages, or the mobile app. The recommendation endpoint falls back to deterministic menu rules when Gemini is unavailable or not configured.

### Menu source

- Website source catalogue: `menu-data.js`.
- Mobile generated catalogue: `mobile/src/data/menu.json`.
- Run `npm run sync-menu` from `mobile/` after updating the website menu.

## Local development

Website:

```bash
python -m http.server 8000
```

Mobile:

```powershell
cd mobile
npm install
Copy-Item .env.example .env
npm run typecheck
npx expo start
```

## Order limitations

Dine-in orders are saved to Supabase and paid at the reception counter. Home delivery checkout, online payment, table reservations, live staff messaging and a restaurant-side staff order queue are not currently integrated. Customers are directed to call for home delivery.

See [mobile/README.md](mobile/README.md) and [supabase/SETUP.md](supabase/SETUP.md) for setup details.
