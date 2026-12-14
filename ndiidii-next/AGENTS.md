<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Ndiidii Scents — project notes

Next.js 16 storefront. Postgres (Drizzle) is the catalog + orders + gift cards; the Google Sheet is seed-only. Repo is Cyriacus's fork; upstream is `christian10565/ndiidii_scents_app`. Work as an accepted collaborator.

### Environment / host quirks (Windows + git-bash)
- Shell is bash/MSYS, not PowerShell. `taskkill //F` gets mangled — use `MSYS_NO_PATHCONV=1 taskkill /F /PID <pid>`.
- MSYS curl reports `size 0` on gzipped responses — pass `--compressed`.
- Next dev refuses a 2nd server if one runs on :3000 — check first.
- Backgrounded `next start` from a shell often dies when the parent shell exits; prefer the already-running dev server on :3001/:3000 for live checks, or Playwright against it.
- **A `next start` you "killed" may still be running.** Killing the background shell does not kill the Node child tree on Windows, and the survivor keeps `.next` locked, so the next `rm -rf .next` fails with `Directory not empty` and the rebuild silently does nothing. Find it with `MSYS_NO_PATHCONV=1 wmic process where "name='node.exe'" get processid,commandline | grep -i "next start"`, then `MSYS_NO_PATHCONV=1 taskkill /F /T /PID <pid>`.
- `rm -rf .next` also wipes a running `next dev`'s cache (and can take the dev server down). Check for `next dev` before clearing it.
- `.env` holds secrets (gitignored). Never commit it. `.env.example` documents vars.
- **`NEXT_DIST_DIR=.next-verify npx next build`** builds into a separate dist dir, so you can verify a production build (and `next start` it on another port) while the user's `next dev` keeps running untouched. Defaults to `.next` when unset.

### Data
- Catalog: Postgres via `src/lib/catalog.ts` (Drizzle). The Google Sheet is seed-only (`scripts/import-catalog.ts`).
- The curated tab's real name is `" Curated Discovery Sets"` (LEADING space). `resolveTab()` fuzzy-matches tab names from sheet metadata — use it, don't hardcode.
- Product images rehosted on Cloudinary (cloud name `deejgpias`). `ProductImage` renders a bottle placeholder for missing images.
- Image URLs are edited in the admin dashboard (`image_url` per perfume); oils never render images (copyright).
- User accounts via Better Auth (email/password + Google OAuth, rate-limited, session cookie cache). Cart + wishlist are account-tied (Postgres `user_cart`/`user_wishlist`, `/api/me/cart` + `/api/me/wishlist`); guests fall back to localStorage; the wishlist is empty when signed out.
- Oils are read from the oils table only — `/oils/[slug]` serves `getOils()` and every other slug 404s (no fallback to `getPerfume()`; a perfume with no tier must never be sellable as an oil).

### Catalog metadata — edited in the admin dashboard
Descriptive columns are edited against Postgres via `/admin`; the sheet-enrichment
scripts (`list-perfume-gaps`, `derive-scent-profiles`, `write-perfume-batch`) are removed.

### Researching the metadata (what actually works)
- `web_search` / `web_extract` are Nous-managed and **fail without portal credits**. Do not assume they work.
- Browser automation (`browser_exec`) needs a one-time Chrome approval at `chrome://inspect/#remote-debugging` → "Allow remote debugging for this browser instance". Chrome Remote Desktop is a *different* page and does not count.
- `curl` to Google/DuckDuckGo/fragrance retailers returns JS challenges or Vercel security checkpoints. Don't bother.
- Google search via the browser works but **rate-limits fast** ("unusual traffic"). Space calls ~3.5s, batch ~8–12 queries, and fall back to `https://duckduckgo.com/?q=…&ia=web` when blocked.
- Don't call `wait_for_load()` after a Google query — its AI panel keeps `readyState` incomplete and the call times out. Use `goto_url()` + `sleep(3.5)` + `js('document.body.innerText')`.
- **Highest-yield sources for `inspired by`:** `pickmyclone.com/blog/<brand>-complete-guide` (one page maps an entire house), plus `sniffalike.com`, `thescentatlas.com`, `scentverdict.com`. Parse by document position (original heading → next clone entry), not by zip-ing two arrays — houses with two clones of one original desync index pairing.
- Note pyramids: Fragrantica, brand site, and `fragrances.com.ng` agree often enough to resolve by majority.

