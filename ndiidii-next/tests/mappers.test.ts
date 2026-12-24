import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, parseTier, parseGender, parseOilCategory, parsePrice, parseStock } from '../src/lib/mappers';

test('parseTier maps the sheet tier wording to 1|2|3', () => {
  assert.equal(parseTier('Tier 3'), 3);
  assert.equal(parseTier('tier 1'), 1);
  assert.equal(parseTier('2'), 2);
  assert.equal(parseTier('no tier'), null);
  assert.equal(parseTier(''), null);
  assert.equal(parseTier(null), null);
});

test('parseGender: unisex wins over masculine-leaning qualifiers', () => {
  assert.equal(parseGender('Unisex'), 'unisex');
  assert.equal(parseGender('Unisex (masculine leaning)'), 'unisex');
  assert.equal(parseGender('Feminine leaning'), 'women');
  assert.equal(parseGender('Women'), 'women');
  assert.equal(parseGender('Masculine'), 'men');
  assert.equal(parseGender("Men's"), 'men');
  assert.equal(parseGender(''), null);
  assert.equal(parseGender(null), null);
});

test('parseOilCategory', () => {
  assert.equal(parseOilCategory('Designer'), 'designer');
  assert.equal(parseOilCategory('Niche'), 'niche');
  assert.equal(parseOilCategory('High end'), 'niche');
  assert.equal(parseOilCategory(''), null);
  assert.equal(parseOilCategory(null), null);
});

test('parsePrice strips currency/commas; zero and junk are null', () => {
  assert.equal(parsePrice('36,000.00'), 36000);
  assert.equal(parsePrice('₦45,000'), 45000);
  assert.equal(parsePrice('45000'), 45000);
  assert.equal(parsePrice(''), null);
  assert.equal(parsePrice('abc'), null);
  assert.equal(parsePrice('0'), null);
});

test('parseStock: digits only, clamped to >= 0, junk → null', () => {
  assert.equal(parseStock('5'), 5);
  assert.equal(parseStock('12 units'), 12);
  assert.equal(parseStock(''), null);
  assert.equal(parseStock('Sold out'), null);
  assert.equal(parseStock('-3'), 0);
  assert.equal(parseStock(null), null);
});

test('slugify', () => {
  assert.equal(slugify('Khamrah Dukhan'), 'khamrah-dukhan');
  assert.equal(slugify('9PM'), '9pm');
  assert.equal(slugify('Café'), 'cafe');
  assert.equal(slugify('  A  B  '), 'a-b');
  assert.equal(slugify('A&B / C'), 'a-b-c');
});
