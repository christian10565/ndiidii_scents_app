import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toStr, toName, toInt, toStock, coercePerfume, coerceOil } from '../src/lib/admin-coerce';

test('toInt: numbers, blank, null — and non-numeric is null (not NaN)', () => {
  assert.equal(toInt('5'), 5);
  assert.equal(toInt('5.7'), 6);
  assert.equal(toInt(''), null);
  assert.equal(toInt(null), null);
  assert.equal(toInt(undefined), null);
  assert.equal(toInt('abc'), null);
});

test('toStock: non-negative, junk and negatives → 0', () => {
  assert.equal(toStock('5'), 5);
  assert.equal(toStock(''), 0);
  assert.equal(toStock('abc'), 0);
  assert.equal(toStock('-3'), 0);
  assert.equal(toStock('7.9'), 8);
});

test('toStr / toName', () => {
  assert.equal(toStr(' hi '), 'hi');
  assert.equal(toStr(''), null);
  assert.equal(toStr(null), null);
  assert.equal(toStr(123), null);
  assert.equal(toName(' hi '), 'hi');
  assert.equal(toName(''), '');
});

test('coercePerfume whitelists fields and coerces types', () => {
  const out = coercePerfume({
    name: '  X  ',
    tier: '2',
    bottlePrice: '55000',
    stock: '7',
    brand: 'House',
    gender: '',
    bogus: 'dropped',
  });
  assert.equal(out.name, 'X');
  assert.equal(out.tier, 2);
  assert.equal(out.bottlePrice, 55000);
  assert.equal(out.stock, 7);
  assert.equal(out.brand, 'House');
  assert.equal(out.gender, null);
  assert.equal('bogus' in out, false);
});

test('coerceOil', () => {
  const out = coerceOil({ name: 'Oil', category: 'designer', stock: '3', brand: '' });
  assert.equal(out.name, 'Oil');
  assert.equal(out.category, 'designer');
  assert.equal(out.stock, 3);
  assert.equal(out.brand, null);
});
