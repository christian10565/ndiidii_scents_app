import { desc, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { orders, orderItems } from '../db/schema';

export interface DashboardStats {
  revenue: number;
  orderCount: number;
  byStatus: Record<string, number>;
  topProducts: { name: string; qty: number; revenue: number }[];
  recentOrders: { ref: string; email: string; total: number; status: string; at: string }[];
}

/** Aggregates for the admin dashboard (read-only). */
export async function getDashboardStats(): Promise<DashboardStats> {
  const db = getDb();

  const rows = await db.select({ status: orders.status, total: orders.grandTotal }).from(orders);
  const byStatus: Record<string, number> = {};
  let revenue = 0;
  for (const r of rows) {
    byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    if (r.status === 'paid' || r.status === 'shipped') revenue += r.total;
  }

  const top = await db
    .select({
      name: orderItems.name,
      qty: sql<number>`sum(${orderItems.qty})`.as('qty'),
      revenue: sql<number>`sum(${orderItems.qty} * ${orderItems.price})`.as('revenue'),
    })
    .from(orderItems)
    .groupBy(orderItems.name)
    .orderBy(desc(sql`sum(${orderItems.qty})`))
    .limit(8);
  const topProducts = top.map((r) => ({ name: r.name, qty: Number(r.qty), revenue: Number(r.revenue) }));

  const recent = await db
    .select({
      ref: orders.ref,
      email: orders.email,
      total: orders.grandTotal,
      status: orders.status,
      at: orders.createdAt,
    })
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(6);
  const recentOrders = recent.map((r) => ({
    ref: r.ref,
    email: r.email,
    total: r.total,
    status: r.status,
    at: r.at.toISOString(),
  }));

  return { revenue, orderCount: rows.length, byStatus, topProducts, recentOrders };
}
