import { count, desc, eq, sum } from 'drizzle-orm';
import { getDb } from '../db';
import { user, orders } from '../db/schema';

export interface Customer {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}

/** Registered customers (Better Auth accounts) + their order aggregate. */
export async function listCustomers(): Promise<Customer[]> {
  const rows = await getDb()
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      orderCount: count(orders.id),
      totalSpent: sum(orders.amountCharged),
    })
    .from(user)
    .leftJoin(orders, eq(orders.userId, user.id))
    .groupBy(user.id)
    .orderBy(desc(count(orders.id)));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    createdAt: r.createdAt.toISOString(),
    orderCount: Number(r.orderCount) ?? 0,
    totalSpent: Number(r.totalSpent) ?? 0,
  }));
}
