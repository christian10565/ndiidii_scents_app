'use client';

import { useCallback, useEffect, useState } from 'react';

type Subscriber = { id: number; email: string; status: string; createdAt: string };

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

export default function NewsletterAdmin() {
  const [subs, setSubs] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/newsletter');
      if (res.status === 401) {
        window.location.href = '/admin/login';
        return;
      }
      if (!res.ok) throw new Error(`Failed to load subscribers (${res.status})`);
      const data = await res.json();
      setSubs(data.subscribers ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(s: Subscriber) {
    if (!window.confirm(`Remove ${s.email} from the list?`)) return;
    try {
      const res = await fetch('/api/admin/newsletter', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: s.id }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Delete failed');
      setNotice(`${s.email} removed.`);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="admin-blog">
      <header className="admin-prod__head">
        <div>
          <p className="eyebrow">Audience</p>
          <h1 className="serif">Newsletter</h1>
          <p className="admin-prod__meta">
            {subs.length.toLocaleString()} subscriber{subs.length === 1 ? '' : 's'} · emails are collected now, sending is configured later
          </p>
        </div>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {notice && <div className="admin-prod__alert">{notice}</div>}

      {loading && subs.length === 0 ? (
        <div className="admin-prod__empty">Loading…</div>
      ) : subs.length === 0 ? (
        <div className="admin-prod__empty">No subscribers yet.</div>
      ) : (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Status</th>
                <th>Joined</th>
                <th className="u-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {subs.map((s) => (
                <tr key={s.id}>
                  <td className="admin-prod__name">{s.email}</td>
                  <td>
                    <span className="admin-order__status admin-order__status--paid">
                      {s.status === 'subscribed' ? 'Subscribed' : s.status}
                    </span>
                  </td>
                  <td>{fmtDate(s.createdAt)}</td>
                  <td className="u-right">
                    <button className="admin-prod__link admin-prod__link--danger" onClick={() => remove(s)}>
                      Remove
                    </button>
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
