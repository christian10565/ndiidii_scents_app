'use client';

import { useCallback, useEffect, useState } from 'react';

type Coupon = {
  id: number;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minSubtotal: number | null;
  maxUses: number | null;
  usedCount: number;
  active: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;
const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function DiscountsAdmin() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [code, setCode] = useState('');
  const [type, setType] = useState<'percentage' | 'fixed'>('percentage');
  const [value, setValue] = useState('');
  const [minSubtotal, setMinSubtotal] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  // Site-wide discount (single promo, no code)
  const [siteForm, setSiteForm] = useState({ active: false, type: 'percentage' as 'percentage' | 'fixed', value: '', minSubtotal: '', label: '', expiresAt: '' });
  const [siteBusy, setSiteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cres, sres] = await Promise.all([fetch('/api/admin/coupons'), fetch('/api/admin/site-discount')]);
      if (cres.status === 401 || sres.status === 401) {
        window.location.href = '/admin/login';
        return;
      }
      if (!cres.ok) throw new Error(`Failed to load coupons (${cres.status})`);
      const data = await cres.json();
      setCoupons(data.coupons ?? []);
      if (sres.ok) {
        const sdata = await sres.json();
        const cfg = sdata.siteDiscount as {
          active?: boolean;
          type?: 'percentage' | 'fixed';
          value?: number;
          minSubtotal?: number | null;
          label?: string | null;
          expiresAt?: string | null;
        } | null;
        setSiteForm({
          active: cfg?.active ?? false,
          type: cfg?.type ?? 'percentage',
          value: cfg ? String(cfg.value ?? '') : '',
          minSubtotal: cfg?.minSubtotal ? String(cfg.minSubtotal) : '',
          label: cfg?.label ?? '',
          expiresAt: cfg?.expiresAt ? cfg.expiresAt.slice(0, 10) : '',
        });
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          type,
          value: Number(value),
          minSubtotal: minSubtotal ? Number(minSubtotal) : null,
          maxUses: maxUses ? Number(maxUses) : null,
          startsAt: startsAt || null,
          expiresAt: expiresAt || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Create failed');
      setNotice(`Created ${data.coupon.code}.`);
      setCode('');
      setValue('');
      setMinSubtotal('');
      setMaxUses('');
      setStartsAt('');
      setExpiresAt('');
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(c: Coupon) {
    setError(null);
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id, active: !c.active }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Update failed');
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(c: Coupon) {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/admin/coupons?id=${c.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Delete failed');
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function saveSite(e: React.FormEvent) {
    e.preventDefault();
    setSiteBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/site-discount', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          active: siteForm.active,
          type: siteForm.type,
          value: Number(siteForm.value),
          minSubtotal: siteForm.minSubtotal ? Number(siteForm.minSubtotal) : null,
          label: siteForm.label || null,
          expiresAt: siteForm.expiresAt || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Save failed');
      setNotice(siteForm.active ? 'Site-wide discount is live.' : 'Site-wide discount turned off.');
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSiteBusy(false);
    }
  }

  const activeCount = coupons.filter((c) => c.active).length;

  return (
    <div className="admin-blog">
      <header className="admin-prod__head">
        <div>
          <p className="eyebrow">Commerce</p>
          <h1 className="serif">Discounts</h1>
          <p className="admin-prod__meta">
            {coupons.length.toLocaleString()} code{coupons.length === 1 ? '' : 's'} · {activeCount} active
          </p>
        </div>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {notice && <div className="admin-prod__alert">{notice}</div>}

      <section className="admin-dash__section">
        <h2 className="admin-dash__title">Site-wide discount</h2>
        <form className="admin-gc__create" onSubmit={saveSite}>
          <label className="admin-field admin-field--check">
            <input type="checkbox" checked={siteForm.active} onChange={(e) => setSiteForm((f) => ({ ...f, active: e.target.checked }))} />
            <span className="admin-field__label">Enable site-wide discount</span>
          </label>
          <label className="admin-field">
            <span className="admin-field__label">Type</span>
            <select value={siteForm.type} onChange={(e) => setSiteForm((f) => ({ ...f, type: e.target.value as 'percentage' | 'fixed' }))}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed amount (₦)</option>
            </select>
          </label>
          <label className="admin-field">
            <span className="admin-field__label">{siteForm.type === 'percentage' ? 'Percent off' : 'Naira off'}</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={siteForm.value}
              onChange={(e) => setSiteForm((f) => ({ ...f, value: e.target.value }))}
              placeholder={siteForm.type === 'percentage' ? '2' : '5000'}
              required
            />
          </label>
          <label className="admin-field">
            <span className="admin-field__label">Min subtotal (optional)</span>
            <input type="number" inputMode="numeric" min={0} value={siteForm.minSubtotal} onChange={(e) => setSiteForm((f) => ({ ...f, minSubtotal: e.target.value }))} placeholder="200000" />
          </label>
          <label className="admin-field">
            <span className="admin-field__label">Label (shown to customers)</span>
            <input value={siteForm.label} onChange={(e) => setSiteForm((f) => ({ ...f, label: e.target.value }))} placeholder="Today only: 2% off over ₦200,000" />
          </label>
          <label className="admin-field">
            <span className="admin-field__label">Expires (optional)</span>
            <input type="date" value={siteForm.expiresAt} onChange={(e) => setSiteForm((f) => ({ ...f, expiresAt: e.target.value }))} />
          </label>
          <button type="submit" className="btn btn--dark" disabled={siteBusy || !siteForm.value}>
            {siteBusy ? 'Saving…' : 'Save site-wide discount'}
          </button>
        </form>
      </section>

      <h2 className="admin-dash__title">Coupon codes</h2>
      <form className="admin-gc__create" onSubmit={create}>
        <label className="admin-field">
          <span className="admin-field__label">Code</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="WELCOME10" required />
        </label>
        <label className="admin-field">
          <span className="admin-field__label">Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as 'percentage' | 'fixed')}>
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed amount (₦)</option>
          </select>
        </label>
        <label className="admin-field">
          <span className="admin-field__label">{type === 'percentage' ? 'Percent off' : 'Naira off'}</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={type === 'percentage' ? '10' : '5000'}
            required
          />
        </label>
        <label className="admin-field">
          <span className="admin-field__label">Min subtotal (optional)</span>
          <input type="number" inputMode="numeric" min={0} value={minSubtotal} onChange={(e) => setMinSubtotal(e.target.value)} placeholder="50000" />
        </label>
        <label className="admin-field">
          <span className="admin-field__label">Max uses (optional)</span>
          <input type="number" inputMode="numeric" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="100" />
        </label>
        <label className="admin-field">
          <span className="admin-field__label">Starts (optional)</span>
          <input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </label>
        <label className="admin-field">
          <span className="admin-field__label">Expires (optional)</span>
          <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
        </label>
        <button type="submit" className="btn btn--dark" disabled={busy || !code.trim() || !value}>
          {busy ? 'Creating…' : 'Create code'}
        </button>
      </form>

      {loading && coupons.length === 0 ? (
        <div className="admin-prod__empty">Loading…</div>
      ) : coupons.length === 0 ? (
        <div className="admin-prod__empty">No discount codes yet.</div>
      ) : (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Value</th>
                <th>Min order</th>
                <th>Uses</th>
                <th>Starts</th>
                <th>Expires</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td className="admin-order__ref">{c.code}</td>
                  <td className="admin-prod__name">{c.type === 'percentage' ? `${c.value}%` : naira(c.value)}</td>
                  <td>{c.minSubtotal ? naira(c.minSubtotal) : '—'}</td>
                  <td>{c.maxUses ? `${c.usedCount}/${c.maxUses}` : c.usedCount}</td>
                  <td className="u-muted">{fmtDate(c.startsAt)}</td>
                  <td className="u-muted">{fmtDate(c.expiresAt)}</td>
                  <td>
                    <button type="button" className={`admin-coupon__toggle ${c.active ? 'is-on' : ''}`} onClick={() => toggle(c)}>
                      {c.active ? 'Active' : 'Off'}
                    </button>
                  </td>
                  <td>
                    <button type="button" className="link-red" onClick={() => remove(c)}>
                      Delete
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
