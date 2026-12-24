'use client';

import { useCallback, useEffect, useState } from 'react';

interface Request {
  id: number;
  name: string;
  brand: string | null;
  notes: string | null;
  contact: string | null;
  status: string;
  createdAt: string;
}

export default function RequestsAdminPage() {
  const [rows, setRows] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/requests');
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Failed to load');
        return;
      }
      setRows(data.requests ?? []);
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(id: number, status: string) {
    await fetch('/api/admin/requests', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    load();
  }

  async function remove(id: number) {
    if (!confirm('Delete this request?')) return;
    await fetch('/api/admin/requests', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    load();
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <h1 className="serif">Perfume requests</h1>
        <p className="admin-page__sub">Customers asking us to stock a scent.</p>
      </header>

      {loading && <p className="empty">Loading…</p>}
      {error && <p className="empty">{error}</p>}

      {!loading && !error && rows.length === 0 && (
        <p className="empty">No requests yet.</p>
      )}

      {rows.length > 0 && (
        <ul className="req-list">
          {rows.map((r) => (
            <li key={r.id} className={`req ${r.status === 'done' ? 'is-done' : ''}`}>
              <div className="req__main">
                <p className="req__name">
                  {r.name}
                  {r.brand && <span className="req__brand"> — {r.brand}</span>}
                </p>
                {r.notes && <p className="req__notes">{r.notes}</p>}
                {r.contact && <p className="req__contact">{r.contact}</p>}
                <time className="req__date">
                  {new Date(r.createdAt).toLocaleDateString('en-NG', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </time>
              </div>
              <div className="req__actions">
                <button
                  type="button"
                  className="admin-btn"
                  onClick={() => toggle(r.id, r.status === 'done' ? 'new' : 'done')}
                >
                  {r.status === 'done' ? 'Reopen' : 'Mark done'}
                </button>
                <button type="button" className="admin-btn admin-btn--danger" onClick={() => remove(r.id)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
