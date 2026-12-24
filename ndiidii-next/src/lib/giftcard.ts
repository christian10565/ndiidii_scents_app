/**
 * Gift cards — codes + balances in Postgres (replaces Vercel KV / Upstash Redis).
 *
 * Model: a code is a bearer token. Whoever holds it can spend its balance.
 * No account/profile needed. The balance is a single `gift_cards.balance` row;
 * redemption is a conditional UPDATE (`... WHERE balance >= amount`) so two
 * concurrent redemptions can't overspend — the same atomic guarantee Redis's
 * DECRBY gave us, now enforced by Postgres row locking.
 *
 * Every redeem/refund is also appended to `gift_card_redemptions` (audit).
 */
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { giftCards, giftCardRedemptions } from '../db/schema';

export const isConfigured = (): boolean => Boolean(process.env.DATABASE_URL);

/** Alphabet without easily-confused chars (no O/0, I/1). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomGroup(len: number): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

/** Generate a unique code like NDII-XXXX-XXXX. */
export function generateCode(): string {
  return `NDII-${randomGroup(4)}-${randomGroup(4)}`;
}

export interface GiftCard {
  code: string;
  balance: number; // remaining naira
  initial: number; // original naira
  createdAt: string;
  note?: string;
}

/** Create a gift card with a starting balance. Returns the card incl. its code. */
export async function createGiftCard(opts: { amountNaira: number; note?: string }): Promise<GiftCard> {
  const db = getDb();
  let code = generateCode();
  for (let i = 0; i < 5; i++) {
    const exists = await db.select({ code: giftCards.code }).from(giftCards).where(eq(giftCards.code, code)).limit(1);
    if (exists.length === 0) break;
    code = generateCode();
  }
  const [row] = await db
    .insert(giftCards)
    .values({ code, balance: opts.amountNaira, initial: opts.amountNaira, note: opts.note ?? null })
    .returning();
  return { code: row.code, balance: row.balance, initial: row.initial, createdAt: row.createdAt.toISOString(), note: row.note ?? undefined };
}

/** Look up a gift card by code. Returns null if not found. */
export async function getGiftCard(code: string): Promise<GiftCard | null> {
  const c = normalizeCode(code);
  const rows = await getDb().select().from(giftCards).where(eq(giftCards.code, c)).limit(1);
  const row = rows[0];
  if (!row) return null;
  return { code: row.code, balance: row.balance, initial: row.initial, createdAt: row.createdAt.toISOString(), note: row.note ?? undefined };
}

/**
 * Atomically deduct `amountNaira` from a card and return the new balance.
 * Throws if the card is missing or has insufficient funds. The conditional
 * UPDATE is a single atomic statement, so concurrent redemptions can't overspend.
 */
export async function redeemGiftCard(code: string, amountNaira: number, meta?: { orderRef?: string }): Promise<number> {
  const c = normalizeCode(code);
  const db = getDb();
  const updated = await db
    .update(giftCards)
    .set({ balance: sql`${giftCards.balance} - ${amountNaira}` })
    .where(and(eq(giftCards.code, c), gte(giftCards.balance, amountNaira)))
    .returning({ balance: giftCards.balance });
  if (updated.length === 0) {
    const exists = await db.select({ code: giftCards.code }).from(giftCards).where(eq(giftCards.code, c)).limit(1);
    throw new Error(exists.length ? 'Insufficient gift card balance' : 'Gift card not found');
  }
  const newBalance = updated[0].balance;
  try {
    await db.insert(giftCardRedemptions).values({ code: c, amount: amountNaira, orderRef: meta?.orderRef ?? null });
  } catch {
    /* audit log failure is non-fatal */
  }
  return newBalance;
}

/** Credit a gift card (used on order cancellation/refund). */
export async function refundGiftCard(code: string, amountNaira: number): Promise<number> {
  const c = normalizeCode(code);
  const db = getDb();
  const updated = await db
    .update(giftCards)
    .set({ balance: sql`${giftCards.balance} + ${amountNaira}` })
    .where(eq(giftCards.code, c))
    .returning({ balance: giftCards.balance });
  if (updated.length === 0) throw new Error('Gift card not found');
  const newBalance = updated[0].balance;
  try {
    await db.insert(giftCardRedemptions).values({ code: c, amount: -amountNaira, orderRef: 'refund' });
  } catch {
    /* audit log failure is non-fatal */
  }
  return newBalance;
}

/** Uppercase + strip non-alphanumerics; re-insert dashes as NDII-XXXX-XXXX. */
export function normalizeCode(code: string): string {
  const cleaned = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^NDII[A-Z0-9]{8}$/.test(cleaned)) return `NDII-${cleaned.slice(4, 8)}-${cleaned.slice(8)}`;
  return cleaned;
}

/** All gift cards, newest first (admin). */
export async function listGiftCards(): Promise<GiftCard[]> {
  const rows = await getDb().select().from(giftCards).orderBy(desc(giftCards.createdAt));
  return rows.map((r) => ({
    code: r.code,
    balance: r.balance,
    initial: r.initial,
    createdAt: r.createdAt.toISOString(),
    note: r.note ?? undefined,
  }));
}

/** Redemption/refund history for one card, newest first (admin). */
export async function listRedemptions(code: string): Promise<{ amount: number; orderRef: string | null; createdAt: string }[]> {
  const c = normalizeCode(code);
  const rows = await getDb()
    .select()
    .from(giftCardRedemptions)
    .where(eq(giftCardRedemptions.code, c))
    .orderBy(desc(giftCardRedemptions.createdAt));
  return rows.map((r) => ({ amount: r.amount, orderRef: r.orderRef, createdAt: r.createdAt.toISOString() }));
}
