import { eq, like } from 'drizzle-orm';
import { getDb } from '../db';
import { perfumes, oils } from '../db/schema';
import { slugify } from './mappers';

/**
 * Admin read/write of the catalog, now against Postgres instead of the sheet.
 * Lists ALL rows (sellable and not) so the admin can fix unsellable products,
 * and writes go straight to Drizzle — no column-letter indirection.
 */

export type PerfumeEditable = {
  name: string;
  brand: string | null;
  gender: string | null;
  imageUrl: string | null;
  stock: number;
  tier: number | null;
  bottlePrice: number | null;
  scentProfile: string | null;
  inspiredBy: string | null;
  topNotes: string | null;
  heartNotes: string | null;
  baseNotes: string | null;
  season: string | null;
  occasion: string | null;
  category: string | null;
  description: string | null;
};

export type OilEditable = {
  name: string;
  brand: string | null;
  gender: string | null;
  category: string | null;
  stock: number;
};

export async function listPerfumes() {
  return getDb().select().from(perfumes).orderBy(perfumes.id);
}

export async function listOils() {
  return getDb().select().from(oils).orderBy(oils.id);
}

export async function updatePerfume(id: number, fields: Partial<PerfumeEditable>): Promise<void> {
  await getDb().update(perfumes).set(fields).where(eq(perfumes.id, id));
}

export async function updateOil(id: number, fields: Partial<OilEditable>): Promise<void> {
  await getDb().update(oils).set(fields).where(eq(oils.id, id));
}

/** Pick the next available slug (`base`, then `base-2`, `base-3`, …). */
async function nextSlug(base: string, existing: (pattern: string) => Promise<string[]>): Promise<string> {
  const used = new Set(await existing(`${base}%`));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export async function createPerfume(fields: PerfumeEditable): Promise<number> {
  const db = getDb();
  const base = slugify(fields.brand ? `${fields.name} ${fields.brand}` : fields.name) || 'perfume';
  const slug = await nextSlug(base, async (p) => {
    const rows = await db.select({ slug: perfumes.slug }).from(perfumes).where(like(perfumes.slug, p));
    return rows.map((r) => r.slug);
  });
  const [row] = await db.insert(perfumes).values({ ...fields, slug }).returning({ id: perfumes.id });
  return row.id;
}

export async function createOil(fields: OilEditable): Promise<number> {
  const db = getDb();
  const base = slugify(fields.brand ? `${fields.name} ${fields.brand}` : fields.name) || 'oil';
  const slug = await nextSlug(base, async (p) => {
    const rows = await db.select({ slug: oils.slug }).from(oils).where(like(oils.slug, p));
    return rows.map((r) => r.slug);
  });
  const [row] = await db.insert(oils).values({ ...fields, slug }).returning({ id: oils.id });
  return row.id;
}

export async function deletePerfume(id: number): Promise<void> {
  await getDb().delete(perfumes).where(eq(perfumes.id, id));
}

export async function deleteOil(id: number): Promise<void> {
  await getDb().delete(oils).where(eq(oils.id, id));
}
