import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { createPerfume, createOil, updatePerfume, deletePerfume, listPerfumes, listOils } from '../src/lib/admin-db';
import { getDb, closeDb } from '../src/db';

// Point at the test DB. getDb() is lazy, so this runs before any connection.
process.env.DATABASE_URL = (process.env.DATABASE_URL ?? '').replace(/\/ndiidii$/, '/ndiidii_test');

const perfume = (over: Partial<Parameters<typeof createPerfume>[0]> = {}) => ({
  name: 'Khamrah',
  brand: 'Lattafa',
  gender: 'unisex',
  imageUrl: null,
  stock: 1,
  tier: 2,
  bottlePrice: 45000,
  scentProfile: null,
  inspiredBy: null,
  topNotes: null,
  heartNotes: null,
  baseNotes: null,
  season: null,
  occasion: null,
  category: null,
  description: null,
  ...over,
});

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE TABLE oils, perfumes RESTART IDENTITY CASCADE`);
});

after(async () => {
  await closeDb();
});

test('createPerfume generates slug from name + brand', async () => {
  await createPerfume(perfume());
  const rows = await listPerfumes();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].slug, 'khamrah-lattafa');
});

test('createPerfume dedupes colliding slugs with a -2 suffix', async () => {
  await createPerfume(perfume());
  await createPerfume(perfume());
  const rows = await listPerfumes();
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => r.slug).sort(), ['khamrah-lattafa', 'khamrah-lattafa-2']);
});

test('updatePerfume changes fields but does NOT regenerate the slug', async () => {
  const id = await createPerfume(perfume());
  await updatePerfume(id, { tier: 3, bottlePrice: 99999, name: 'Khamrah Qahwa' });
  const rows = await listPerfumes();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].tier, 3);
  assert.equal(rows[0].bottlePrice, 99999);
  assert.equal(rows[0].name, 'Khamrah Qahwa');
  assert.equal(rows[0].slug, 'khamrah-lattafa');
});

test('deletePerfume removes the row', async () => {
  const id = await createPerfume(perfume());
  await deletePerfume(id);
  assert.equal((await listPerfumes()).length, 0);
});

test('createOil generates its own slug namespace', async () => {
  await createOil({ name: 'Good Girl', brand: 'Carolina Herrera', gender: 'women', category: 'designer', stock: 5 });
  const rows = await listOils();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].slug, 'good-girl-carolina-herrera');
  assert.equal(rows[0].category, 'designer');
});
