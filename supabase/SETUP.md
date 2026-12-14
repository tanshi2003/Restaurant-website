# Fresh Supabase setup for Saffron & Stone

This guide connects customer sign-in, profile, saved-address and preferences features to a new Supabase project. It also prepares the order API while keeping order placement disabled until the menu and business details are verified.

## 1. Create a project

1. Open https://supabase.com/dashboard and sign in.
2. Choose your organization, then select New project.
3. Project name: saffron-stone (or another name you prefer).
4. Choose a strong database password and save it in a password manager. Do not put it in GitHub or send it in chat.
5. Your existing saffron-stone project is already created in region ap-northeast-1 (Tokyo). Keep using this project; Supabase project regions cannot be changed later.
6. Start with the smallest suitable instance or Free plan for initial testing, review the current plan details in the dashboard, and create the project.

## 2. Create the database tables

1. Open the new project.
2. Go to SQL Editor and choose New query.
3. Open this repository file: supabase/schema.sql.
4. Copy the complete SQL into the query editor and run it.
5. Confirm that menu_items, orders and order_items are created.

The schema enables Row Level Security and grants customers read access only to their own order history. It also creates a server-only order function. Do not loosen these policies to make the browser work.

## 3. Configure email sign-in

1. Open Authentication → Sign In / Providers.
2. Enable the Email provider and allow customer sign-ups.
3. Keep email confirmation enabled.
4. Supabase's default email service is restricted to pre-authorized addresses and has a low sending limit. For real customers, configure custom SMTP in Authentication → Emails → SMTP Settings before launch.

## 4. Configure the website redirect

Open Authentication → URL Configuration and set:

- Site URL: https://tanshi2003.github.io/Restaurant-website/
- Redirect URL: https://tanshi2003.github.io/Restaurant-website/**

The redirect path matters because GitHub Pages serves this site from the /Restaurant-website/ subpath. Add a separate localhost redirect only when testing locally.

## 5. Add the public browser key

1. In Supabase, open Project Settings → API Keys (or the project's Connect dialog).
2. Copy the Project URL.
3. Copy the Publishable key, which starts with sb_publishable_. Do not copy the Secret key.

Open config.js in this repository and fill in only these two values:

```js
window.RESTAURANT_APP_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
  supabasePublishableKey: "sb_publishable_YOUR_PUBLIC_KEY",
  orderApiUrl: "https://restaurant-website-psi-umber.vercel.app/api/orders"
};
```

The Publishable key is intended for browser use. The database still depends on Row Level Security. Never place sb_secret_..., a legacy service_role key or a database password in config.js.

## 6. Configure the Vercel order API

In the Vercel project that serves /api/orders, open Settings → Environment Variables and add:

- SUPABASE_URL: the same Project URL
- SUPABASE_PUBLISHABLE_KEY: the Publishable key
- SUPABASE_SECRET_KEY: the Secret key (server-only)
- APP_ORIGINS: https://tanshi2003.github.io
- MENU_PRICES_VERIFIED: false
- ORDERS_ENABLED: false

Redeploy the Vercel project after saving the variables. Keep the Secret key in Vercel only. Do not paste it into GitHub, config.js, screenshots or chat.

## 7. Sync the visible vegetarian menu

The database starts with an empty menu_items table. The repository includes a sync script that uploads the currently visible, image-ready menu items.

Run this locally from the repository folder after Node.js is installed. Set these temporary environment variables in your terminal first:

- SUPABASE_URL: your Project URL
- SUPABASE_SECRET_KEY: your Supabase Secret key

Then run:

```bash
node scripts/sync-menu-to-supabase.mjs
```

The script uploads menu rows in batches. It does not enable order placement. Verify item names and prices in the Supabase table before real orders are accepted.

## 8. Test the account

After the GitHub Pages deployment updates:

1. Open the website and choose Sign in → Create account.
2. Register with your own email address and confirm the email.
3. Sign in and test Profile, Addresses and Preferences.
4. Save a home address, add a second address, change the default and reload the page.
5. Switch appearance to dark, reload, then test light and system themes.
6. Check the Orders tab after Vercel's server-only variables are configured.

Order placement remains blocked while MENU_PRICES_VERIFIED and ORDERS_ENABLED are false. Keep them false until the restaurant's menu prices, delivery area, operating hours, payment arrangements and fulfilment process are genuinely verified.

## Key safety rules

- Publishable key: browser-safe when Row Level Security is configured.
- Secret key: server-side only; it bypasses Row Level Security.
- Database password: private; store it in a password manager.
- Never commit secrets to this public repository.
