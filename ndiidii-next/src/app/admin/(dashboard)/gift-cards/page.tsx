'use client';

import { useCallback, useEffect, useState } from 'react';

type Card = { code: string; balance: number; initial: number; createdAt: string; note?: string };

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

export default function GiftCardsAdmin() {
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/gift-cards');
      if (res.status === 401) {
        window.location.href = '/admin/login';
        return;
      }
      if (!res.ok) throw new Error(`Failed to load gift cards (${res.status})`);
      const data = await res.json();
      setCards(data.cards ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totalOutstanding = cards.reduce((n, c) => n + c.balance, 0);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/gift-cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountNaira: Number(amount), note: note.trim() || undefined }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Create failed');
      const data = await res.json();
      setNotice(`Created ${data.card.code} (${naira(data.card.balance)}).`);
      setAmount('');
      setNote('');
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-blog">
      <header className="admin-prod__head">
        <div>
          <p className="eyebrow">Commerce</p>
          <h1 className="serif">Gift cards</h1>
          <p className="admin-prod__meta">
            {cards.length.toLocaleString()} cards · {naira(totalOutstanding)} outstanding
          </p>
        </div>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {notice && <div className="admin-prod__alert">{notice}</div>}

      <form className="admin-gc__create" onSubmit={create}>
        <label className="admin-field">
          <span className="admin-field__label">Amount (₦)</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="50000"
            required
          />
        </label>
        <label className="admin-field">
          <span className="admin-field__label">Note (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Gift for a customer" />
        </label>
        <button type="submit" className="btn btn--dark" disabled={busy || !amount}>
          {busy ? 'Creating…' : 'Create gift card'}
        </button>
      </form>

      {loading && cards.length === 0 ? (
        <div className="admin-prod__empty">Loading…</div>
      ) : cards.length === 0 ? (
        <div className="admin-prod__empty">No gift cards yet.</div>
      ) : (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Balance</th>
                <th>Initial</th>
                <th>Note</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((c) => (
                <tr key={c.code}>
                  <td className="admin-order__ref">{c.code}</td>
                  <td className="admin-prod__name">{naira(c.balance)}</td>
                  <td>{naira(c.initial)}</td>
                  <td className="u-muted">{c.note ?? '—'}</td>
                  <td>{fmtDate(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
