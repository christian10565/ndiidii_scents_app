import { cache } from 'react';
import { cacheLife, cacheTag } from 'next/cache';
import { getDb } from '../db';
import { perfumes, oils, curatedSets, curatedSlots } from '../db/schema';
import type { Gender, OilCategory } from './mappers';

/**
 * The catalog, now read from Postgres (DIY backend) instead of the Google Sheet.
 *
 * Public API is unchanged — the 20+ storefront consumers keep calling the same
 * getters. Only the read path swapped: Drizzle queries replace `readTab`.
 * The cache discipline is identical to the sheet version:
 * `use cache` + `cacheTag('catalog')` + 5-min revalidate, so static PDPs and
 * `/api/revalidate` work exactly as before.
 */

export interface Perfume {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  gender: Gender | null;
  imageUrl: string | null;
  stock: number;
  inStock: boolean;
  tier: 1 | 2 | 3 | null;
  /** Full-bottle price in naira. null = not sellable as a bottle. */
  bottlePrice: number | null;
  scentProfile: string | null;
  inspiredBy: string | null;
  season: string | null;
  occasion: string | null;
  notes: { top: string | null; heart: string | null; base: string | null };
  description: string | null;
  extra: Record<string, string>;
}

export interface Oil {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  gender: Gender | null;
  imageUrl: string | null;
  stock: number;
  inStock: boolean;
  category: OilCategory | null;
  extra: Record<string, string>;
}

function mapDbPerfume(row: typeof perfumes.$inferSelect): Perfume {
  return {
    id: String(row.id),
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    gender: (row.gender as Gender | null) ?? null,
    imageUrl: row.imageUrl,
    stock: row.stock,
    inStock: row.stock > 0,
    tier: (row.tier as 1 | 2 | 3 | null) ?? null,
    bottlePrice: row.bottlePrice,
    scentProfile: row.scentProfile,
    inspiredBy: row.inspiredBy,
    season: row.season,
    occasion: row.occasion,
    notes: { top: row.topNotes, heart: row.heartNotes, base: row.baseNotes },
    description: row.description,
    extra: {},
  };
}

function mapDbOil(row: typeof oils.$inferSelect): Oil {
  return {
    id: String(row.id),
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    gender: (row.gender as Gender | null) ?? null,
    // Oil photography is a copyright risk for the client; an oil image can
    // never reach a surface, so this is always null regardless of the DB.
    imageUrl: null,
    stock: row.stock,
    inStock: row.stock > 0,
    category: (row.category as OilCategory | null) ?? null,
    extra: {},
  };
}

/**
 * Can this perfume actually be bought? A decant set needs `tier`; a full bottle
 * needs `bottlePrice`. A row with neither is hidden everywhere (it still lives
 * in the DB so the admin can fix it).
 */
export const isSellablePerfume = (p: Perfume): boolean =>
  p.tier !== null || (p.bottlePrice ?? 0) > 0;

/**
 * One shared read per render pass, so `getPerfumes` / `getOils` / `getBrands`
 * on the same page hit the DB once instead of each firing its own query.
 */
const readCatalog = cache(async (): Promise<{ perfumes: Perfume[]; oils: Oil[] }> => {
  const db = getDb();
  const [perfumeRows, oilRows] = await Promise.all([
    db.select().from(perfumes),
    db.select().from(oils),
  ]);
  return {
    perfumes: perfumeRows.map(mapDbPerfume),
    oils: oilRows.map(mapDbOil),
  };
});

export async function getPerfumes(): Promise<Perfume[]> {
  'use cache';
  cacheTag('catalog');
  cacheLife({ revalidate: 300, expire: 3600 });
  const { perfumes } = await readCatalog();
  // Unsellable rows are filtered here so every surface stays consistent.
  return perfumes.filter(isSellablePerfume);
}

export async function getOils(): Promise<Oil[]> {
  'use cache';
  cacheTag('catalog');
  cacheLife({ revalidate: 300, expire: 3600 });
  const { oils } = await readCatalog();
  return oils;
}

export async function getPerfume(slug: string): Promise<Perfume | null> {
  'use cache';
  cacheTag('catalog');
  cacheLife({ revalidate: 300, expire: 3600 });
  // Derived from getPerfumes() so prerendering ~1,100 product pages shares ONE
  // cached catalog read instead of firing a query per slug.
  const perfumesList = await getPerfumes();
  return perfumesList.find((p) => p.slug === slug) ?? null;
}

export interface BrandCount {
  brand: string;
  perfumes: number;
  oils: number;
}

export async function getBrands(): Promise<BrandCount[]> {
  'use cache';
  cacheTag('catalog');
  cacheLife({ revalidate: 300, expire: 3600 });
  const [perfumesList, oilsList] = await Promise.all([getPerfumes(), getOils()]);

  const merged = new Map<string, { brand: string; perfumes: number; oils: number }>();
  const key = (b: string) => b.trim().toLowerCase();
  for (const p of perfumesList) {
    if (!p.brand) continue;
    const k = key(p.brand);
    merged.set(k, { brand: p.brand, perfumes: (merged.get(k)?.perfumes ?? 0) + 1, oils: merged.get(k)?.oils ?? 0 });
  }
  for (const o of oilsList) {
    if (!o.brand) continue;
    const k = key(o.brand);
    const cur = merged.get(k);
    merged.set(k, { brand: cur?.brand ?? o.brand, perfumes: cur?.perfumes ?? 0, oils: (cur?.oils ?? 0) + 1 });
  }
  return [...merged.values()].sort((a, b) =>
    a.brand.localeCompare(b.brand, 'en', { sensitivity: 'base' }),
  );
}

/** One slot in a curated discovery set: the chosen perfume + its profile copy. */
export interface CuratedSlot {
  scentProfile: string;
  description: string;
  perfumeName: string;
  perfume: Perfume | null; // joined by perfume_id, null if not found
}

/** A curated discovery set: a named collection of 4 slots. */
export interface CuratedSet {
  collection: string;
  slots: CuratedSlot[];
  slug: string;
}

export async function getCuratedSets(): Promise<CuratedSet[]> {
  'use cache';
  cacheTag('catalog');
  cacheLife({ revalidate: 300, expire: 3600 });
  const db = getDb();
  const [setRows, slotRows, perfumesList] = await Promise.all([
    db.select().from(curatedSets),
    db.select().from(curatedSlots),
    getPerfumes(),
  ]);

  const byId = new Map(perfumesList.map((p) => [Number(p.id), p]));
  const slotsBySet = new Map<number, (typeof curatedSlots.$inferSelect)[]>();
  for (const s of slotRows) {
    if (!slotsBySet.has(s.setId)) slotsBySet.set(s.setId, []);
    slotsBySet.get(s.setId)!.push(s);
  }

  const sets: CuratedSet[] = [];
  for (const set of setRows) {
    const slots = (slotsBySet.get(set.id) ?? [])
      .sort((a, b) => a.position - b.position)
      .map((s) => ({
        scentProfile: s.scentProfile ?? '',
        description: s.description ?? '',
        perfumeName: s.perfumeName ?? '',
        perfume: s.perfumeId != null ? (byId.get(s.perfumeId) ?? null) : null,
      }));
    if (slots.length !== 4) continue; // only complete 4-slot sets
    sets.push({ collection: set.collection, slots, slug: set.slug });
  }
  return sets;
}
