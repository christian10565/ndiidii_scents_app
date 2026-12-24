/**
 * Whitelist + coerce untrusted admin field objects into typed values.
 * Extracted from the admin products route so the edge cases are unit-testable.
 */

const PERFUME_TEXT = ['name', 'brand', 'gender', 'category', 'imageUrl', 'scentProfile', 'inspiredBy', 'topNotes', 'heartNotes', 'baseNotes', 'season', 'occasion', 'description'] as const;
const PERFUME_INT = ['tier', 'bottlePrice'] as const;
const OIL_TEXT = ['name', 'brand', 'gender', 'category'] as const;

/** Trimmed string, or null for blank/non-string. */
export const toStr = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;

/** Name is required — blank becomes '' (rejected by the create path). */
export const toName = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Integer or null. Non-numeric input → null (never NaN). */
export const toInt = (v: unknown): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
};

/** Non-negative integer, defaulting to 0. Non-numeric input → 0. */
export const toStock = (v: unknown): number => {
  if (v === '' || v === null || v === undefined) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
};

export function coercePerfume(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of PERFUME_TEXT) {
    if (k in raw) out[k] = k === 'name' ? toName(raw[k]) : toStr(raw[k]);
  }
  for (const k of PERFUME_INT) {
    if (k in raw) out[k] = toInt(raw[k]);
  }
  if ('stock' in raw) out.stock = toStock(raw.stock);
  return out;
}

export function coerceOil(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of OIL_TEXT) {
    if (k in raw) out[k] = k === 'name' ? toName(raw[k]) : toStr(raw[k]);
  }
  if ('stock' in raw) out.stock = toStock(raw.stock);
  return out;
}
