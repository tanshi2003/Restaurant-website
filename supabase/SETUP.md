# Supabase setup for Saffron & Stone

The public restaurant website stays on GitHub Pages. Supabase provides customer authentication, Postgres and the secure order API through Edge Functions. The existing Vercel deployment is retained only for Olive AI's Gemini chat endpoint; it is not used by customer accounts or order history.

## Existing project

Project URL: `https://btlhqtqmonwtnjjyfcce.supabase.co`

Function endpoint: `https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/restaurant-orders`

## Customer authentication

In Supabase Authentication → URL Configuration:

- Site URL: `https://tanshi2003.github.io/Restaurant-website/`
- Redirect URL: `https://tanshi2003.github.io/Restaurant-website/**`
- For local development only, add `http://localhost:3000/**` if you use that origin.

Email delivery uses Supabase Auth. Its built-in SMTP is restricted to project-team addresses; configure custom SMTP before using signup confirmation with general customers.

## Database

The SQL schema is in `supabase/schema.sql`. It creates `menu_items`, `orders` and `order_items`. Row Level Security is enabled on the order tables. The order-creation function checks that `auth.uid() = p_user_id`, rejects non-veg items and is executable by authenticated users only (plus the server role).

## Edge Function: restaurant-orders

Source: `supabase/functions/restaurant-orders/index.ts`

Endpoint: `/functions/v1/restaurant-orders`

The function uses `@supabase/server` in `auth: "user"` mode. It validates the caller's session, queries only that user's order history, and invokes the database order function using the caller-scoped client. Supabase's platform-provided keys are used inside the Edge Function. No secret key is placed in GitHub Pages or browser code.

Keep JWT verification enabled. Browser requests include the public Publishable key in `apikey` and the user's access token in `Authorization`.

## Order placement safety

The Edge Function refuses POST requests unless both of its environment variables are set to true:

- `ORDERS_ENABLED=true`
- `MENU_PRICES_VERIFIED=true`

Leave both unset or false until the restaurant's menu prices, delivery area, operating hours and fulfilment process are actually verified. The frontend also keeps order placement disabled meanwhile. The current online-payment choice is display-only and no online payment is collected.

## Testing

1. Open the GitHub Pages website and sign in with an existing customer account.
2. Open Profile, Addresses and Preferences and save a small test change.
3. Open Order History. It should load an empty list if the account has not placed an order.
4. Do not enable order placement until business details and pricing have been confirmed.
