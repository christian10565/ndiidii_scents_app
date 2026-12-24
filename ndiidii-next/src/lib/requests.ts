import { desc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { perfumeRequests } from '../db/schema';

export interface PerfumeRequest {
  id: number;
  name: string;
  brand: string | null;
  notes: string | null;
  contact: string | null;
  status: string;
  createdAt: string;
}

export async function createRequest(input: {
  name: string;
  brand?: string;
  notes?: string;
  contact?: string;
}): Promise<PerfumeRequest> {
  const [row] = await getDb()
    .insert(perfumeRequests)
    .values({
      name: input.name,
      brand: input.brand || null,
      notes: input.notes || null,
      contact: input.contact || null,
      status: 'new',
    })
    .returning();
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    notes: row.notes,
    contact: row.contact,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listRequests(): Promise<PerfumeRequest[]> {
  const rows = await getDb().select().from(perfumeRequests).orderBy(desc(perfumeRequests.createdAt));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    brand: r.brand,
    notes: r.notes,
    contact: r.contact,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function setRequestStatus(id: number, status: 'new' | 'done'): Promise<void> {
  await getDb().update(perfumeRequests).set({ status }).where(eq(perfumeRequests.id, id));
}

export async function deleteRequest(id: number): Promise<void> {
  await getDb().delete(perfumeRequests).where(eq(perfumeRequests.id, id));
}
