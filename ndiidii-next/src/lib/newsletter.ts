import { desc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { newsletterSubscribers } from '../db/schema';

export interface Subscriber {
  id: number;
  email: string;
  status: string;
  createdAt: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Add an email to the list. Idempotent — a repeat signup is a no-op. */
export async function subscribe(email: string): Promise<{ ok: boolean; duplicate: boolean }> {
  const clean = normalizeEmail(email);
  if (!EMAIL_RE.test(clean)) return { ok: false, duplicate: false };
  const existing = await getDb()
    .select({ id: newsletterSubscribers.id })
    .from(newsletterSubscribers)
    .where(eq(newsletterSubscribers.email, clean))
    .limit(1);
  if (existing.length) return { ok: true, duplicate: true };
  await getDb().insert(newsletterSubscribers).values({ email: clean, status: 'subscribed' });
  return { ok: true, duplicate: false };
}

export async function listSubscribers(): Promise<Subscriber[]> {
  const rows = await getDb().select().from(newsletterSubscribers).orderBy(desc(newsletterSubscribers.createdAt));
  return rows.map((r) => ({ id: r.id, email: r.email, status: r.status, createdAt: r.createdAt.toISOString() }));
}

export async function deleteSubscriber(id: number): Promise<void> {
  await getDb().delete(newsletterSubscribers).where(eq(newsletterSubscribers.id, id));
}
