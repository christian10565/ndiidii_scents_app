import { asc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { categories, perfumes } from '../db/schema';

export interface Category {
  id: number;
  name: string;
  count: number;
}

export async function listCategories(): Promise<Category[]> {
  const db = getDb();
  const cats = await db.select().from(categories).orderBy(asc(categories.name));
  const tagged = await db.select({ category: perfumes.category }).from(perfumes);
  const countMap = new Map<string, number>();
  for (const t of tagged) {
    if (t.category) countMap.set(t.category, (countMap.get(t.category) ?? 0) + 1);
  }
  return cats.map((r) => ({ id: r.id, name: r.name, count: countMap.get(r.name) ?? 0 }));
}

export async function addCategory(name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) return;
  await getDb().insert(categories).values({ name: clean }).onConflictDoNothing();
}

/** Rename a category; perfumes carrying the old name are re-tagged. */
export async function renameCategory(id: number, name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) return;
  const db = getDb();
  const rows = await db.select().from(categories).where(eq(categories.id, id));
  if (!rows.length) return;
  const old = rows[0].name;
  await db.transaction(async (tx) => {
    await tx.update(categories).set({ name: clean }).where(eq(categories.id, id));
    await tx.update(perfumes).set({ category: clean }).where(eq(perfumes.category, old));
  });
}

/** Delete a category; perfumes carrying it are untagged (category -> null). */
export async function deleteCategory(id: number): Promise<void> {
  const db = getDb();
  const rows = await db.select().from(categories).where(eq(categories.id, id));
  if (!rows.length) return;
  const old = rows[0].name;
  await db.transaction(async (tx) => {
    await tx.delete(categories).where(eq(categories.id, id));
    await tx.update(perfumes).set({ category: null }).where(eq(perfumes.category, old));
  });
}
