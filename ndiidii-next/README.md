# Ndiidii Scents

Next.js 16 storefront for Middle Eastern perfume decants. Self-hosted **Postgres**
(Drizzle ORM) for the catalog, orders, gift cards, blog and newsletter; **Better Auth**
for accounts; **Paystack** for payments. The Google Sheet is a **seed source only** —
everything is edited through the `/admin` dashboard.

Cart state is line-based. A `line` is one complete set of `BOX_SIZE` (4) products.
Builders keep in-progress picks in local state and only push a line once a set is
complete, so a half-built set never exists in the cart and can't block checkout.
Discovery sets stay separate, complete-only entries.

Cart + wishlist are **account-tied**: signed-in users persist to Postgres
(`user_cart`/`user_wishlist`, via `GET`/`PUT /api/me/cart` + `/api/me/wishlist`); guests
fall back to localStorage. The wishlist is account-only (empty when signed out); the
cart keeps a guest fallback so guests can still check out.

## Stack

| Concern | Choice |
| --- | --- |
| App | Next.js 16 (App Router, Turbopack, `cacheComponents`) |
| Database | Postgres on the Hostinger VPS · Drizzle ORM · migrations in `drizzle/` |
| Auth | Better Auth — email/password + Google OAuth, rate-limited, session cookie cache |
| Payments | Paystack redirect flow — server-side pricing, webhook |
| Images | Cloudinary (oils never render images — copyright rule) |

## Features

