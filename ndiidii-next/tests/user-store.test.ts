import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../src/db';
import { user } from '../src/db/schema';
import { getCart, saveCart, getWishlist, saveWishlist } from '../src/lib/user-store';

// Point at the test DB. getDb() is lazy, so this runs before any connection.
process.env.DATABASE_URL = (process.env.DATABASE_URL ?? '').replace(/\/ndiidii$/, '/ndiidii_test');

const USER_ID = 'test-user-cart-0001';

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE TABLE user_cart, user_wishlist, "user" RESTART IDENTITY CASCADE`);
  await getDb().insert(user).values({ id: USER_ID, name: 'Test User', email: 'cart-test@example.com' });
});

after(async () => {
  await closeDb();
});

test('getCart returns null when nothing saved', async () => {
  assert.equal(await getCart(USER_ID), null);
});

test('saveCart/getCart round-trips nested JSON', async () => {
  const cart = {
    lines: [{ kind: 'oil', slug: 'oud-wood', name: 'Oud Wood', set: '4x10ml', price: 50000 }],
    bottles: [{ slug: 'khamrah-lattafa', qty: 1, price: 45000 }],
    discovery: [{ slug: 'discovery-set', name: 'Discovery Set', qty: 1 }],
  };
  await saveCart(USER_ID, cart);
  assert.deepEqual(await getCart(USER_ID), cart);
});

test('saveCart upserts on second save (no duplicate rows)', async () => {
  await saveCart(USER_ID, { lines: [{ a: 1 }], bottles: [], discovery: [] });
  await saveCart(USER_ID, { lines: [{ b: 2 }], bottles: [], discovery: [] });
  assert.deepEqual(await getCart(USER_ID), { lines: [{ b: 2 }], bottles: [], discovery: [] });
});

test('saveWishlist/getWishlist round-trips the items array', async () => {
  const items = [
    { kind: 'perfume', slug: 'khamrah-lattafa', name: 'Khamrah' },
    { kind: 'oil', slug: 'oud-wood', name: 'Oud Wood' },
  ];
  await saveWishlist(USER_ID, items);
  assert.deepEqual(await getWishlist(USER_ID), items);
});
