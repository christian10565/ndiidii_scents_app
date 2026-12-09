import { asc, desc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { affiliates, referrals } from '../db/schema';

export interface Affiliate {
  id: number;
  code: string;
  name: string;
  email: string | null;
  commissionRate: number;
  active: boolean;
  createdAt: string;
  referralCount: number;
  totalCommission: number;
  totalSales: number;
}

export interface Referral {
  id: number;
  affiliateCode: string;
  affiliateName: string;
  orderRef: string;
  orderTotal: number;
  commission: number;
  status: string;
  createdAt: string;
}

/** Normalise a code the same way everywhere (uppercase, spaces -> dashes). */
function normCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '-');
}

export async function listAffiliates(): Promise<Affiliate[]> {
  const db = getDb();
  const rows = await db.select().from(affiliates).orderBy(asc(affiliates.name));
  const refs = await db.select().from(referrals);
  const byAff = new Map<number, { count: number; commission: number; sales: number }>();
  for (const r of refs) {
    const agg = byAff.get(r.affiliateId) ?? { count: 0, commission: 0, sales: 0 };
    agg.count += 1;
    agg.commission += r.commission;
    agg.sales += r.orderTotal;
    byAff.set(r.affiliateId, agg);
  }
  return rows.map((r) => {
    const a = byAff.get(r.id) ?? { count: 0, commission: 0, sales: 0 };
    return {
      id: r.id,
      code: r.code,
      name: r.name,
      email: r.email,
      commissionRate: r.commissionRate,
      active: r.active,
      createdAt: r.createdAt.toISOString(),
      referralCount: a.count,
      totalCommission: a.commission,
      totalSales: a.sales,
    };
  });
}

export async function createAffiliate(input: {
  name: string;
  code?: string;
  email?: string;
  commissionRate?: number;
}): Promise<void> {
  const code = input.code ? normCode(input.code) : normCode(input.name);
  await getDb()
    .insert(affiliates)
    .values({
      code: code || `AFF-${Date.now()}`,
      name: input.name.trim(),
      email: input.email?.trim() || null,
      commissionRate: input.commissionRate ?? 10,
      active: true,
    })
    .onConflictDoNothing();
}

export async function updateAffiliate(
  id: number,
  fields: { name?: string; email?: string | null; commissionRate?: number; active?: boolean },
): Promise<void> {
  await getDb().update(affiliates).set(fields).where(eq(affiliates.id, id));
}

export async function deleteAffiliate(id: number): Promise<void> {
  await getDb().delete(affiliates).where(eq(affiliates.id, id));
}

export async function findAffiliateByCode(
  code: string,
): Promise<{ id: number; code: string; commissionRate: number; active: boolean } | null> {
  const rows = await getDb().select().from(affiliates).where(eq(affiliates.code, normCode(code))).limit(1);
  if (!rows[0]) return null;
  return { id: rows[0].id, code: rows[0].code, commissionRate: rows[0].commissionRate, active: rows[0].active };
}

/** Attribute a paid order to a referring affiliate. No-op for unknown/inactive codes. */
export async function recordReferral(code: string, orderRef: string, orderTotal: number): Promise<void> {
  const affiliate = await findAffiliateByCode(code);
  if (!affiliate || !affiliate.active) return;
  const commission = Math.round((orderTotal * affiliate.commissionRate) / 100);
  await getDb().insert(referrals).values({
    affiliateId: affiliate.id,
    orderRef,
    orderTotal,
    commission,
    status: 'pending',
  });
}

export async function listReferrals(limit = 100): Promise<Referral[]> {
  const rows = await getDb()
    .select({
      id: referrals.id,
      orderRef: referrals.orderRef,
      orderTotal: referrals.orderTotal,
      commission: referrals.commission,
      status: referrals.status,
      createdAt: referrals.createdAt,
      affiliateCode: affiliates.code,
      affiliateName: affiliates.name,
    })
    .from(referrals)
    .innerJoin(affiliates, eq(referrals.affiliateId, affiliates.id))
    .orderBy(desc(referrals.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    affiliateCode: r.affiliateCode,
    affiliateName: r.affiliateName,
    orderRef: r.orderRef,
    orderTotal: r.orderTotal,
    commission: r.commission,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}
