import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

/**
 * Ndiidii Postgres schema (DIY backend, no Supabase).
 *
 * Mirrors the data model that currently lives in the Google Sheet plus the
 * order/gift-card data currently in Redis. The sheet's "No" ID column is kept
 * as `legacy_id` for import traceability only — the real keys are `slug`
 * (products) and `ref` (orders), which is what the storefront already uses.
 *
 * `users` / `session` / `account` / `verification` are added by Better Auth in
 * the auth increment (phase 2), not here.
 */

/* ------------------------------------------------------------------ *
 * Products
 * ------------------------------------------------------------------ */

export const perfumes = pgTable(
  'perfumes',
  {
    id: serial('id').primaryKey(),
    legacyId: integer('legacy_id'), // sheet "No" column, import traceability only
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    brand: text('brand'),
    gender: text('gender'), // 'men' | 'women' | 'unisex' | null (parsed)
    imageUrl: text('image_url'),
    stock: integer('stock').notNull().default(0),
    tier: integer('tier'), // 1 | 2 | 3 | null — null + no price = unsellable
    bottlePrice: integer('bottle_price'), // full-bottle naira price, null = not sellable as bottle
    scentProfile: text('scent_profile'),
    inspiredBy: text('inspired_by'),
    topNotes: text('top_notes'),
    heartNotes: text('heart_notes'),
    baseNotes: text('base_notes'),
    season: text('season'),
    occasion: text('occasion'),
    category: text('category'), // free-form product category (managed in /admin/categories)
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('perfumes_brand_idx').on(t.brand), index('perfumes_tier_idx').on(t.tier)],
);

/* Product categories — the client's free-form taxonomy (e.g. "Oud", "Floral").
   `perfumes.category` stores the category NAME; this table is the managed list. */
export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const oils = pgTable(
  'oils',
  {
    id: serial('id').primaryKey(),
    legacyId: integer('legacy_id'),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    brand: text('brand'),
    gender: text('gender'), // 'men' | 'women' | 'unisex' | null
    category: text('category'), // 'designer' | 'niche' | null
    stock: integer('stock').notNull().default(0),
    // Deliberately NO image column: oil photography is a copyright risk for the
    // client, so an oil image cannot reach any surface. See PRODUCT-MODEL-v2.md.
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('oils_category_idx').on(t.category)],
);

/* ------------------------------------------------------------------ *
 * Curated discovery sets (replaces the "CDS - AI" sheet tab)
 * ------------------------------------------------------------------ */

export const curatedSets = pgTable('curated_sets', {
  id: serial('id').primaryKey(),
  collection: text('collection').notNull(),
  slug: text('slug').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const curatedSlots = pgTable('curated_slots', {
  id: serial('id').primaryKey(),
  setId: integer('set_id')
    .notNull()
    .references(() => curatedSets.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(), // 0..3
  scentProfile: text('scent_profile'),
  description: text('description'),
  perfumeName: text('perfume_name'), // "Perfume Option 1" text, kept for fidelity
  perfumeId: integer('perfume_id').references(() => perfumes.id, { onDelete: 'set null' }),
});

/* ------------------------------------------------------------------ *
 * Orders (replaces the Redis order ledger)
 * ------------------------------------------------------------------ */

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    ref: text('ref').notNull().unique(), // Paystack reference / order ref
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }), // Better Auth user, set in the auth increment
    email: text('email').notNull(),
    status: text('status').notNull().default('paid'), // 'paid' | 'refunded'
    method: text('method').notNull(), // 'paystack' | 'giftcard' | 'mixed'
    subtotal: integer('subtotal').notNull().default(0),
    shipping: integer('shipping').notNull().default(0),
    vat: integer('vat').notNull().default(0),
    giftCardCredit: integer('gift_card_credit').notNull().default(0),
    grandTotal: integer('grand_total').notNull().default(0),
    amountCharged: integer('amount_charged').notNull().default(0),
    giftCardCode: text('gift_card_code'),
    discount: integer('discount').notNull().default(0),
    couponCode: text('coupon_code'),
    referralCode: text('referral_code'),
    siteDiscount: integer('site_discount').notNull().default(0),
    siteDiscountLabel: text('site_discount_label'),
    deliveryName: text('delivery_name'),
    deliveryPhone: text('delivery_phone'),
    deliveryAddress: text('delivery_address'),
    deliveryCity: text('delivery_city'),
    deliveryState: text('delivery_state'),
    deliveryNotes: text('delivery_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('orders_email_idx').on(t.email), index('orders_created_idx').on(t.createdAt)],
);

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  name: text('name').notNull(), // e.g. "Perfume set — Tier Two · 4 decants"
  qty: integer('qty').notNull(),
  price: integer('price').notNull(), // unit price, naira
});

