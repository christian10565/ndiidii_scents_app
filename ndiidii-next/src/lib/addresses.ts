import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { addresses } from '../db/schema';

/**
 * Saved delivery addresses for a logged-in user. Every query is scoped by
 * `userId` so one account can never read or mutate another account's rows.
 */

export type AddressInput = {
  name: string;
  phone: string;
  address: string;
  city?: string | null;
  state?: string | null;
  notes?: string | null;
};

export async function listAddresses(userId: string) {
  return getDb()
    .select()
    .from(addresses)
    .where(eq(addresses.userId, userId))
    .orderBy(desc(addresses.isDefault), addresses.id);
}

export async function createAddress(userId: string, input: AddressInput) {
  const existing = await listAddresses(userId);
  const isDefault = existing.length === 0; // the first saved address becomes the default
  const [row] = await getDb().insert(addresses).values({ userId, ...input, isDefault }).returning();
  return row;
}

/** Promote one of the user's addresses to default (unsets the previous default). */
export async function setDefaultAddress(userId: string, id: number) {
  return getDb().transaction(async (tx) => {
    await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, userId));
    const [row] = await tx
      .update(addresses)
      .set({ isDefault: true })
      .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
      .returning();
    return row;
  });
}

/** Update one of the user's own addresses. Returns undefined if not theirs. */
export async function updateAddress(userId: string, id: number, input: Partial<AddressInput>) {
  const [row] = await getDb()
    .update(addresses)
    .set(input)
    .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
    .returning();
  return row;
}

export async function deleteAddress(userId: string, id: number): Promise<void> {
  await getDb().delete(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, userId)));
  // If the default was removed, promote the oldest remaining address.
  const remaining = await listAddresses(userId);
  if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
    await setDefaultAddress(userId, remaining[0].id);
  }
}
