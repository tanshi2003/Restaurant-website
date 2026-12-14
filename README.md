# Saffron & Stone 🍽️

A modern, light-theme restaurant and premium café ordering experience with a large multi-cuisine menu, a veg/non-veg filter, a shopping bag and Olive, an AI food guide.

## Menu

The catalogue is generated from the supplied master menu and includes more than 1,000 food and drink entries across 32 collections, organised into 17 browseable top-level categories:

- North Indian, paneer specialities, breads, South Indian, regional Indian, street food, kebabs, biryani and rice
- Chinese and Indo-Chinese, dim sum, Japanese, sushi, Korean and Thai
- Italian, Mexican, burgers, sandwiches, wraps and subs
- Breakfast, brunch, soups, snacks, salads and healthy bowls
- Seafood, kids' menu, combos, platters and meal deals
- Desserts, cakes, pastries, bakery, cookies, ice cream and frozen treats
- Coffee, tea, cold coffee, frappes, milkshakes, mocktails, juices, lassi, coolers and specialty drinks
- Extras and add-ons for pizza, burgers, pasta, drinks, sides and dips

The optional alcohol bar menu from the source list is not included. Dish photos use a varied image pool selected by dish name and menu section; the collection is illustrative, not 1,089 individually licensed photos.

## Features

- Explore Menu opens a category picker; selecting a category jumps to that collection's dishes
- Dish-aware food photography with multiple image choices matched by dish type
- Full menu search and incremental show-more loading
- **All / Veg / Non-veg / Check with kitchen** dietary filter. Items whose names do not establish their ingredients are kept out of the Veg and Non-veg filters until the kitchen confirms them.
- Persistent customer accounts with email sign-up, sign-in, password reset and saved delivery details
- Shopping bag with quantity controls, server-calculated totals, delivery fee and free-delivery threshold
- Authenticated checkout with cash on delivery or Razorpay online payments
- Server-side payment signature and captured-payment verification
- Customer order history with payment and fulfilment status
- Olive, a multi-turn AI assistant for food details and recommendations
- Responsive light theme with hover states and animated section reveals
- Vanilla HTML, CSS and JavaScript for the frontend

## Run locally

Open index.html in a browser, or run:

    python -m http.server 8000

Then visit http://localhost:8000.

The AI chat endpoint runs as a Vercel serverless function under /api/chat. To test chat locally, use the Vercel CLI and configure GEMINI_API_KEY in your local environment.

## Connect Olive to Gemini

1. Create an API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. In the Vercel project for this repository, open **Settings → Environment Variables**.
3. Add **GEMINI_API_KEY** with the API key value. Keep it server-side; never put it in index.html or menu-data.js.
4. Add it to the Production environment (and Preview if you want preview deployments to use the bot), save, then redeploy.
5. The browser on GitHub Pages calls the Vercel chat function at **https://restaurant-website.vercel.app/api/chat**. If your Vercel production domain is different, set window.RESTAURANT_CHAT_ENDPOINT in the page to https://YOUR-VERCEL-DOMAIN/api/chat.

The API uses gemini-3.5-flash-lite by default. You can override it with the Vercel environment variable GEMINI_MODEL.

Olive can explain common food styles and suggest listed menu items. Exact recipes, allergens, cross-contamination and kitchen availability are not stored in this sample catalogue, so the bot is instructed not to guess.

## Customer accounts, ordering and payments

The customer account and order flow uses Supabase Auth, Supabase Postgres and a Vercel serverless order API. Online payments use Razorpay Standard Checkout. Passwords are handled by Supabase Auth; the browser never receives the Supabase service-role key or Razorpay secret.

### One-time setup

1. Create a Supabase project. In **SQL Editor**, run `supabase/schema.sql` from this repository.
2. In the Supabase dashboard, open **Authentication → URL Configuration**. Add the published website URL to the allowed redirect URLs. Enable email confirmation and configure the confirmation email sender before accepting customer registrations.
3. Edit `config.js` with your Supabase Project URL and the public anon/publishable key. These two values are intended for browser use. Do not put the service-role key in this file.
4. In the Supabase dashboard, confirm the restaurant's real menu prices. The current catalogue prices were generated as project placeholders and are not approved business prices.
5. Sync the approved visible menu into the `menu_items` table. With Node.js installed, set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in your terminal and run:

       node scripts/sync-menu-to-supabase.mjs

