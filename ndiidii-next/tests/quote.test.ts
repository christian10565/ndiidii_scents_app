import { test } from 'node:test';
import assert from 'node:assert/strict';
import { totalsOf, computeSiteDiscount } from '../src/lib/quote';

const line = (qty: number, price: number) => ({ label: 'Perfume set', detail: 'Tier 1', qty, price });

test('totalsOf: empty cart → all zero', () => {
  assert.deepEqual(totalsOf([]), { subtotal: 0, discount: 0, shipping: 0, vat: 0, grandTotal: 0, itemCount: 0 });
});

test('totalsOf: below threshold charges ₦2,500 shipping + 7.5% VAT on (subtotal+shipping)', () => {
  const t = totalsOf([line(1, 50000)]);
  assert.equal(t.subtotal, 50000);
  assert.equal(t.shipping, 2500);
  assert.equal(t.vat, Math.round(52500 * 0.075)); // 3938
  assert.equal(t.grandTotal, 52500 + Math.round(52500 * 0.075));
});

test('totalsOf: free shipping at ₦150,000', () => {
  const t = totalsOf([line(3, 50000)]); // 150000
  assert.equal(t.subtotal, 150000);
  assert.equal(t.shipping, 0);
  assert.equal(t.vat, Math.round(150000 * 0.075)); // 11250
  assert.equal(t.grandTotal, 150000 + Math.round(150000 * 0.075));
});

test('totalsOf: just below threshold still charges shipping', () => {
  const t = totalsOf([line(1, 149999)]);
  assert.equal(t.shipping, 2500);
});

test('totalsOf: itemCount sums quantities', () => {
  const t = totalsOf([line(2, 1000), line(3, 2000)]);
  assert.equal(t.subtotal, 8000);
  assert.equal(t.itemCount, 5);
});

test('computeSiteDiscount: percentage above a min subtotal', () => {
  const cfg = { active: true, type: 'percentage' as const, value: 2, minSubtotal: 200000, label: 'Today: 2% off', expiresAt: null };
  assert.equal(computeSiteDiscount(cfg, 100000), null);
  const d = computeSiteDiscount(cfg, 250000)!;
  assert.equal(d.discount, 5000);
  assert.equal(d.label, 'Today: 2% off');
});

test('computeSiteDiscount: inactive config returns null', () => {
  const cfg = { active: false, type: 'percentage' as const, value: 2, minSubtotal: null, label: '', expiresAt: null };
  assert.equal(computeSiteDiscount(cfg, 250000), null);
});

test('computeSiteDiscount: expired config returns null', () => {
  const cfg = { active: true, type: 'percentage' as const, value: 2, minSubtotal: null, label: '', expiresAt: new Date(Date.now() - 1000).toISOString() };
  assert.equal(computeSiteDiscount(cfg, 250000), null);
});
