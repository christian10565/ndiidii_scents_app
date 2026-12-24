import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../src/db';
import { createGiftCard, getGiftCard, redeemGiftCard, refundGiftCard, normalizeCode } from '../src/lib/giftcard';

// Point at the test DB (getDb is lazy).
process.env.DATABASE_URL = (process.env.DATABASE_URL ?? '').replace(/\/ndiidii$/, '/ndiidii_test');

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE TABLE gift_cards, gift_card_redemptions RESTART IDENTITY CASCADE`);
});

after(async () => {
  await closeDb();
});

test('normalizeCode uppercases and re-inserts dashes', () => {
  assert.equal(normalizeCode('ndii-abcd-2345'), 'NDII-ABCD-2345');
  assert.equal(normalizeCode('NDIIABCD2345'), 'NDII-ABCD-2345');
  assert.equal(normalizeCode('  ndii-abcd-2345  '), 'NDII-ABCD-2345');
});

test('createGiftCard + getGiftCard round-trip', async () => {
  const card = await createGiftCard({ amountNaira: 50000, note: 'test' });
  assert.equal(card.balance, 50000);
  assert.equal(card.initial, 50000);
  assert.match(card.code, /^NDII-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const got = await getGiftCard(card.code);
  assert.ok(got);
  assert.equal(got.balance, 50000);
  assert.equal(got.initial, 50000);
  assert.equal(got.note, 'test');
});

test('getGiftCard unknown code -> null', async () => {
  assert.equal(await getGiftCard('NDII-XXXX-XXXX'), null);
});

test('redeemGiftCard deducts the balance', async () => {
  const card = await createGiftCard({ amountNaira: 10000 });
  const remaining = await redeemGiftCard(card.code, 3000, { orderRef: 'r1' });
  assert.equal(remaining, 7000);
  assert.equal((await getGiftCard(card.code))!.balance, 7000);
});

test('redeemGiftCard insufficient funds -> throws, balance unchanged', async () => {
  const card = await createGiftCard({ amountNaira: 1000 });
  await assert.rejects(() => redeemGiftCard(card.code, 2000), /Insufficient gift card balance/);
  assert.equal((await getGiftCard(card.code))!.balance, 1000);
});

test('redeemGiftCard unknown code -> throws', async () => {
  await assert.rejects(() => redeemGiftCard('NDII-XXXX-XXXX', 100), /Gift card not found/);
});

test('refundGiftCard credits the balance back', async () => {
  const card = await createGiftCard({ amountNaira: 5000 });
  await redeemGiftCard(card.code, 2000);
  const remaining = await refundGiftCard(card.code, 1500);
  assert.equal(remaining, 4500);
  assert.equal((await getGiftCard(card.code))!.balance, 4500);
});