6. Create or activate a Razorpay merchant account. Start with Test Mode API keys. In Razorpay, enable automatic payment capture for the account and make sure the payment methods you intend to offer are active.
7. In **Vercel → Project → Settings → Environment Variables**, add the values from `.env.example`. Use the Supabase service-role key and Razorpay key secret only as server-side Vercel environment variables. Set `APP_ORIGINS` to the exact website origin, for example `https://tanshi2003.github.io`.
8. Deploy the branch to Vercel so `/api/orders` is live. Update `orderApiUrl` in `config.js` if the production API has a different domain.
9. Test sign-up, email confirmation, sign-in, profile updates, COD checkout, successful payment, failed payment and payment cancellation using Razorpay Test Mode.
10. Only after checking the menu, prices, delivery rules, address, operating hours and fulfilment process, set `MENU_PRICES_VERIFIED=true` and `ORDERS_ENABLED=true` in Vercel and redeploy. Switch to Razorpay Live Mode keys only after the merchant account is approved and test payments work.

### What the backend enforces

- Every order request requires a valid Supabase customer session.
- The order API reads prices from the Supabase `menu_items` table. It never trusts prices or totals sent by the browser.
- Database function `create_customer_order` creates the order and its line items in one database transaction.
- Razorpay orders are created server-side in paise. The browser receives only the public key ID and the generated gateway order ID.
- The server verifies the Razorpay HMAC signature, checks that the payment belongs to the stored order and confirms the captured payment amount before marking the order as paid.
- Customers can retrieve only their own order history. Database Row Level Security is enabled on customer order tables.
- `ORDERS_ENABLED` and `MENU_PRICES_VERIFIED` are deliberately false in `.env.example`. Live checkout remains blocked until the business has reviewed its menu and fulfilment details.

**Important business setup:** the current dish names, prices, restaurant identity, address, operating hours and delivery policy are project content, not verified details for a real operating restaurant. Replace or verify them before accepting payments or customer orders. Razorpay Test Mode does not collect real money. Live payments require an activated merchant account and Live Mode credentials.

## Deployment

GitHub Pages can publish the static frontend. The api/chat.mjs and api/orders.mjs serverless functions run on Vercel; a static GitHub Pages host cannot execute API routes. The frontend calls the configured Vercel endpoints.

## Files

    .
    ├── index.html
    ├── menu-data.js
    ├── config.js
    ├── account-checkout.js
    ├── README.md
    ├── api/
    │   ├── chat.mjs
    │   └── orders.mjs
    ├── supabase/
    │   └── schema.sql
    └── scripts/
        └── sync-menu-to-supabase.mjs

## Before going live

Confirm the restaurant identity, address, contact details, hours, menu prices, delivery policy and food photography before launch. Verify dietary labels and allergen details with the kitchen. Items marked Check with kitchen are intentionally excluded from Veg and Non-veg filters until confirmed. Keep live ordering disabled until the business has verified all details and tested the complete payment and fulfilment flow.
## Generate one unique photo for every menu entry

The repository includes a resumable GitHub Actions image generator. It creates one separate, dish-specific image file for each menu entry (including add-ons), checks image file hashes so identical files are not reused, updates the menu data with the local image path, and commits completed assets directly to `main`.

### One-time setup

