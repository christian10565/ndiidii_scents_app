# Ndiidii Scents — Agreed Pricing & Delivery Notes

**These are the agreed prices.** Source of truth is `docs/ndiidii_scents_pricing.xlsx`
(the sheet handed over). This file mirrors it and adds only what a spreadsheet cannot hold:
delivery order, hard dependencies, and the risks that cost money if mishandled.

Dec 2026 · repo `dev` @ `e12125d` · prices in Naira.

---

## 1. Agreed prices

| # | Feature | ₦ | Needs dashboard? |
|---|---|---|---|
| 1 | **Dashboard** — products, categories, CSV import, images, orders, customers | 50,000 | *is* the dashboard |
| 2 | **Accounts** — sign in, profiles, order history, customer database | 50,000 | Yes |
| | **Subtotal — Dashboard + Accounts (foundation)** | **100,000** | |
| 3 | Affiliate program | 25,000 | Yes (and accounts) |
| 4 | Blog section | 20,000 | Yes |
| 5 | Discounts and coupons | 18,000 | Yes |
| 6 | Scent Quiz | 18,000 | Yes |
| 7 | Email notifications | 15,000 | Yes |
| 8 | Order tracking — **conditional** | 15,000 | Yes |
| 9 | Upsells and cross-sells | 15,000 | Yes |
| 10 | Wishlist | 15,000 | Yes (and accounts) |
| 11 | Request a perfume | 12,000 | Yes |
| 12 | Newsletter form | 12,000 | Yes |
| 13 | Related Products | 10,000 | Yes |
| 14 | Perfume subscriptions — marketing section only | 7,000 | No |
| 15 | WhatsApp live-chat button | 5,000 | No |
| | **Everything else** | **187,000** | |
| | **Total, everything** | **287,000** | |
| | Total, without order tracking | 272,000 | |
| | Current website (already paid) | 150,000 | |
| | **Total, with current site (everything)** | **437,000** | |
| | Total, with current site (without tracking) | 422,000 | |

---

## 2. The one dependency the sheet hides

