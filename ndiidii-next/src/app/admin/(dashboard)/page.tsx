'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Stats = {
  revenue: number;
  orderCount: number;
  byStatus: Record<string, number>;
  topProducts: { name: string; qty: number; revenue: number }[];
  recentOrders: { ref: string; email: string; total: number; status: string; at: string }[];
};

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;
const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  refunded: 'Refunded',
};

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/admin/stats');
        if (res.status === 401) {
          window.location.href = '/admin/login';
          return;
        }
        if (!res.ok) throw new Error('Failed to load stats');
        setStats(await res.json());
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, []);

  if (error) return <div className="admin-prod__alert admin-prod__alert--err">{error}</div>;
  if (!stats) return <div className="admin-prod__empty">Loading…</div>;

  return (
    <div className="admin-blog">
      <header className="admin-prod__head">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="serif">Dashboard</h1>
          <p className="admin-prod__meta">
            {stats.orderCount.toLocaleString()} order{stats.orderCount === 1 ? '' : 's'} · {naira(stats.revenue)} revenue
          </p>
        </div>
      </header>

      <div className="admin-stats">
        <div className="admin-stat">
          <span className="admin-stat__label">Revenue (paid)</span>
          <strong className="serif admin-stat__value">{naira(stats.revenue)}</strong>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Orders</span>
          <strong className="serif admin-stat__value">{stats.orderCount}</strong>
          <span className="admin-stat__sub">
            Paid {stats.byStatus.paid ?? 0} · Pending {stats.byStatus.pending ?? 0} · Shipped {stats.byStatus.shipped ?? 0}
          </span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Refunded</span>
          <strong className="serif admin-stat__value">{stats.byStatus.refunded ?? 0}</strong>
        </div>
      </div>

      <div className="admin-dash__grid">
        <section>
          <h2 className="admin-dash__title">Top products</h2>
          {stats.topProducts.length === 0 ? (
            <p className="admin-prod__empty">No orders yet.</p>
          ) : (
            <div className="admin-prod__tablewrap">
              <table className="admin-prod__table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Qty</th>
                    <th className="u-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.topProducts.map((p) => (
                    <tr key={p.name}>
                      <td className="admin-prod__name">{p.name}</td>
                      <td>{p.qty}</td>
                      <td className="u-right">{naira(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <h2 className="admin-dash__title">Recent orders</h2>
          {stats.recentOrders.length === 0 ? (
            <p className="admin-prod__empty">No orders yet.</p>
          ) : (
            <ul className="admin-dash__recent">
              {stats.recentOrders.map((o) => (
                <li key={o.ref}>
                  <Link href="/admin/orders" className="admin-order__ref">
                    {o.ref}
                  </Link>
                  <span className="u-muted">{o.email}</span>
                  <span>{naira(o.total)}</span>
                  <span className={`admin-dash__status admin-dash__status--${o.status}`}>
                    {STATUS_LABEL[o.status] ?? o.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
