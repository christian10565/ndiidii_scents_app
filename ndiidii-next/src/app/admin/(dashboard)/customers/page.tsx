'use client';

import { useCallback, useEffect, useState } from 'react';

interface Customer {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}

export default function CustomersAdmin() {
  const [rows, setRows] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/customers');
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Failed to load');
        return;
      }
      setRows(data.customers ?? []);
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <h1 className="serif">Customers</h1>
        <p className="admin-page__sub">
          Registered accounts with order history. {rows.length.toLocaleString()} total.
        </p>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {loading && <p className="empty">Loading…</p>}
      {!loading && rows.length === 0 && (
        <p className="empty">No customers yet — accounts appear here once someone signs up.</p>
      )}

      {rows.length > 0 && (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Orders</th>
                <th>Total spent</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name || <em className="u-muted">(no name)</em>}</strong>
                  </td>
                  <td>{c.email}</td>
                  <td>{c.orderCount}</td>
                  <td>{c.totalSpent > 0 ? `₦${c.totalSpent.toLocaleString()}` : <span className="u-muted">—</span>}</td>
                  <td className="u-muted">
                    {new Date(c.createdAt).toLocaleDateString('en-NG', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
