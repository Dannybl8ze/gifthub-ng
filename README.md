# GiftHub NG

A full-stack e-commerce prototype for a Nigerian gift shop. Products are organised across two independent dimensions — **consumer groups** (Students, Corporate Workers, Health Workers, Religious Groups, Couples & Families, Children & Kids) and **special occasions** (Valentine's Day, Wedding Anniversary, Birthdays, Christmas & Easter, Graduation, Mother's & Father's Day). A single product can belong to many of each.

## Stack

- **Next.js 15** (App Router, React 19, TypeScript) — use Node.js 20.9 or newer
- **Tailwind CSS** with a warm coffee/gold palette + Rubik / Nunito Sans typography
- **PostgreSQL** (Supabase, or Amazon Aurora DSQL) for orders and support messages — optional; the shop still runs without it

## Getting started

```bash
npm install
npm run dev
```

Then open **http://localhost:3000**.

### Optional: environment variables

Copy `.env.example` → `.env.local` and fill in what you need (database, admin sign-in, AI assistant). Everything can be left blank.

```bash
cp .env.example .env.local
```

> `.env` files are intentionally not committed.

## Pages

| Route | What it does |
|---|---|
| `/` | Hero, date-aware upcoming occasion banner, group + occasion grids, featured products |
| `/groups` | All consumer groups |
| `/occasions` | All occasions |
| `/shop` | Product listing with sidebar search + filters (`?q=…&group=…&occasion=…`) — all three combine |
| `/shop/[slug]` | Product detail with quantity selector, "for" + "perfect for" chips |
| `/cart` | Cart with quantity controls, delivery fee, subtotal |
| `/checkout` | Guest checkout — name, email, phone, address, state, delivery notes, payment method (placeholder) |
| `/orders/[id]` | Order confirmation with summary + delivery details (shown in the browser that placed the order) |
| `/support` | Customer support — WhatsApp/email/phone, FAQ accordion, contact form |
| `/admin/login` | Admin sign-in (every other `/admin` route redirects here until signed in) |
| `/admin` | Admin overview — KPIs and latest orders |
| `/admin/products` | Product CRUD list |
| `/admin/products/new` | Create product (with image upload from device or URL) |
| `/admin/products/[id]` | Edit product |
| `/admin/categories` | Read-only view of all groups and occasions |
| `/admin/orders` | Orders from the database, with a detail view and status changes |
| `/admin/support` | Support inbox from the database — messages from the `/support` form, with resolve/reopen |

A floating WhatsApp button (bottom-right, hidden on `/admin`) is available site-wide via `components/whatsapp-button.tsx`, with the gift assistant launcher just above it (see [Gift assistant](#gift-assistant)).

Search is available two ways: a live typeahead in the navbar (`components/search-bar.tsx`, click the search icon on desktop or open the mobile menu) that shows up to 5 matching products as you type, and a plain search field in the `/shop` sidebar that combines with the group/occasion filters via the URL (`?q=…`). Both match against product name + description client-side — there's no backend involved given the catalogue's size.

## How the data layer works (prototype)

- **Categories** (groups + occasions) live in `lib/mock-data.ts`. They're constants shared between the storefront and admin.
- **Products** are seeded from `mock-data.ts` and become editable from the admin via `lib/admin-store.ts`, which persists CRUD changes to `localStorage`. Use *Reset to seed* on `/admin/products` to wipe local edits.
- **Cart** state lives in `lib/cart-context.tsx` (React context + `localStorage`). It persists across pages and tabs in the same browser.
- **Orders** are sent to `POST /api/orders`. The server validates them, takes every price from the catalogue (never from the browser), and saves them to the database. A copy stays in the customer's browser for the confirmation page.
- **Support messages** are sent to `POST /api/support` and saved the same way. Contact details (WhatsApp number, email, phone, FAQ copy) live in `lib/support-data.ts`.

Products are the one thing still held in code and `localStorage`; moving them into the database is the next data step.

## Database

Orders and support messages live in PostgreSQL on Supabase. **Setup steps: [`docs/supabase-setup.md`](docs/supabase-setup.md).** Table definitions are in `db/schema.sql`; the limited role the website signs in as is in `db/supabase-access.sql`. The code can also use Amazon Aurora DSQL instead ([`docs/database-setup.md`](docs/database-setup.md)); if both are configured, DSQL is used.

| Situation | What happens |
|---|---|
| No database configured | Orders and messages aren't stored. The customer is told so and given a ready-written WhatsApp message. `/admin` shows a "No database is connected" notice and this browser's data only |
| Database connected | Saved to the database; the admin screens read from it |
| Database connected but unreachable | The customer sees an error, keeps their cart, and is never told it worked. The reason is logged as `[db] …`, without customer details |

- **Sign-in to the database.** On Supabase the site uses its own limited role, with a random password held only in `DATABASE_URL`, and checks the server's certificate on every connection (`lib/db/supabase-ca.ts`). On DSQL no password exists: each connection signs a short-lived token using an AWS role that Vercel assumes through OIDC (`DSQL_ROLE_ARN`).
- **Daily check.** Supabase pauses free projects after a week without activity, so Vercel calls `/api/keep-alive` once a day (`vercel.json`).
- **Access.** `/api/admin/orders` and `/api/admin/support` check the admin session cookie themselves (the middleware only covers `/admin` pages). There is no public endpoint that returns an order.
- **Abuse limits.** 10 orders per hour and 5 support messages per 10 minutes per IP, counted in memory per serverless instance, so they slow abuse rather than stop it.
- **Local development.** Point `DATABASE_URL` at any PostgreSQL and run `db/schema.sql` on it.
- **No notifications yet.** Nobody is emailed when an order arrives; check `/admin`.

## Accepted features (vs the brief)

- [x] Consumer group filter shows correct products per group
- [x] Occasion filter shows correct products per occasion
- [x] A product can belong to multiple groups/occasions simultaneously
- [x] Cart persists across page navigation
- [x] Checkout captures customer name, email, delivery address, and selected payment method
- [x] Order confirmation shown after submission
- [x] All pages are mobile-responsive
- [x] Nigerian Naira (₦) as default currency
- [x] Full admin CRUD for products + categories + orders

## Scope notes

- Payment is a **placeholder** — no real card processing. The form captures a method choice (card placeholder / bank transfer / cash on delivery) and stores it with the order.
- Customers are **guest-only** — no accounts. They enter their details at checkout.
- The admin console is protected by a single-admin sign-in (see below).
- Image upload in the admin uses a base64 data URL stored in `localStorage` (sufficient for a prototype). Production needs object storage such as Amazon S3.

## Admin sign-in

Everything under `/admin` requires a signed-in session. `middleware.ts` checks a signed, HttpOnly cookie (8 hours) and sends anyone else to `/admin/login`. The credentials live in environment variables, not in a database:

| Variable | What it is |
|---|---|
| `ADMIN_EMAIL` | The email address you sign in with |
| `ADMIN_PASSWORD_HASH` | A scrypt hash of your password |
| `ADMIN_SESSION_SECRET` | Random string (32+ characters) that signs the session cookie |

Run `node scripts/admin-credentials.mjs` in your own terminal. It asks for a password and prints the hash and secret. Set all three variables in Vercel (Settings → Environment Variables) and redeploy. For local use, put them in `.env.local`.

- **Locked until configured.** If any variable is missing, `/admin` stays locked and the login returns "isn't configured yet".
- **Sign everyone out** by changing `ADMIN_SESSION_SECRET`. **Change the password** by generating a new hash.
- **Limits.** The failed-attempt brake is in memory, so it only slows guessing on serverless hosting. Use a long password: it protects customer names, phone numbers and addresses once the database is connected.

## Gift assistant

A chat widget on every page except `/admin` (`components/assistant-widget.tsx`, launcher above the WhatsApp button). Visitors can ask for gift ideas ("a gift for a nurse under ₦30,000") or shop questions (delivery, payment, damaged items), and get answers plus product cards linking to `/shop/[slug]`. It talks to `app/api/assistant/route.ts`, which works in one of two modes, and the widget header always says which one is live:

| Mode | When | What answers |
|---|---|---|
| **AI assistant** | Bedrock credentials are set | An Amazon Bedrock model (Converse API) with the catalogue, FAQ and contact details in its prompt |
| **Gift finder · simple matching** | No credentials, or a model call fails | A keyword matcher (`lib/assistant/basic.ts`) over the same catalogue and FAQ. No AI, no cost |

**Switching AI on.** In Vercel (Settings → Environment Variables) add `BEDROCK_API_KEY` (or the `BEDROCK_ACCESS_KEY_ID` + `BEDROCK_SECRET_ACCESS_KEY` pair), plus `BEDROCK_REGION` and `BEDROCK_MODEL_ID` if the defaults in `.env.example` don't match the model your account was approved for, then redeploy. Remove the key to switch back. A failed model call (access denied, throttling, 15 s timeout) silently falls back to simple matching, and the reason (status code only, never the visitor's text) is written to the server log.

**Guard rails.**
- The model only knows what `lib/assistant/knowledge.ts` puts in its prompt. It can't see orders, accounts or payments and is told to hand those to WhatsApp/email.
- Product cards come from the model's `PRODUCTS:` line, checked against the in-stock catalogue, so it can't surface a product or price that doesn't exist. Prices on cards are the catalogue's, not the model's text.
- Messages are capped at 400 characters, the last 8 turns are sent, replies at 400 tokens, and `/api/assistant` allows 20 messages per IP per 10 minutes. That counter is in memory per serverless instance, so it slows abuse rather than stopping it: **set an AWS Budget alert on the Bedrock account** as the real spending cap.
- Cross-site POSTs (Origin that isn't this site) are refused.

**Scope.** The catalogue it knows is the seed catalogue in `lib/mock-data.ts`. Products edited in the admin console live in that browser's `localStorage` and aren't visible to the server until products move to the database. The delivery fee lives in one place, `lib/pricing.ts`, shared by the cart, checkout and the assistant.

## File map

```
app/
  layout.tsx, globals.css, page.tsx        # root + home
  groups/page.tsx                          # all groups
  occasions/page.tsx                       # all occasions
  shop/page.tsx                            # listing + filters
  shop/[slug]/page.tsx                     # product detail
  cart/page.tsx
  checkout/page.tsx
  orders/[id]/page.tsx                     # confirmation
  support/page.tsx                         # customer support
  admin/layout.tsx
  admin/page.tsx                           # dashboard
  admin/products/page.tsx                  # list
  admin/products/new/page.tsx              # create
  admin/products/[id]/page.tsx             # edit
  admin/categories/page.tsx
  admin/orders/page.tsx
  admin/support/page.tsx                   # support inbox
  api/assistant/route.ts                   # gift assistant endpoint (AI or simple matching)
  api/orders/route.ts                      # place an order
  api/support/route.ts                     # send a support message
  api/keep-alive/route.ts                  # daily database check (vercel.json)
  api/admin/{orders,support}/route.ts      # admin: list and update (session required)
components/                                 # navbar, footer, product-card, product-form, icons,
                                             # whatsapp-button, assistant-widget, search-bar, etc.
db/                                         # schema.sql, supabase-access.sql, dsql-access.sql
docs/supabase-setup.md                      # Supabase + Vercel setup steps
docs/database-setup.md                      # the same for Aurora DSQL
lib/
  assistant/                                # knowledge (prompt), basic (matcher), bedrock, respond, types
  db/                                       # client (connection + sign-in), orders, support
  validate.ts, order-builder.ts             # server-side checks and pricing
  admin-guard.ts, http.ts                   # session check, origin check, rate limit
  mock-data.ts                              # groups, occasions, seed products
  types.ts                                  # shared TS types
  format.ts                                 # ₦ formatter, date formatter
  cart-context.tsx                          # cart + this browser's copy of orders
  admin-store.ts                            # admin products store
  admin-data.ts                             # admin lists from the database
  support-data.ts                           # support contact info + FAQ content
  support-store.ts                          # browser-only inbox, used when no database is connected
  supabase.ts                               # unused leftover client
```