1. Create a secret API key at [Pollinations](https://enter.pollinations.ai/). The current image-generation API requires an authenticated secret key; image calls spend from the account/key budget. Set a spending cap that you are comfortable with and restrict the key to the image model if possible.
2. In this GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Name the secret `POLLINATIONS_API_KEY` and paste the key value there. Do not paste it into chat, the website, or a committed file.

### Generate the images

1. Open the repository's **Actions** tab.
2. Choose **Generate unique dish photos**.
3. Click **Run workflow** on `main`. Leave the limit at `0` to generate all remaining images, or enter a smaller number to do a batch.
4. The workflow saves each image under `assets/dishes/`, updates `menu-data.js`, and commits completed batches to `main`. Rerun the workflow to resume; existing local images are skipped.

The default model is FLUX.1 Schnell at 640 × 480, then images are resized and compressed to JPEG (quality 78) before they are committed. The workflow uses a unique prompt and seed for each item and rejects identical image files. AI image generation is not guaranteed to reproduce every recipe perfectly, so review the resulting menu photos before using them commercially. Generated assets are AI-created and should be reviewed for accuracy.

**Cost note:** 1,089 separate images require 1,089 generation calls. The total charge depends on the live model price and your Pollinations account. The workflow does not run until you manually trigger it with your secret configured. It commits each completed batch to `main` and triggers the GitHub Pages deployment. It will stop if the provider rejects requests because of an exhausted budget or key permissions.

## Free dish image sourcing (no paid API)

The repository uses the Openverse public API to search for openly licensed photographs. Openverse permits anonymous API access, subject to rate limits. The downloader filters to CC0, Public Domain Mark, CC BY and CC BY-SA photographs, and searches by the exact menu-item name. It downloads unique images, records the creator/source/licence, and stores the credit list at `assets/dishes/ATTRIBUTION.md`.

### Run an image batch

1. Open **Actions → Source free dish photos**.
2. Select the `main` branch and run the workflow. The default batch is 25 dishes.
3. Open the run's **Summary** tab to see how many images were found, how many still need images, and how many had no suitable result.
4. Repeat batches to process the remaining dishes. To retry dishes previously marked with no matching result, choose the `retry_no_match` option.

No API key or payment is required. Openverse rate limits still apply. Some rare or very specific dishes may not have an accurately matched, openly licensed photograph; those are left on a neutral placeholder rather than assigned an unrelated food image. Review every photo and its licence before commercial use. Openverse itself cautions that licence metadata may not always be accurate.

The former paid Pollinations image-generation workflow has been removed. The 125 already-created local AI images are preserved; the remaining menu entries are now handled by the free Openverse workflow.


## Image progress and no-match dishes

The **Source free dish photos** GitHub Actions run has a **Summary** tab with the exact live counts:
- Unique local images ready
- Total catalogue entries still without a matched image
- Not searched yet
- Searched, no suitable openly licensed photo found
- Visible menu entries after hiding no-match dishes

Dishes marked `no-match` are hidden from the customer-facing category picker, menu results and Olive recommendations. Their records remain in `menu-data.js` with their IDs and `no-match` status, so they can be retried later by enabling the workflow's `retry_no_match` option. When a matching photo is found, the dish automatically returns to the visible menu.


## Olive AI food guide troubleshooting

Olive uses the Vercel serverless endpoint `api/chat.mjs` and Google Gemini. The Gemini API key must be configured only as the Vercel environment variable `GEMINI_API_KEY` for the Production environment. Do not add the key to this repository or any browser JavaScript. The default model is `gemini-3.5-flash-lite`; an optional `GEMINI_MODEL` variable can override it. Remove that override if an unavailable model was configured.

The endpoint supports `GET /api/chat` as a safe health check. It returns whether the server is deployed and whether the Gemini key is configured, without returning the key. Open `https://restaurant-website.vercel.app/api/chat` in a browser to check it. Expected healthy response has `configured: true`. A `configured: false` result means the Vercel key still needs to be added and the project redeployed.

On the GitHub Pages site, the browser calls `https://restaurant-website.vercel.app/api/chat`. If the actual Vercel project uses a different production domain, set `window.RESTAURANT_CHAT_ENDPOINT` in a small deployment config script to that project's `/api/chat` URL. The chat panel reports connection and API errors instead of hiding every failure behind a generic message.


## Vercel deployment for Olive

The project uses the Vercel **Other** framework preset (explicitly set by the root `vercel.json`). Static files are served from the repository root, and `api/chat.mjs` is deployed as the Node.js Web Handler at `/api/chat`. The chat endpoint supports GET health checks and POST Gemini requests. The Gemini key stays in the Vercel server environment as `GEMINI_API_KEY`.


### Current production chat endpoint

The GitHub Pages frontend uses the Vercel Production API endpoint:
`https://restaurant-website-psi-umber.vercel.app/api/chat`.
The frontend defines `CHAT_API_URL` and allows an optional `window.RESTAURANT_CHAT_ENDPOINT` override before the inline application script. Keep the API domain aligned with the current Production domain shown in Vercel → Project → Domains.


## Olive AI ordering agent (2026-12-14)

Olive now uses Gemini function calling and retrieval over the full customer-visible menu. The browser sends the available catalogue and live bag state; the server performs typo-tolerant fuzzy matching and supplies relevant menu candidates to Gemini. The model can request validated cart tools, and the browser applies only actions whose menu IDs exist and are currently available.

Website tools: add multiple dishes with quantities, set quantities, remove items, show the bag and open checkout. Olive can also display clickable dish suggestions. The customer bag persists in local storage on that browser. Dish requests with spelling mistakes are matched to canonical menu names; ambiguous requests should trigger a clarification rather than an automatic substitution.

**Integration limits:** table booking, WhatsApp ordering and live staff handoff are not connected. Customer ordering and payment are implemented in this branch, but remain disabled until Supabase, Razorpay, approved menu pricing and the restaurant's fulfilment process are configured.

## Current image audit (2026-12-14)

The catalogue contains 1,089 item records. Before this update, 604 entries had local image files with 604 unique recorded image hashes; 485 entries were already marked no-match and hidden. Four further source-title mismatches were rejected and hidden: Éclair (LG soundbar), Pancake with Ice Cream (plain pancake source title), Iced Caramel Latte (blackberry iced coffee source title), and Asian Rice Bowls (person-focused photo title). The visible menu contains 600 items after the audit. Rejected dish records remain in the data for future re-imaging; their photos are removed from the active menu and image manifest.
