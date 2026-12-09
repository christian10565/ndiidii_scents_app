'use client';

import { useCallback, useEffect, useState } from 'react';

interface Affiliate {
  id: number;
  code: string;
  name: string;
  email: string | null;
  commissionRate: number;
  active: boolean;
  referralCount: number;
  totalCommission: number;
  totalSales: number;
}
interface Referral {
  id: number;
  affiliateCode: string;
  affiliateName: string;
  orderRef: string;
  orderTotal: number;
  commission: number;
  status: string;
  createdAt: string;
}

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;

export default function AffiliatesAdmin() {
  const [rows, setRows] = useState<Affiliate[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [rate, setRate] = useState('10');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/affiliates');
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Failed to load');
        return;
      }
      setRows(data.affiliates ?? []);
      setReferrals(data.referrals ?? []);
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError('');
    const res = await fetch('/api/admin/affiliates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, code, email, commissionRate: Number(rate) || 0 }),
    });
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? 'Add failed');
    setName('');
    setCode('');
    setEmail('');
    setRate('10');
    load();
  }

  async function toggle(a: Affiliate) {
    await fetch('/api/admin/affiliates', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: a.id, active: !a.active }),
    });
    load();
  }

  async function remove(a: Affiliate) {
    if (!window.confirm(`Delete "${a.name}"? Their referral history is removed too.`)) return;
    await fetch('/api/admin/affiliates', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: a.id }),
    });
    load();
  }

  const linkFor = (a: Affiliate) => `${window.location.origin}/?ref=${encodeURIComponent(a.code)}`;

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <h1 className="serif">Affiliates</h1>
        <p className="admin-page__sub">
          Referral tracking + commission ledger. Give an affiliate their link ({`/?ref=CODE`}); a sale
          from that link is attributed here. Payout rails are a separate, client-side step.
        </p>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}

      <form className="admin-page__add" onSubmit={add}>
        <input className="admin-input" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="admin-input" placeholder="Code (optional)" value={code} onChange={(e) => setCode(e.target.value)} />
        <input className="admin-input" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input
          className="admin-input"
          type="number"
          min={0}
          max={100}
          placeholder="Rate %"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          style={{ maxWidth: 90 }}
        />
        <button type="submit" className="btn btn--dark" disabled={!name.trim()}>
          Add
        </button>
      </form>

      {loading && <p className="empty">Loading…</p>}
      {!loading && rows.length === 0 && <p className="empty">No affiliates yet — add one above.</p>}

      {rows.length > 0 && (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Rate</th>
                <th>Referrals</th>
                <th>Commission</th>
                <th>Active</th>
                <th className="u-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="admin-prod__name">{a.name}</td>
                  <td>
                    <code>{a.code}</code>
                  </td>
                  <td>{a.commissionRate}%</td>
                  <td>{a.referralCount}</td>
                  <td>{naira(a.totalCommission)}</td>
                  <td>
                    <button className={`admin-coupon__toggle ${a.active ? 'is-on' : ''}`} onClick={() => toggle(a)}>
                      {a.active ? 'On' : 'Off'}
                    </button>
                  </td>
                  <td className="u-right">
                    <button className="admin-prod__link" onClick={() => navigator.clipboard.writeText(linkFor(a))}>
                      Copy link
                    </button>{' '}
                    <button className="admin-prod__link admin-prod__link--danger" onClick={() => remove(a)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {referrals.length > 0 && (
        <>
          <h2 className="admin-dash__title" style={{ marginTop: 28 }}>
            Recent referrals
          </h2>
          <div className="admin-prod__tablewrap">
            <table className="admin-prod__table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Affiliate</th>
                  <th>Order total</th>
                  <th>Commission</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {referrals.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <code>{r.orderRef}</code>
                    </td>
                    <td>{r.affiliateName}</td>
                    <td>{naira(r.orderTotal)}</td>
                    <td>{naira(r.commission)}</td>
                    <td>{r.status}</td>
                    <td className="u-muted">
                      {new Date(r.createdAt).toLocaleDateString('en-NG', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