### Gotchas already solved (don't reintroduce)
- **Cart clobbering**: persist effect must be guarded by a `hydrated` flag; otherwise the initial EMPTY state overwrites localStorage before hydration reads it (empties cart on every nav).
- **Cart model**: line-based in `src/lib/cart.tsx`. `lines` holds perfume/oil sets by slug array — one line = one *complete* set. `discovery` holds curated sets. `addLine(kind, tier, items, qty)` appends a finished set (this is what the builders call); `toggleLine` is a legacy path that removes the slug from whichever line owns it, else adds it to an incomplete line or creates one; `canCheckout()` requires `items.length === BOX_SIZE` for every line.
- **Builders own their drafts**: `BuilderShell` / `OilBuilderShell` keep picks in React state and only write cart lines on `Add Set to Cart`. Do **not** go back to writing picks into the cart as they're clicked, and do not infer the working set as "the first line with fewer than four items" — that target moves as soon as a set fills, so clicks land in a different set than the one on screen. Symptoms when it regresses: cards that won't tick, the counter bouncing between two sets stuck at 3/4, and `Pick -1 More`.
- **Stale partial lines**: both builders fold leftover partial `perfume`/`oil` lines into the draft on load and delete them. Gate this on `lines.length > 0` (the cart hydrates *after* mount, so an effect that runs on the first render sees an empty cart and marks itself done), and filter adopted slugs to ones still in the catalogue or the counter and the slots disagree.
- **Builder badge units**: the tier badges count **sets in cart**, not items. Say so in the label ("3 sets in cart") — a bare "3 in cart" next to "4 of 4 selected" reads like a contradiction.
- **`useEffect` dep arrays must keep a constant length**. Values only used inside the effect (props like `byTier`/`oils`) go in a ref that's reassigned each render; adding them to the deps array throws "The final argument passed to useEffect changed size between renders" on hot reload.
- **Shop count**: the heading total is `filtered.length`. Don't derive it from the catalogue — it used to be computed from `initial.length`/`oils.length`, so it ignored every filter except Collection.
- **Shop notes filter**: raw sheet prose yields ~2,000 note fragments; `src/lib/notes.ts` canonicalises onto a fixed `CANONICAL` list (~105 chips). Extend that list to expose a note, and keep the Show more/Show less preview (12) — dumping 105 chips open is unusable.
- **Shop drawer backdrop**: `.shop__backdrop` is a child of the `.shop__layout` grid, so it needs `display: none` at base and `display: block` only inside the `max-width: 960px` query. Without the base rule it becomes a grid cell on desktop and pushes the product grid off-screen.
- **Cart badge stuck at 0**: context updates don't cross the header's `<Suspense>` boundary. `CartBadge` reads localStorage + listens for a `ndiidii-cart-change` event instead.
- **Checkout gating**: `CheckoutClient` renders incomplete sets with `x/4` and disables payment until `canCheckout()` passes.
- **Legacy migration**: `load()` reads old `drafts`/`oils` from localStorage and converts them into `lines` so existing carts still work.
- **Controlled qty input**: store the raw string in state, parse to number only on use (avoids uncontrolled→controlled warning on empty input).
- **Account-tied cart/wishlist**: the provider loads from `/api/me/<feature>` when signed in (promoting a non-empty guest state into an empty account), writes localStorage always (the header badge reads localStorage via `useSyncExternalStore`, NOT the context) plus a debounced PUT when signed in. Sign-out clears localStorage via a `prevUserId` ref flipping to null. The wishlist starts empty when signed out (account-only).
- **Login `minLength` trap**: a `minLength` on the password input applies in BOTH sign-in and sign-up modes, so a wrong short password is blocked by native validation before submit — no "Invalid email or password" error. Gate it: `minLength={mode === 'signup' ? 8 : undefined}`.
- **Auth hardening** (rate limit, session cookie cache, password policy, indexes) lives in `src/lib/auth.ts` + migration `0013`. Recipe: skill `nextjs-app-dev` → `references/better-auth-hardening.md`.
- **Dynamic routes** reading the sheet use `export const instant = false` (can't prerender). Routes reading searchParams need a `<Suspense>` wrapper.
- Build lint via standalone `tsc` is slow/noisy on Next's own .d.ts files — trust `next build`, not the standalone tsc.

### Payments (Paystack, REDIRECT flow)
- `PAYSTACK_SECRET_KEY` in `.env` (server-only, never frontend). `sk_test_` set → `isLive()` true + a test-mode banner shows on checkout. Unset/placeholder → mock mode (local `/checkout/mock` page).
- `src/lib/paystack.ts`: `initializeTransaction`, `verifyTransaction`, `toKobo` (₦×100). Routes: `/api/paystack/initialize`, `/api/paystack/verify`. `/checkout/callback` verifies server-side, clears cart on success.
- Order items + delivery ride on the receipt via `metadata.custom_fields` (`{display_name, variable_name, value}`).
- **VAT 7.5%** (`VAT_RATE`) added to every order total. Discovery sets ₦40,000 (`DISCOVERY_SET_PRICE_NGN`).
- Test card: `4084 0840 8408 4081`, any future expiry, CVV `408`.
- **Webhook built** — `/api/paystack/webhook`: verifies `x-paystack-signature` (HMAC-SHA512 of the raw body, secret key), then on `charge.success` finalises the pending order via the shared `finalizeOrder()` in `src/lib/orders.ts` (same amount-match check the callback uses). **Not live yet**: register `https://<your-domain>/api/paystack/webhook` in the Paystack dashboard.

### Gift cards + order ledger (Postgres)
- `src/lib/giftcard.ts`: codes `NDII-XXXX-XXXX`, balances in `gift_cards`. Redemption is a conditional `UPDATE … WHERE balance >= amount` (atomic, no double-spend) with an audit row in `gift_card_redemptions`.
- `src/lib/orders.ts`: a pending order is an `orders` row with `status='pending'` (written by `/api/paystack/initialize`); `finalizeOrder()` flips it to `'paid'` (shared by `/api/orders/record` + the Paystack webhook). Ledger writes are best-effort, never block a payment.
- `/gift-cards` page: buy → Paystack → reveal code on screen (virtual only; physical not built). Checkout applies a code to deduct from the total; Paystack charges the remainder, or nothing if fully covered (button then reads "Complete Transaction"). Delivery form stays required — we still ship physical decants.
- **Gift-card delivery gap (not built)**: the card is created only via the redirect callback (client `sessionStorage`). If the buyer closes the tab after paying, no card is issued and no email goes out — money taken, no code. Intended fix: on `charge.success` the webhook should issue the card AND email the code to the buyer ("once the paystack is a success, it sends an email to the user"). Email provider is not wired up yet — that's the blocker.

### Admin dashboard (`/admin`)
- Auth: shared `ADMIN_PASSWORD` env → signed HTTP-only cookie (`ndiidii_admin`, 7-day HMAC keyed on the password, so changing the password invalidates every session). No per-person admin accounts yet — Better Auth (already wired for the storefront) is the path if the client wants separate logins. Leave `ADMIN_PASSWORD` unset to lock everyone out.
- Admin sections: Products, Orders, Discounts, Gift cards, Blog, Newsletter, plus a Dashboard (analytics). Products does list/search/edit/add/delete.
- Reads/writes Postgres via `src/lib/admin-db.ts` (Drizzle). Writes go through `src/lib/admin-coerce.ts` (field whitelist + type coercion — non-numeric tier/price become null, never NaN). After a write, `revalidateTag('catalog', { expire: 0 })` makes the site re-read immediately.
- Products admin shows ALL rows — unsellable ones too (the shop hides them via `isSellablePerfume`; the admin must be able to fix them). Tier/Category are `<select>`s; Gender is free text.
- Oils have no editable Image field (copyright — oils never render images; `mapOils` nulls `imageUrl`).
- Route groups: storefront moved into `src/app/(store)/` (URLs unchanged), root layout is chrome-free, so `/admin/*` has no storefront header/footer. `(store)/not-found.tsx` = branded 404 with chrome; root `not-found.tsx` = bare fallback for admin/unmatched paths.
- Login page lives OUTSIDE `(dashboard)` so the auth gate can't redirect-loop on itself.
- **`instant = false` is required on `admin/(dashboard)/layout.tsx`**: `verifySession()` reads `cookies()` at the layout's top level, which under `cacheComponents: true` throws "runtime data during prerendering" without it (same as `/checkout`). Don't remove it to "make admin fast" — it's a blocking auth gate, not a perf opt-out.

### Database (Postgres + Drizzle — catalog migrated, sheet is now seed-only)
- DIY backend (no Supabase). Local dev = PostgreSQL 18 (choco), `ndiidii` DB, `DATABASE_URL` in `.env` (gitignored).
- `src/db/schema.ts` (23 tables: perfumes, oils, categories, curated_sets, curated_slots, orders, order_items, gift_cards, gift_card_redemptions, addresses, blog_posts, newsletter_subscribers, perfume_requests, coupons, site_discount, affiliates, referrals, user_cart, user_wishlist + Better Auth `user`/`session`/`account`/`verification`) + `src/db/index.ts` (lazy `getDb()`); migrations in `drizzle/`. Scripts: `npm run db:generate` / `db:migrate` / `db:studio`.
- **`catalog.ts` now reads Postgres** — same public getters, same `use cache` + `cacheTag('catalog')` + 5-min revalidate + static-PDP contract. Admin reads/writes Postgres via `src/lib/admin-db.ts` (replaces the deleted `admin-sheet.ts`). `snapshot.ts` deleted (the sheet-fallback is obsolete).
- **The Google Sheet is now a SEED source only.** `scripts/import-catalog.ts` reads it read-only and re-imports products + curated sets (`TRUNCATE … RESTART IDENTITY` first, so re-imports reset ids). The enrichment scripts (`scripts/write-*.mjs`, `merge-into-sheet.mjs`) and `apps-script/sync-on-edit.gs` are now obsolete — the admin dashboard is the editor.
- Done: catalog in Postgres, Better Auth (register/login + Google OAuth + hardening), storefront `/login` + `/account`, orders + gift cards off Redis, coupons + site-wide discount, blog + newsletter + admin analytics, wishlist (account-tied), account-tied cart, PDP cross-sell rails, request-a-perfume (public form + admin), categories + CSV import + customers (dashboard complete), scent quiz (placeholder), affiliate tracking + ledger, similar-scents rail, WhatsApp button. Remaining: email wiring (Mailtrap chosen — client to create account + verify domain), email verification/reset, gift-card email delivery, order tracking (delivery-partner API), affiliate payouts (bank rails). VPS deploy adds `npm run db:migrate` before `pm2 restart ndiidii`.

### Conventions
- Keep commit messages SHORT (user asks every time). **Ask before every `git push`** — never push autonomously.
- **Ask before committing to `main` or merging `dev`→`main`.** Work lands on `dev`; the user tests first, then says merge. (Learned the hard way — merged a 1,681-page prerender change straight to `main` without asking.)
- Design must match the mockups in `docs/` (Discovery Sets, Gift Cards). Reuse existing CSS vocab (oxblood accents, serif headings, black panels).
- Client prefers minimal, non-overengineered solutions.


### Routing / 404s
- **No catch-all route.** `src/app/not-found.tsx` is the global 404 and returns a real 404.
- The old `[...catchAll]/page.tsx` 200'd every unmatched path with "Coming soon", so missing assets rendered a full page instead of 404ing — the ten `/brands/*.png` in `BRAND_LOGOS` don't exist in `public/`, so that was 20 wasted page renders per homepage visit. `LogoCarousel` falls back to text names via `onError`, which is what the marquee shows today.
- Don't reintroduce a catch-all for placeholder pages; a 200 on a dead URL is a soft 404.
- **Deleting or renaming a route file breaks the next `next build`** ("Cannot find module '../../src/app/[...x]/page.js'" from `.next/types/validator.ts`) because the dev server's generated route types are stale and `tsconfig` includes `.next/types`. Fix: `rm -rf .next/types`, hit the dev server once so it regenerates, rebuild.

### Catalog snapshot (Redis) — removed
- `snapshot.ts` was deleted; the catalog reads Postgres directly (see "Database" section). No Redis fallback.

### Performance: page weight (Oct 2026 — done, and what is still deferred)
The catalog is `use cache`d with a 5-min window + `/api/revalidate`, so server
time was never the problem. The problem was how much of the catalog crossed into
the client. The sheet holds ~1,046 perfumes + 368 oils, ~764 bytes each.

Fixed:
- **Homepage** — `TierShowcase` handed the client the *whole* in-stock catalog and
  let `TierShowcaseTabs` `.slice(0,4)`. Now sliced server-side. `/` 694KB → 60KB.
- **Shop** — full `Perfume`/`Oil` objects went to `ShopShell`. Now projected via
  `src/lib/shopCards.ts` (`toPerfumeCard`/`toOilCard`): id, slug, name, brand,
  gender, imageUrl, inStock, tier|category, and `noteKeys`. `/shop` 950KB → 500KB.
- **Note filtering** — was re-parsing ~1,400 rows of note prose in the browser
  (`perfumeNotes` → `hasAnyNote` → `noteIndex`). Canonical note names are now
  computed once server-side into `noteKeys`; the client uses `hasAnyKey` /
  `noteIndexFromKeys`. Same chips, same filter results.
- **Discovery Sets** — the sheet has **253** complete sets; the listing rendered
  every one (719KB + 790 images). Now paged 24 at a time via `?page=` inside a
  Suspense boundary (static shell + request-time list). 719KB → 145KB.
- `ShopCard` takes a structural `CardProduct`, so /search and the builders can
  still pass full `Perfume`/`Oil` objects.
- **PDPs are now STATIC.** `perfumes/[slug]`, `oils/[slug]` and
  `discovery-sets/[slug]` export `generateStaticParams()` off the cached catalog
  and no longer set `instant = false`. 1,681 pages prerendered; TTFB 5–10ms;
  links prefetch. `dynamicParams` stays default (true) so sheet rows added after a
  build still render on demand.
  - `getPerfume(slug)` now derives from `getPerfumes()` instead of calling
    `readCatalog()`. With one cold `use cache` entry per slug, the old shape did
    ~1,046 sheet reads + ~1,046 × 858KB Redis/disk snapshot writes **per build**
    (12+ min of prerendering, before the fix).
  - Prerendered client components must not read `Date.now()` — Next 16 refuses it
    at build ("encountered the unstable value"). `PerfumeCartSet`/`OilCartSet`
    fallback line ids are now stable strings; `Date.now()` there was also a
    hydration mismatch waiting to happen.
  - `params` must be awaited INSIDE a `<Suspense>` boundary. The page renders
    synchronously and passes the `params` promise to an async child; reading
    `await params` in the page itself trips Next 16's `instant-shell-url-data`
    error in dev ("shell can't paint until the URL is known"). Fix is the
    boundary, NOT `instant = false` — that would throw away the static pages.
    Longest-running example: `src/app/perfumes/[slug]/page.tsx`.
  - Cart panels get `ProductRef[]` (slug/name/imageUrl) filtered to the **same
    tier** — the panel only renders `linesFor('perfume', tier)` and builder lines
    are single-tier. Whole catalog = 205KB per page; same-tier = ~95KB avg.
  - Build cost: ~15–20 min, ~140MB of HTML (482MB with `.rsc`). Don't be
    surprised; don't "fix" it by dropping generateStaticParams.
  - **Sheet changes:** edits revalidate (≤5 min, or instantly via the Apps Script
    ping to `/api/revalidate` — verified HIT→MISS). New products render on demand
    (`dynamicParams: true`) but stay non-static and unprefetchable until a
    redeploy; deleted ones 404 on revalidation. A Vercel Deploy Hook on a daily
    cron would promote new products automatically — **deferred, not built.**

Still deferred (do these next time):
1. **Product images.** `cloudinaryThumb` asks for `w_900&h_900` for grid cards.
   Measured on one asset: raw 110KB → w900 53KB → w400 17KB. No `srcset`, no
   width/height (CLS). Add a `sizes`-aware srcset and `fetchPriority="high"` on
   the first row.
3. **CSS is one global bundle.** All 11 stylesheets are imported in the root
   layout — 63KB on every route, including PDP/shop which need a fraction of it.
4. **The real ceiling:** the shop ships all 1,414 rows and filters in the browser.
   Fine at this size; the durable fix is server-side filtering + pagination
   (searchParams), which also removes the 500KB payload entirely.
5. **PDP payload follow-up:** the ~95KB is still mostly `ProductRef` data. Storing
   name+image on the cart line at add-time (instead of resolving slugs against a
   shipped list) would take each product page to ~40KB.
6. `/checkout` still sets `instant = false`. It is client-cart driven, so it could
   be static too — never got round to it.
