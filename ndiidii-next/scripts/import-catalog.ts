import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { readTab, resolveTab } from '../src/lib/sheets';
import { mapPerfumeRow, mapOilRow, slugify } from '../src/lib/mappers';
import { DEFAULT_STOCK, UNKNOWN_STOCK_IS_AVAILABLE } from '../src/lib/store.config';
import { getDb, closeDb } from '../src/db';
import { perfumes, oils, curatedSets, curatedSlots } from '../src/db/schema';

/**
 * One-time seed: Google Sheet → Postgres.
 *
 * Reads the sheet READ-ONLY and inserts every product (sellable AND unsellable —
 * the admin must be able to fix unsellable rows) plus the curated discovery sets.
 * Slug generation mirrors `src/lib/catalog.ts` EXACTLY (same withSlugs/slugify),
 * so product URLs are preserved 1:1 through the migration.
 *
 * Re-runnable: it wipes the four product tables and re-imports. Orders and gift
 * cards are NOT touched (they migrate from Redis separately).
 *
 * Usage:
 *   npx tsx scripts/import-catalog.ts          # real import (wipes + inserts)
 *   npx tsx scripts/import-catalog.ts --dry    # preview counts + warnings, no writes
 */

const PERFUME_TAB = process.env.PERFUME_TAB ?? 'Perfumes';
const OIL_TAB = process.env.OIL_TAB ?? 'Perfume Oils';
const CURATED_TAB = process.env.CURATED_TAB ?? 'CDS - AI';
const DRY = process.argv.includes('--dry');

interface CuratedSlotData {
  scentProfile: string;
  description: string;
  perfumeName: string;
}

function resolveStock(sheetStock: number | null): number {
  if (sheetStock !== null) return sheetStock;
  return UNKNOWN_STOCK_IS_AVAILABLE ? 1 : DEFAULT_STOCK;
}

/** Mirrors catalog.ts `withSlugs` verbatim — do NOT change independently. */
function withSlugs<T extends { sheetId: string; slugBase: string }>(
  mapped: (T | null)[],
): (T & { slug: string })[] {
  const usedSlugs = new Set<string>();
  const seen = new Set<string>();
  const out: (T & { slug: string })[] = [];
  for (const m of mapped) {
    if (!m || seen.has(m.sheetId)) continue;
    seen.add(m.sheetId);
    let slug = m.slugBase || m.sheetId;
    let n = 2;
    while (usedSlugs.has(slug)) slug = `${m.slugBase}-${n++}`;
    usedSlugs.add(slug);
    out.push({ ...m, slug });
  }
  return out;
}

function toLegacyId(sheetId: string): number | null {
  const n = parseInt(sheetId, 10);
  return Number.isFinite(n) ? n : null;
}

