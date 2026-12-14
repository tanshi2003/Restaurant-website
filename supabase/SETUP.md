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

The function uses a request-scoped `@supabase/supabase-js` client. It verifies the supplied bearer token with `auth.getUser(token)`, then runs order-history queries with that same token in the client's Authorization header. This keeps Row Level Security scoped to the signed-in customer. It reads the platform-provided Publishable key from `SUPABASE_PUBLISHABLE_KEYS` (with the legacy anon-key environment variable as a fallback). No secret key is placed in GitHub Pages or browser code.

Keep JWT verification enabled. Browser requests include the public Publishable key in `apikey` and the user's access token in `Authorization`.

## Dine-in counter ordering

The Edge Function accepts authenticated dine-in order requests from both the website and mobile app. Requests use `orderType: "dine_in"` and `paymentMethod: "counter"`, with an optional table number. The database calculates totals using prices stored in `menu_items`, checks menu availability, stores `order_type = dine_in`, and requires the signed-in user ID to match the order owner. The delivery fee is zero. Home delivery is not available through checkout; customers must call the restaurant.

The website and mobile app use the same order service. Online payment is not integrated. The customer receives an order reference and pays at the reception counter.

Before public launch, confirm menu prices, table numbering, operating hours and cancellation policy. The database stores orders and customers can see their own history, but an owner/staff order queue and automatic restaurant alerts are not connected yet. Staff will not be notified automatically. Build and test that restaurant-side workflow before promoting QR ordering to customers.

## Testing

1. Open the GitHub Pages website and sign in with an existing customer account.
2. Open Profile, Addresses and Preferences and save a small test change.
3. Open Order History. It should load an empty list if the account has not placed an order.
4. Do not enable order placement until business details and pricing have been confirmed.
