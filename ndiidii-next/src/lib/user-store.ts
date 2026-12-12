import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { userCart, userWishlist } from '../db/schema';

/**
 * Per-user cart + wishlist persistence (account-tied). The storefront keeps
 * the in-memory state for instant UI and localStorage for the header badge;
 * this layer is the durable copy that follows the account across devices.
 */

export async function getCart(userId: string): Promise<unknown | null> {
  const rows = await getDb().select().from(userCart).where(eq(userCart.userId, userId)).limit(1);
  return rows[0]?.data ?? null;
}

export async function saveCart(userId: string, data: unknown): Promise<void> {
  const value = (data ?? {}) as Record<string, unknown>;
  await getDb()
    .insert(userCart)
    .values({ userId, data: value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: userCart.userId,
      set: { data: value, updatedAt: new Date() },
    });
}

export async function getWishlist(userId: string): Promise<unknown | null> {
  const rows = await getDb().select().from(userWishlist).where(eq(userWishlist.userId, userId)).limit(1);
  return rows[0]?.data ?? null;
}

export async function saveWishlist(userId: string, data: unknown): Promise<void> {
  const value = (data ?? []) as unknown;
  await getDb()
    .insert(userWishlist)
    .values({ userId, data: value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: userWishlist.userId,
      set: { data: value, updatedAt: new Date() },
    });
}
