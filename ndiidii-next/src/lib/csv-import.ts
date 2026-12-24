import { sql } from 'drizzle-orm';
import { getDb } from '../db';
import { perfumes, oils } from '../db/schema';
import { mapPerfumeRow, mapOilRow } from './mappers';
import { csvToRows } from './csv';
import { DEFAULT_STOCK, UNKNOWN_STOCK_IS_AVAILABLE } from './store.config';

/** Mirrors import-catalog.ts + catalog.ts slug generation verbatim. */
function withSlugs<T extends { sheetId: string; slugBase: string }>(
  mapped: (T | null)[],
): (T & { slug: string })[] {
  const used = new Set<string>();
  const seen = new Set<string>();
  const out: (T & { slug: string })[] = [];
  for (const m of mapped) {
    if (!m || seen.has(m.sheetId)) continue;
    seen.add(m.sheetId);
    let slug = m.slugBase || m.sheetId;
    let n = 2;
    while (used.has(slug)) slug = `${m.slugBase}-${n++}`;
    used.add(slug);
    out.push({ ...m, slug });
  }
  return out;
}

function resolveStock(sheetStock: number | null): number {
  if (sheetStock !== null) return sheetStock;
  return UNKNOWN_STOCK_IS_AVAILABLE ? 1 : DEFAULT_STOCK;
}

function toLegacyId(sheetId: string): number | null {
  const n = parseInt(sheetId, 10);
  return Number.isFinite(n) ? n : null;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}

/**
 * Parse a CSV paste and upsert it into the catalog. Headers are matched with
 * the same aliases as the Google Sheet (see mappers.ts), and slugs are
 * generated with the same algorithm as import-catalog.ts, so URLs are stable.
 * Existing rows (matched by slug) are updated; new rows are inserted.
 */
export async function importCsv(csv: string, kind: 'perfume' | 'oil'): Promise<ImportResult> {
  const rows = csvToRows(csv);
  const db = getDb();

  if (kind === 'oil') {
    const mapped = withSlugs(rows.map((r, i) => mapOilRow(r, i)));
    const values = mapped.map((m) => ({
      legacyId: toLegacyId(m.sheetId),
      slug: m.slug,
      name: m.name,
      brand: m.brand,
      gender: m.gender,
      category: m.category,
      stock: resolveStock(m.sheetStock),
    }));
    if (values.length) {
      await db
        .insert(oils)
        .values(values)
        .onConflictDoUpdate({
          target: oils.slug,
          set: {
            name: sql`excluded.name`,
            brand: sql`excluded.brand`,
            gender: sql`excluded.gender`,
            category: sql`excluded.category`,
            stock: sql`excluded.stock`,
          },
        });
    }
    return { imported: values.length, skipped: rows.length - values.length, errors: [] };
  }

  const mapped = withSlugs(rows.map((r, i) => mapPerfumeRow(r, i)));
  const values = mapped.map((m) => ({
    legacyId: toLegacyId(m.sheetId),
    slug: m.slug,
    name: m.name,
    brand: m.brand,
    gender: m.gender,
    imageUrl: m.imageUrl,
    stock: resolveStock(m.sheetStock),
    tier: m.tier,
    bottlePrice: m.retailPrice,
    scentProfile: m.scentProfile,
    inspiredBy: m.inspiredBy,
    topNotes: m.topNotes,
    heartNotes: m.heartNotes,
    baseNotes: m.baseNotes,
    season: m.season,
    occasion: m.extra['Occasion'] ?? null,
    category: m.category,
    description: m.description,
  }));
  if (values.length) {
    await db
      .insert(perfumes)
      .values(values)
      .onConflictDoUpdate({
        target: perfumes.slug,
        set: {
          name: sql`excluded.name`,
          brand: sql`excluded.brand`,
          gender: sql`excluded.gender`,
          imageUrl: sql`excluded.image_url`,
          stock: sql`excluded.stock`,
          tier: sql`excluded.tier`,
          bottlePrice: sql`excluded.bottle_price`,
          scentProfile: sql`excluded.scent_profile`,
          inspiredBy: sql`excluded.inspired_by`,
          topNotes: sql`excluded.top_notes`,
          heartNotes: sql`excluded.heart_notes`,
          baseNotes: sql`excluded.base_notes`,
          season: sql`excluded.season`,
          occasion: sql`excluded.occasion`,
          category: sql`excluded.category`,
          description: sql`excluded.description`,
        },
      });
  }
  return { imported: values.length, skipped: rows.length - values.length, errors: [] };
}
