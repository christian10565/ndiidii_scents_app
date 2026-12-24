import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { siteDiscount } from '../db/schema';
import type { SiteDiscountConfig } from './quote';

export type { SiteDiscountConfig };

type Row = typeof siteDiscount.$inferSelect;

function toConfig(r: Row | null): SiteDiscountConfig | null {
  if (!r) return null;
  return {
    active: r.active,
    type: r.type as 'percentage' | 'fixed',
    value: r.value,
    minSubtotal: r.minSubtotal,
    label: r.label ?? '',
    expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
  };
}

/** Read the active site-wide discount config (single row id=1). */
export async function getSiteDiscountConfig(): Promise<SiteDiscountConfig | null> {
  const rows = await getDb().select().from(siteDiscount).where(eq(siteDiscount.id, 1)).limit(1);
  return toConfig(rows[0] ?? null);
}

export interface SiteDiscountInput {
  active: boolean;
  type: 'percentage' | 'fixed';
  value: number;
  minSubtotal?: number | null;
  label?: string | null;
  expiresAt?: string | null;
}

/** Create or update the single site-wide discount row. */
export async function upsertSiteDiscount(input: SiteDiscountInput): Promise<SiteDiscountConfig> {
  const [row] = await getDb()
    .insert(siteDiscount)
    .values({
      id: 1,
      active: input.active,
      type: input.type,
      value: input.value,
      minSubtotal: input.minSubtotal ?? null,
      label: input.label ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: siteDiscount.id,
      set: {
        active: input.active,
        type: input.type,
        value: input.value,
        minSubtotal: input.minSubtotal ?? null,
        label: input.label ?? null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        updatedAt: new Date(),
      },
    })
    .returning();
  return toConfig(row)!;
}
