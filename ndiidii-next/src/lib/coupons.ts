import { desc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { coupons } from '../db/schema';

export type CouponType = 'percentage' | 'fixed';

export interface Coupon {
  id: number;
  code: string;
  type: CouponType;
  value: number;
  minSubtotal: number | null;
  maxUses: number | null;
  usedCount: number;
  active: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

type Row = typeof coupons.$inferSelect;

function toCoupon(r: Row): Coupon {
  return {
    id: r.id,
    code: r.code,
    type: r.type as CouponType,
    value: r.value,
    minSubtotal: r.minSubtotal,
    maxUses: r.maxUses,
    usedCount: r.usedCount,
    active: r.active,
    startsAt: r.startsAt ? r.startsAt.toISOString() : null,
    expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  };
}

/** Normalise a user-typed code: upper-case, spaces → dashes. */
const normalizeCode = (code: string): string => code.trim().toUpperCase().replace(/\s+/g, '-');

export async function listCoupons(): Promise<Coupon[]> {
  const rows = await getDb().select().from(coupons).orderBy(desc(coupons.createdAt));
  return rows.map(toCoupon);
}

export async function getCouponByCode(code: string): Promise<Coupon | null> {
  const rows = await getDb()
    .select()
    .from(coupons)
    .where(eq(coupons.code, normalizeCode(code)))
    .limit(1);
  return rows[0] ? toCoupon(rows[0]) : null;
}

export interface CouponInput {
  code: string;
  type: CouponType;
  value: number;
  minSubtotal?: number | null;
  maxUses?: number | null;
  active?: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
}

export async function createCoupon(input: CouponInput): Promise<Coupon> {
  const [row] = await getDb()
    .insert(coupons)
    .values({
      code: normalizeCode(input.code),
      type: input.type,
      value: input.value,
      minSubtotal: input.minSubtotal ?? null,
      maxUses: input.maxUses ?? null,
      active: input.active ?? true,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    })
    .returning();
  return toCoupon(row);
}

/** Update mutable fields only (code + type are fixed after creation). */
export async function updateCoupon(id: number, patch: Partial<Omit<CouponInput, 'code' | 'type'>>): Promise<boolean> {
  const values: Record<string, unknown> = {};
  if (patch.value !== undefined) values.value = patch.value;
  if (patch.minSubtotal !== undefined) values.minSubtotal = patch.minSubtotal ?? null;
  if (patch.maxUses !== undefined) values.maxUses = patch.maxUses ?? null;
  if (patch.active !== undefined) values.active = patch.active;
  if (patch.startsAt !== undefined) values.startsAt = patch.startsAt ? new Date(patch.startsAt) : null;
  if (patch.expiresAt !== undefined) values.expiresAt = patch.expiresAt ? new Date(patch.expiresAt) : null;
  const [row] = await getDb().update(coupons).set(values).where(eq(coupons.id, id)).returning({ id: coupons.id });
  return Boolean(row);
}

export async function deleteCoupon(id: number): Promise<void> {
  await getDb().delete(coupons).where(eq(coupons.id, id));
}

export type CouponApplyResult =
  | { ok: true; discount: number; code: string }
  | { ok: false; error: string };

/**
 * Validate a code against a subtotal and compute the naira discount.
 * Read-only — does not increment the use counter.
 */
export async function applyCoupon(code: string, subtotal: number): Promise<CouponApplyResult> {
  const c = await getCouponByCode(code);
  if (!c) return { ok: false, error: 'That discount code is not valid.' };
  if (!c.active) return { ok: false, error: 'That discount code is no longer active.' };
  if (c.startsAt && new Date(c.startsAt).getTime() > Date.now()) return { ok: false, error: 'That discount code is not active yet.' };
  if (c.expiresAt && new Date(c.expiresAt).getTime() < Date.now()) return { ok: false, error: 'That discount code has expired.' };
  if (c.maxUses !== null && c.usedCount >= c.maxUses) return { ok: false, error: 'That discount code has reached its usage limit.' };
  if (c.minSubtotal !== null && subtotal < c.minSubtotal) {
    return { ok: false, error: `That code needs a minimum order of ₦${c.minSubtotal.toLocaleString('en-NG')}.` };
  }
  const discount = c.type === 'percentage' ? Math.round((subtotal * c.value) / 100) : Math.min(c.value, subtotal);
  if (discount <= 0) return { ok: false, error: 'That code cannot be applied to this order.' };
  return { ok: true, discount, code: c.code };
}

/** Increment the use counter once an order commits the code. Best-effort. */
export async function recordCouponUse(code: string): Promise<void> {
  await getDb()
    .update(coupons)
    .set({ usedCount: sql`${coupons.usedCount} + 1` })
    .where(eq(coupons.code, normalizeCode(code)));
}