async function main() {
  const db = getDb();
  const warnings: string[] = [];

  // --- perfumes ---
  const perfumeRows = await readTab(PERFUME_TAB);
  const mappedPerfumes = withSlugs(perfumeRows.map((row, i) => mapPerfumeRow(row, i)));
  const perfumeInserts = mappedPerfumes.map((m) => ({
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
    occasion: m.extra['Occasion'] ?? null, // "Occasion" is unmapped → lives in extra
    description: m.description,
  }));

  // --- oils ---
  const oilRows = await readTab(OIL_TAB);
  const mappedOils = withSlugs(oilRows.map((row, i) => mapOilRow(row, i)));
  const oilInserts = mappedOils.map((m) => ({
    legacyId: toLegacyId(m.sheetId),
    slug: m.slug,
    name: m.name,
    brand: m.brand,
    gender: m.gender,
    category: m.category,
    stock: resolveStock(m.sheetStock),
  }));

  // --- curated sets (mirrors catalog.ts getCuratedSets grouping) ---
  const curatedTab = await resolveTab(CURATED_TAB);
  const curatedRows = await readTab(curatedTab);
  const groups = new Map<string, CuratedSlotData[]>();
  for (const r of curatedRows) {
    const collection = String(r.first ?? r.cells.collectionname ?? '').trim();
    const scentProfile = String(r.cells.scentprofile ?? '').trim();
    const description = String(r.cells.description ?? '').trim();
    const option1 = String(r.cells.perfumeoption1 ?? '').trim();
    if (!collection || collection.toLowerCase() === 'collection name') continue;
    if (!scentProfile || !option1) continue; // separator row
    if (!groups.has(collection)) groups.set(collection, []);
    groups.get(collection)!.push({ scentProfile, description, perfumeName: option1 });
  }

  const usedSetSlugs = new Set<string>();
  const setInserts: { collection: string; slug: string; slots: CuratedSlotData[] }[] = [];
  for (const [collection, slots] of Array.from(groups)) {
    if (slots.length !== 4) {
      warnings.push(`collection "${collection}" has ${slots.length} slots (need 4) — skipped`);
      continue;
    }
    const slug = slugify(collection);
    if (usedSetSlugs.has(slug)) {
      warnings.push(`duplicate curated slug "${slug}" — skipped "${collection}"`);
      continue;
    }
    usedSetSlugs.add(slug);
    setInserts.push({ collection, slug, slots });
  }

  // --- summary ---
  console.log(`Perfumes:   ${perfumeInserts.length} rows (${perfumeRows.length} sheet rows, ${perfumeRows.length - perfumeInserts.length} unmapped/blank)`);
  console.log(`Oils:       ${oilInserts.length} rows (${oilRows.length} sheet rows, ${oilRows.length - oilInserts.length} unmapped/blank)`);
  console.log(`Curated:    ${setInserts.length} sets / ${setInserts.reduce((n, s) => n + s.slots.length, 0)} slots (${groups.size} collections)`);
  if (warnings.length) {
    console.log(`\nWarnings (${warnings.length}):`);
    warnings.slice(0, 50).forEach((w) => console.log(`  - ${w}`));
    if (warnings.length > 50) console.log(`  … and ${warnings.length - 50} more`);
  }

  if (DRY) {
    console.log('\n--dry: nothing written.');
    return;
  }

  // --- wipe + insert (TRUNCATE resets serial ids so re-imports are deterministic) ---
  await db.execute(sql`TRUNCATE TABLE curated_slots, curated_sets, oils, perfumes RESTART IDENTITY CASCADE`);

  await db.insert(perfumes).values(perfumeInserts);
  await db.insert(oils).values(oilInserts);

  // Resolve curated slot perfume_id against SELLABLE perfumes (matches the site's
  // getCuratedSets, which joins against getPerfumes() = sellable only).
  const insertedPerfumes = await db
    .select({ id: perfumes.id, name: perfumes.name, tier: perfumes.tier, bottlePrice: perfumes.bottlePrice })
    .from(perfumes);
  const byName = new Map<string, number>();
  for (const p of insertedPerfumes) {
    if (p.tier !== null || (p.bottlePrice ?? 0) > 0) {
      byName.set(p.name.trim().toLowerCase(), p.id);
    }
  }

  const sets = await db.insert(curatedSets).values(setInserts.map((s) => ({ collection: s.collection, slug: s.slug }))).returning({ id: curatedSets.id, collection: curatedSets.collection });
  const setIdByCollection = new Map(sets.map((s) => [s.collection, s.id]));

  let unresolvedSlots = 0;
  const slotInserts: (typeof curatedSlots.$inferInsert)[] = [];
  for (const s of setInserts) {
    const setId = setIdByCollection.get(s.collection);
    if (setId == null) continue;
    s.slots.forEach((slot, position) => {
      const perfumeId = byName.get(slot.perfumeName.trim().toLowerCase()) ?? null;
      if (!perfumeId) unresolvedSlots++;
      slotInserts.push({
        setId,
        position,
        scentProfile: slot.scentProfile,
        description: slot.description,
        perfumeName: slot.perfumeName,
        perfumeId,
      });
    });
  }
  await db.insert(curatedSlots).values(slotInserts);

  console.log(`\nImported: ${perfumeInserts.length} perfumes, ${oilInserts.length} oils, ${sets.length} sets, ${slotInserts.length} slots.`);
  if (unresolvedSlots) console.log(`  (${unresolvedSlots} slots reference a perfume not in the catalog — perfume_id null, same as the site.)`);

  await closeDb();
}

main().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