**Accounts (#2) cannot ship without email (#7).**

Password reset and email verification *are* the email service. On the sheet they are two
lines ordered 2 and 7, which reads as if accounts is self-contained. It is not. Three ways
out, pick one **before** work starts:

- **Preferred:** treat #7 as part of the foundation — deliver accounts only once receipts and
  reset emails work. Price unchanged; the invoice order just differs.
- Get her written agreement that accounts ship **without** password reset until #7 is bought.
  Honest, but she will call it a bug within a week.
- Absorb the email work into the ₦50,000 accounts line and charge #7 when the *notification*
  templates (order confirm, shipped, gift-card code) are added. Closest to reality.

Do not discover this in week two. It is the single most likely source of an unpaid argument.

---

## 3. Delivery order

Dependencies first, then value. Within the foundation, dashboard before accounts: the
customer and order screens are what make accounts visible at all.

1. **Foundation** — platform move, dashboard (#1), accounts (#2)
2. **Email (#7)** — immediately after, regardless of invoice order, because #2 depends on it.
   It also closes the live bug where a gift-card buyer who closes the tab is charged and
   never receives a code.
3. **Discounts (#5)** — next, while the payment path is still fresh in mind.
4. **Related Products (#13) → Upsells (#9) → Scent Quiz (#6) → Blog (#4)**
5. **Wishlist (#10), Request a perfume (#11), Newsletter form (#12)**
6. **Order tracking (#8)** — only when the delivery partner's docs and API are in hand
7. **Affiliate (#3)** — last. Needs order volume to be worth anything and payout rails to be lawful.
8. #14 and #15 are half-days each; do them whenever convenient.

---

## 4. Where the money is at risk

Four items in this list can turn a paid job into a loss. None of them are about screens.

**Discounts (#5) — ₦18,000, and it says "Paystack total rewrite."** Correct, but the reason
matters: pricing here is server-authoritative. `/api/paystack/initialize` rebuilds the cart
from the catalogue and writes `order:pending:<ref>`; `/api/orders/record` trusts only that
hash. A coupon **must** join that path or it is a client-side price override — free
discounts for anyone who opens devtools. It also has to coexist with the gift-card
arithmetic already in the `refund` route. This is the highest-risk-per-naira line on the
sheet; do not let its small number make it a rushed job.

**The cutover.** Live gift-card balances are in Upstash Redis. Moving them to Postgres needs
a purchase freeze and a reconcile pass, or somebody loses a card balance. Half a day of
planning, and it is not in any line item.

**Email deliverability (#7).** "Sends from my machine" and "lands in Gmail" are different
problems. Domain verification plus SPF/DKIM/DMARC on her own domain. She must buy a domain —
a `vercel.app` subdomain cannot be a sending identity.

**cPanel Node + Postgres.** The standalone `server.js` under Passenger needs a small
connection pool (5–10) and a restart policy. No pool means a traffic spike exhausts Postgres
connections and 500s the store. `cPanel`'s own PostgreSQL installer is RHEL-family only; on
Ubuntu, `apt install postgresql` works fine and costs nothing extra — you only lose
phpPgAdmin, which a Node app never uses.

**Note on the rate:** these prices are well under what the first site was charged for
comparable work. Nothing about that changes now. What protects you is **scope lock** — the
"Not included" list below — not the price.

---

## 5. Scope — what these prices do not buy

Written down now so it is not renegotiated later:

- **Real recurring subscriptions.** Paystack Plans, dunning, subscription management,
  subscription webhooks. Buildable, but monthly decant fulfilment is recurring *physical
  operations* she has no system for. She runs 20–30 subscribers by hand before anyone writes
  billing code.
- **Affiliate payouts.** The ledger is buildable; paying commissions needs bank rails and an
  answer on tax/KYC. #3 buys the system, not the payouts.
- **Multi-user roles.** One admin account. Staff permissions are extra.
- **Bulk price editing.** "Raise everything 10%" across 1,400 products. Not in #1.
- **Domain, hosting, VPS upgrades.** Hers.
- **Content.** Product copy, blog posts, email templates copy, images beyond the automated
  scraper.

The dashboard line (#1) covers the screens for products, categories, CSV import, images,
orders and customers. It does **not** include the blog editor (that is #4) or newsletter
management (that is #12). Accounts (#2) owns the customer *data model*; the dashboard owns
the customer *screens*. That split is what keeps #1 and #2 from being argued over twice.

---

## 6. Monthly cost to her

**₦0.** Everything runs on a free plan at her volume.

| | |
|---|---|
| **Domain** — the only mandatory spend, required for email sending | **₦15,000–₦25,000 / year** |
| Email — receipts and newsletter | Mailtrap (chosen): 1,000/mo free → ₦0 |
| Images | Cloudinary free, already live → ₦0 |
| Backups | Backblaze B2, first 10GB free → ₦0 |
| Search | Postgres full-text → ₦0 |
| Payments | Paystack 1.5% + ₦100, capped ₦2,000/txn — already live |

Upgrade trigger, in her terms: past roughly **600 orders/month**, email starts at
₦20,000–₦28,000 monthly. Good problem to have.

---

## 7. Milestones

1. **Foundation accepted when** accounts and the dashboard are live on her VPS **and she has
   added a product herself, unaided.** That second condition is the real test — it also shows
   you within a fortnight whether she will use the thing.
2. Then #3–#15 per the delivery order in §3, invoiced as each ships.

Order tracking (#8) is invoiced only when it is delivered — not upfront. It stays conditional
on the delivery partner's documentation and API being provided.

---

## 8. Delivery status (living — update as features ship)

**Shipped**

| # | Feature | Notes |
|---|---|---|
| 1 | Dashboard | products, orders, images, categories, CSV import, customers ✓ (complete) |
| 2 | Accounts | sign in/up, order history, saved addresses, checkout auto-fill |
| 3 | Affiliate | referral links + tracking + commission ledger — payouts client-side (bank/KYC) |
| 4 | Blog | public + WYSIWYG admin editor |
| 5 | Discounts & coupons | codes + site-wide discount, with start/expiry dates |
| 6 | Scent Quiz | multi-step quiz + recommendations — placeholder questions, client supplies copy |
| 9 | Upsells & cross-sells | "You may also like" rails on perfume + oil PDPs (brand/tier/gender scoring) |
| 10 | Wishlist | hearts on cards + PDPs, header count, `/wishlist` page — account-tied (clears on sign-out) |
| 11 | Request a perfume | public form + admin Requests screen |
| 12 | Newsletter | capture + admin list — **sending deferred** (email provider) |
| 13 | Related Products | "Similar scents" note-match rail on perfume PDPs |
| 14 | Subscriptions | marketing section only (as scoped) |
| 15 | WhatsApp | floating button — needs client's number (`NEXT_PUBLIC_WHATSAPP`) |

**Still left**

| # | Feature | ₦ | Note |
|---|---|---|---|
| 3 | Affiliate payouts | — | bank rails + KYC (client) — tracking/ledger shipped |
| 6 | Scent Quiz copy | — | client's questions + note mapping — quiz UI shipped |
| 7 | Email notifications | 15,000 | Mailtrap chosen — blocked on client account + domain verification |
| 8 | Order tracking | 15,000 | conditional on delivery-partner API |
| 15 | WhatsApp number | — | client's WhatsApp number |