**Built**
- Shop + product pages (perfumes, oils, discovery sets) — static PDPs, URL-driven filters
- Collection builders (perfume sets per tier, oil sets)
- Accounts — sign up/sign in, order history, saved addresses, checkout auto-fill
- Gift cards (Postgres balances + redemption)
- Discounts & coupons — codes *and* a site-wide discount, with start/expiry dates
- Blog (public + WYSIWYG admin editor)
- Newsletter (subscriber capture; sending deferred until an email provider is chosen)
- Wishlist (hearts on cards + PDPs, header count, `/wishlist` page — account-tied, clears on sign-out)
- Cross-sells ("You may also like" rails on product pages)
- Similar scents (note-match rail on perfume pages)
- Request-a-perfume (public form + admin Requests screen)
- Scent Quiz (multi-step quiz → recommendations; placeholder questions)
- Affiliate links (referral tracking + commission ledger; payouts client-side)
- WhatsApp chat (floating button, needs the client's number)
- Admin dashboard (products, categories, CSV import, orders, customers, discounts, gift cards, blog, newsletter, requests, analytics)

**Not built yet** (deferred — scope and prices in `docs/PRICING-EXTRAS.md`)
- Email sending (receipts, password reset, gift-card code delivery) — Mailtrap chosen, blocked on the client creating the account + verifying the domain
- Email verification (`requireEmailVerification`) — deferred until email is wired
- Order tracking — conditional on the delivery partner's API
- Affiliate payouts — bank rails + KYC are client-side

## Run it

```bash
npm install
cp .env.example .env     # fill it in
npm run db:migrate       # apply migrations
npm run dev              # http://localhost:3000
```

## Setup

1. **Postgres** (local or the VPS) + `DATABASE_URL` in `.env`.
2. `npm run db:migrate` — creates the schema.
3. `npx tsx scripts/import-catalog.ts` — seeds the catalog from the Google Sheet (read-only, re-runs truncate + reset ids).
4. `ADMIN_PASSWORD`, `BETTER_AUTH_SECRET`, `PAYSTACK_SECRET_KEY` in `.env` (plus `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `NEXT_PUBLIC_GOOGLE_ENABLED=true` for Google sign-in).

The catalog is read through `src/lib/catalog.ts` → Drizzle, with the same `use cache` +
`cacheTag('catalog')` + 5-minute revalidation + static-PDP contract it had on the sheet.
Admin writes call `revalidateTag('catalog', { expire: 0 })` so edits appear immediately.

## Shop filters

All filter state lives in the URL (`?tier=2&gender=women&notes=Vanilla`). `ShopShell`
filters the server-delivered catalogue client-side. Adding a filter means touching
`Filters`, `readFilters`, `writeFilters`, `countActive`, the filter in `ShopShell`, and a
`Section` in `FilterPanel`. The heading count is `filtered.length` — never the catalogue size.

**Notes filter** — the sheet stores notes as prose; `src/lib/notes.ts` maps each fragment
onto a fixed `CANONICAL` ingredient list (~105 chips) and drops anything that doesn't map.
Mapping runs once per product on the server (`notesFromParts` → `noteKeys`); the client
never re-parses prose.

## Page weight

The catalogue is ~1,046 perfumes + 368 oils; the recurring risk is shipping the whole
thing where a slice is needed. Measured HTML per route (minified, before gzip):

| Route | HTML | Why |
| --- | --- | --- |
| `/` | ~60KB | Tier tabs get 4 products per tier, sliced server-side |
| `/shop` | ~500KB | All rows as lean cards — the cost of client-side filtering |
| `/discovery-sets` | ~145KB | 24 sets per page (253 complete sets exist) |
| `/perfumes/[slug]` | ~95KB | Static — 1,046 pages prerendered at build |
| `/oils/[slug]` | ~90KB | Static — 368 pages prerendered |
| `/discovery-sets/[slug]` | ~30KB | Static — 253 pages prerendered |

Rules that keep it small: **never pass a full `Perfume`/`Oil` array to a client
component** that doesn't render those fields (project through `src/lib/shopCards.ts`
first); **slice on the server, pass the slice**; **paged listings inside a Suspense
boundary**. Next 16 prefetches links on hover, so an oversized route is also a slow
*navigation*.

### Product pages are prerendered

`/perfumes/[slug]`, `/oils/[slug]`, `/discovery-sets/[slug]` export `generateStaticParams()`
off the cached catalogue. `params` is read inside a `<Suspense>` boundary (Next 16's
`instant-shell-url-data`); `dynamicParams` stays default (true) so a row added after the
build renders on demand. `getPerfume(slug)` derives from `getPerfumes()` — a per-slug
`readCatalog()` was fatal at build time (one cold cache entry per slug, 12+ min). Build
cost ~1,681 pages / ~15–20 min.

**Freshness:** edits revalidate ≤5 min (or instantly on `revalidateTag`); new products
render on demand but stay non-static until a redeploy; deleted ones 404.

## Collection builder

`/collection-builder` (perfumes per tier) and `/collection-builder/oils` (any four oils)
share one model: picks live in local state, `Add Set to Cart` calls `addLine()` with the
complete set and clears the draft. Nothing partial reaches the cart. Leaving the page
loses the draft (deliberate). Set price is per-set from `TIER_BOX_PRICE_NGN` /
`OIL_SET_PRICE_NGN`, matching what the cart charges.

## Payments & gift cards

- **Paystack redirect** (`src/lib/paystack.ts`): `/api/paystack/initialize` reprices the
  cart server-side (the client's prices are never trusted) and parks a `pending` order in
  Postgres; `/checkout/callback` + the webhook finalise it via `finalizeOrder()`.
- **Webhook** — `/api/paystack/webhook` verifies `x-paystack-signature` (HMAC-SHA512 of
  the raw body) and finalises on `charge.success`. **Register it in the Paystack dashboard**
  (`https://<domain>/api/paystack/webhook`) or it never fires in prod — the redirect
  callback works regardless, so it's a safety net, not a launch blocker.
- **Discounts** — coupon codes and a site-wide discount are applied server-side in
  `/api/paystack/initialize`; they stack, and the charge reflects the discounted total.
- **Gift cards** — Postgres balances, atomic conditional-update redemption (no
  double-spend), audit rows in `gift_card_redemptions`.
- **Gift-card delivery gap (not built):** the code is revealed on screen after payment;
  if the buyer closes the tab, no code is emailed. Fix is on `charge.success` → email the
  code. Blocked on the email provider.

## Routing & 404s

No catch-all route. `src/app/not-found.tsx` is the global 404 (a real 404 status). The
old `[...catchAll]` 200'd every unmatched path ("soft 404" for crawlers) and turned ten
missing `/brands/*.png` into full page renders — don't reintroduce it. Deleting/renaming
a route leaves stale `.next/types`; `rm -rf .next/types` + hit the dev server once.

## Where things live

| What | File |
| --- | --- |
| Copy, nav, plans, brand list, footer | `src/config/site.ts` |
| Business rules (box size, tier/oil prices, shipping, VAT) | `src/lib/store.config.ts` |
| Catalog read helpers (cached, Drizzle) | `src/lib/catalog.ts` |
| Row → product mapping (sheet seed) | `src/lib/mappers.ts` |
| Lean shop-card projection | `src/lib/shopCards.ts` |
| Shop filter shape (URL ↔ object) | `src/lib/shopQuery.ts` |
| Note normalisation | `src/lib/notes.ts` |
| Pricing (pure quote + server pricing) | `src/lib/quote.ts`, `src/lib/pricing.ts` |
| Orders / gift cards / coupons / site discount / analytics | `src/lib/orders.ts`, `giftcard.ts`, `coupons.ts`, `site-discount.ts`, `analytics.ts` |
| Schema + migrations | `src/db/schema.ts`, `drizzle/` |
| Seed/import script | `scripts/import-catalog.ts` |

`FEATURES` in `src/config/site.ts` toggles out-of-scope sections (subscription, wishlist,
account, guide, affiliate, requestPerfume) off.

## Deploy (Hostinger VPS)

Standalone build + pm2. See `docs/VPS-CUTOVER.md` for the full cutover notes. The
essential release sequence:

```bash
git pull
set -a && . ./.env.production && set +a && npm run db:migrate
npm run build && pm2 restart ndiidii
```

If a build dies with `ENOTEMPTY: directory not empty, rmdir .../.next/...`, clear the
stale build dir and rebuild: `pm2 stop ndiidii && rm -rf .next && npm run build && pm2 start ndiidii`.