/* ------------------------------------------------------------------ *
 * Gift cards (replaces the Redis gc:* keys)
 * ------------------------------------------------------------------ */

export const giftCards = pgTable('gift_cards', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  balance: integer('balance').notNull(), // remaining naira
  initial: integer('initial').notNull(),
  note: text('note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const giftCardRedemptions = pgTable('gift_card_redemptions', {
  id: serial('id').primaryKey(),
  code: text('code')
    .notNull()
    .references(() => giftCards.code, { onDelete: 'cascade' }),
  amount: integer('amount').notNull(), // + redeem, - refund
  orderRef: text('order_ref'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ------------------------------------------------------------------ *
 * Addresses (saved delivery details for a logged-in user)
 * ------------------------------------------------------------------ */

export const addresses = pgTable(
  'addresses',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    address: text('address').notNull(),
    city: text('city'),
    state: text('state'),
    isDefault: boolean('is_default').notNull().default(false),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('addresses_user_idx').on(t.userId)],
);

/* ------------------------------------------------------------------ *
 * Blog posts
 * ------------------------------------------------------------------ */

export const blogPosts = pgTable('blog_posts', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  excerpt: text('excerpt'),
  body: text('body').notNull(), // HTML (from the rich-text editor)
  coverImage: text('cover_image'),
  published: boolean('published').notNull().default(false),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/* ------------------------------------------------------------------ *
 * Newsletter subscribers (email sending is a later step)
 * ------------------------------------------------------------------ */

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  status: text('status').notNull().default('subscribed'), // 'subscribed' | 'unsubscribed'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ------------------------------------------------------------------ *
 * Perfume requests ("can't find a scent?" — customer asks us to stock it)
 * ------------------------------------------------------------------ */

export const perfumeRequests = pgTable('perfume_requests', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(), // perfume name the customer wants
  brand: text('brand'),
  notes: text('notes'),
  contact: text('contact'), // email or phone, to reach back
  status: text('status').notNull().default('new'), // 'new' | 'done'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ------------------------------------------------------------------ *
 * Coupons / discount codes
 * ------------------------------------------------------------------ */

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  type: text('type').notNull(), // 'percentage' | 'fixed'
  value: integer('value').notNull(), // percentage 0-100, or fixed naira
  minSubtotal: integer('min_subtotal'), // minimum order subtotal, null = none
  maxUses: integer('max_uses'), // null = unlimited
  usedCount: integer('used_count').notNull().default(0),
  active: boolean('active').notNull().default(true),
  startsAt: timestamp('starts_at'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ------------------------------------------------------------------ *
 * Site-wide discount (single-row config; applies automatically, no code)
 * ------------------------------------------------------------------ */

export const siteDiscount = pgTable('site_discount', {
  id: integer('id').primaryKey().default(1), // always 1 — one active promo at a time
  active: boolean('active').notNull().default(false),
  type: text('type').notNull().default('percentage'), // 'percentage' | 'fixed'
  value: integer('value').notNull().default(0), // percent 0-100, or fixed naira
  minSubtotal: integer('min_subtotal'), // null = any order
  label: text('label'),
  expiresAt: timestamp('expires_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/* ------------------------------------------------------------------ *
 * Affiliates — referral tracking. Payout rails are client-side; this is
 * the attribution + commission ledger only.
 * ------------------------------------------------------------------ */

export const affiliates = pgTable('affiliates', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  email: text('email'),
  commissionRate: integer('commission_rate').notNull().default(10), // percent
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const referrals = pgTable('referrals', {
  id: serial('id').primaryKey(),
  affiliateId: integer('affiliate_id')
    .notNull()
    .references(() => affiliates.id, { onDelete: 'cascade' }),
  orderRef: text('order_ref').notNull(),
  orderTotal: integer('order_total').notNull(),
  commission: integer('commission').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'paid'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ------------------------------------------------------------------ *
 * Per-user cart + wishlist (account-tied persistence; replaces localStorage)
 * ------------------------------------------------------------------ */

export const userCart = pgTable('user_cart', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userWishlist = pgTable('user_wishlist', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/* ------------------------------------------------------------------ *
 * Auth (Better Auth) — snake_case columns, camelCase JS keys
 * Field names mirror @better-auth/core `get-tables.mjs` exactly.
 * ------------------------------------------------------------------ */

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
}, (table) => [
  index('session_user_id_idx').on(table.userId),
]);

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => [
  index('account_user_id_idx').on(table.userId),
  index('account_provider_account_idx').on(table.providerId, table.accountId),
]);

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => [
  index('verification_identifier_idx').on(table.identifier),
]);
