import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../src/db';
import {
  createCoupon,
  getCouponByCode,
  listCoupons,
  applyCoupon,
  recordCouponUse,
  updateCoupon,
  deleteCoupon,
} from '../src/lib/coupons';
import { totalsOf, type QuoteLine } from '../src/lib/quote';

process.env.DATABASE_URL = (process.env.DATABASE_URL ?? '').replace(/\/ndiidii$/, '/ndiidii_test');

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE TABLE coupons RESTART IDENTITY CASCADE`);
});

after(async () => {
  await closeDb();
});

test('createCoupon normalises the code (upper, spaces → dashes)', async () => {
  const c = await createCoupon({ code: ' welcome 10 ', type: 'percentage', value: 10 });
  assert.equal(c.code, 'WELCOME-10');
  assert.equal((await getCouponByCode('welcome-10'))!.value, 10);
});

test('applyCoupon percentage reduces the subtotal', async () => {
  await createCoupon({ code: 'TEN', type: 'percentage', value: 10 });
  const r = await applyCoupon('TEN', 100000);
  assert.ok(r.ok);
  assert.equal(r.discount, 10000);
});

test('applyCoupon fixed amount', async () => {
  await createCoupon({ code: 'FLAT5K', type: 'fixed', value: 5000 });
  const r = await applyCoupon('flat5k', 100000);
  assert.ok(r.ok);
  assert.equal(r.discount, 5000);
});

test('applyCoupon fixed amount caps at the subtotal', async () => {
  await createCoupon({ code: 'BIG', type: 'fixed', value: 50000 });
  const r = await applyCoupon('BIG', 30000);
  assert.ok(r.ok);
  assert.equal(r.discount, 30000);
});

test('applyCoupon minimum subtotal blocks a smaller order', async () => {
  await createCoupon({ code: 'MIN', type: 'percentage', value: 10, minSubtotal: 50000 });
  const r = await applyCoupon('MIN', 40000);
  assert.equal(r.ok, false);
});

test('applyCoupon unknown code → not ok', async () => {
  assert.equal((await applyCoupon('NOPE', 100000)).ok, false);
});

test('applyCoupon inactive code → not ok', async () => {
  await createCoupon({ code: 'OFF', type: 'percentage', value: 10, active: false });
  assert.equal((await applyCoupon('OFF', 100000)).ok, false);
});

test('applyCoupon maxUses exhausted → not ok', async () => {
  await createCoupon({ code: 'ONCE', type: 'percentage', value: 10, maxUses: 1 });
  await recordCouponUse('ONCE');
  assert.equal((await applyCoupon('ONCE', 100000)).ok, false);
});

test('applyCoupon expired code → not ok', async () => {
  await createCoupon({ code: 'OLD', type: 'percentage', value: 10, expiresAt: new Date(Date.now() - 1000).toISOString() });
  assert.equal((await applyCoupon('OLD', 100000)).ok, false);
});

test('recordCouponUse increments usedCount', async () => {
  const c = await createCoupon({ code: 'COUNT', type: 'percentage', value: 10 });
  await recordCouponUse('COUNT');
  assert.equal((await getCouponByCode('COUNT'))!.usedCount, 1);
});

test('updateCoupon toggles active; deleteCoupon removes', async () => {
  const c = await createCoupon({ code: 'TOGGLE', type: 'percentage', value: 10 });
  assert.equal(await updateCoupon(c.id, { active: false }), true);
  assert.equal((await getCouponByCode('TOGGLE'))!.active, false);
  await deleteCoupon(c.id);
  assert.equal(await getCouponByCode('TOGGLE'), null);
});

test('listCoupons returns newest first', async () => {
  await createCoupon({ code: 'A', type: 'percentage', value: 5 });
  await createCoupon({ code: 'B', type: 'fixed', value: 1000 });
  const list = await listCoupons();
  assert.equal(list.length, 2);
  assert.equal(list[0].code, 'B');
});

test('applyCoupon before its start date → not ok', async () => {
  await createCoupon({ code: 'FUTURE', type: 'percentage', value: 10, startsAt: new Date(Date.now() + 86400000).toISOString() });
  assert.equal((await applyCoupon('FUTURE', 100000)).ok, false);
});

test('totalsOf applies discount before shipping + VAT', () => {
  const lines: QuoteLine[] = [{ label: 'Perfume set', detail: 'Tier One · 4 decants', qty: 1, price: 100000 }];
  const t = totalsOf(lines, 10000);
  assert.equal(t.subtotal, 100000);
  assert.equal(t.discount, 10000);
  assert.equal(t.shipping, 2500); // 90,000 net is below the 150k free-shipping threshold
  assert.equal(t.vat, 6938); // (90,000 + 2,500) × 7.5%
  assert.equal(t.grandTotal, 99438);
});

test('totalsOf with no discount keeps discount at 0', () => {
  const lines: QuoteLine[] = [{ label: 'Perfume set', detail: 'Tier One · 4 decants', qty: 1, price: 100000 }];
  const t = totalsOf(lines);
  assert.equal(t.discount, 0);
});
