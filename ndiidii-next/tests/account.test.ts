import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../src/db';
import { user } from '../src/db/schema';
import { listAddresses, createAddress, updateAddress, deleteAddress, setDefaultAddress } from '../src/lib/addresses';
import { savePendingOrder, finalizeOrder, listOrdersByUser, setOrderStatus } from '../src/lib/orders';
import { totalsOf } from '../src/lib/quote';

process.env.DATABASE_URL = (process.env.DATABASE_URL ?? '').replace(/\/ndiidii$/, '/ndiidii_test');
process.env.PAYSTACK_SECRET_KEY = '';

const U1 = 'account-test-u1';
const U2 = 'account-test-u2';

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE TABLE addresses, orders, order_items RESTART IDENTITY CASCADE`);
  // The addresses FK needs a real user row; upsert so re-runs don't collide.
  await getDb()
    .insert(user)
    .values([
      { id: U1, name: 'User One', email: 'account-u1@example.com' },
      { id: U2, name: 'User Two', email: 'account-u2@example.com' },
    ])
    .onConflictDoNothing();
});

after(async () => {
  await closeDb();
});

test('address CRUD is scoped per user', async () => {
  await createAddress(U1, { name: 'Ada', phone: '0801', address: '1 Street' });
  await createAddress(U1, { name: 'Bola', phone: '0802', address: '2 Street' });
  await createAddress(U2, { name: 'Chidi', phone: '0803', address: '3 Street' });
  assert.equal((await listAddresses(U1)).length, 2);
  assert.equal((await listAddresses(U2)).length, 1);
});

test("updateAddress cannot touch another user's row", async () => {
  const created = await createAddress(U1, { name: 'Ada', phone: '0801', address: '1 Street' });
  const res = await updateAddress(U2, created.id, { name: 'Hacked' });
  assert.equal(res, undefined);
  assert.equal((await listAddresses(U1))[0].name, 'Ada');
});

test("deleteAddress removes only the owner's row", async () => {
  const created = await createAddress(U1, { name: 'Ada', phone: '0801', address: '1 Street' });
  await deleteAddress(U2, created.id); // wrong user -> no-op
  assert.equal((await listAddresses(U1)).length, 1);
  await deleteAddress(U1, created.id);
  assert.equal((await listAddresses(U1)).length, 0);
});

test('the first saved address becomes the default', async () => {
  const a = await createAddress(U1, { name: 'Ada', phone: '0801', address: '1 Street' });
  const b = await createAddress(U1, { name: 'Bola', phone: '0802', address: '2 Street' });
  assert.equal(a.isDefault, true);
  assert.equal(b.isDefault, false);
});

test('setDefaultAddress promotes one and unsets the old default', async () => {
  const a = await createAddress(U1, { name: 'Ada', phone: '0801', address: '1 Street' });
  const b = await createAddress(U1, { name: 'Bola', phone: '0802', address: '2 Street' });
  await setDefaultAddress(U1, b.id);
  const byId = new Map((await listAddresses(U1)).map((r) => [r.id, r.isDefault]));
  assert.equal(byId.get(a.id), false);
  assert.equal(byId.get(b.id), true);
});

test("setDefaultAddress cannot promote another user's address", async () => {
  const a = await createAddress(U1, { name: 'Ada', phone: '0801', address: '1 Street' });
  const res = await setDefaultAddress(U2, a.id);
  assert.equal(res, undefined);
  assert.equal((await listAddresses(U1))[0].isDefault, true);
});

test('deleting the default promotes the remaining address', async () => {
  const a = await createAddress(U1, { name: 'Ada', phone: '0801', address: '1 Street' });
  const b = await createAddress(U1, { name: 'Bola', phone: '0802', address: '2 Street' });
  await deleteAddress(U1, a.id); // a was the default
  const rows = await listAddresses(U1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, b.id);
  assert.equal(rows[0].isDefault, true);
});

test("listOrdersByUser returns only that user's paid orders", async () => {
  const lines = [{ label: 'Perfume set', detail: 'Tier 1', qty: 1, price: 50000 }];
  const grandTotal = totalsOf(lines).grandTotal;
  const mk = (ref: string, userId?: string) => ({
    ref,
    at: new Date().toISOString(),
    email: 'a@b.com',
    userId,
    lines,
    total: grandTotal,
    grandTotal,
    method: 'paystack' as const,
  });

  await savePendingOrder(mk('r-u1', U1));
  await finalizeOrder('r-u1');
  await savePendingOrder(mk('r-u2', U2));
  await finalizeOrder('r-u2');
  await savePendingOrder(mk('r-guest')); // no user
  await finalizeOrder('r-guest');
  await savePendingOrder(mk('r-pending', U1)); // never finalized

  const rows = await listOrdersByUser(U1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ref, 'r-u1');
});

test('listOrdersByUser includes shipped orders (not just paid)', async () => {
  const lines = [{ label: 'Perfume set', detail: 'Tier 1', qty: 1, price: 50000 }];
  const grandTotal = totalsOf(lines).grandTotal;
  await savePendingOrder({
    ref: 'r-shipped',
    at: new Date().toISOString(),
    email: 'a@b.com',
    userId: U1,
    lines,
    total: grandTotal,
    grandTotal,
    method: 'paystack',
  });
  await finalizeOrder('r-shipped');
  await setOrderStatus('r-shipped', 'shipped');
  const rows = await listOrdersByUser(U1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ref, 'r-shipped');
  assert.equal(rows[0].status, 'shipped');
});
