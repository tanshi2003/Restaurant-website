# Supabase setup for Saffron & Stone

The public restaurant website stays on GitHub Pages. Supabase provides customer authentication, Postgres and the secure order API through Edge Functions. Supabase Edge Functions provide Olive AI chat and shared menu-aware cart recommendations, alongside customer accounts and order history. No Vercel service is required.

## Existing project

Project URL: `https://btlhqtqmonwtnjjyfcce.supabase.co`

Function endpoint: `https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/restaurant-orders`

## Olive AI and menu recommendations\n\nFunctions: `olive-chat` and `menu-recommendations`. Endpoints: `/functions/v1/olive-chat` and `/functions/v1/menu-recommendations`. Store `GEMINI_API_KEY` and optional `GEMINI_MODEL` in Supabase Edge Function secrets. The recommendation function has deterministic menu-based fallbacks when Gemini is not configured or unavailable.\n\n## Customer authentication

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
2. Add a dish to the bag and open checkout. Confirm there is no delivery address or delivery fee, and that payment is shown as reception-counter payment.
3. If testing a table QR link, open the website with `?table=12` and confirm the table number appears in checkout.
4. Place a small dine-in test order and verify it appears in that customer's Order History with payment marked unpaid / at counter.
5. Confirm staff can see the new order through the restaurant-side order queue before inviting real customers. That queue is not yet implemented.
