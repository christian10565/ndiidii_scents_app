'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AccountAddress } from './types';

type Form = { name: string; phone: string; address: string; city: string; state: string; notes: string };
const EMPTY: Form = { name: '', phone: '', address: '', city: '', state: '', notes: '' };

export default function AddressBook({ addresses }: { addresses: AccountAddress[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startNew() {
    setForm(EMPTY);
    setError(null);
    setEditingId('new');
  }
  function startEdit(a: AccountAddress) {
    setForm({
      name: a.name,
      phone: a.phone,
      address: a.address,
      city: a.city ?? '',
      state: a.state ?? '',
      notes: a.notes ?? '',
    });
    setError(null);
    setEditingId(a.id);
  }
  function set<K extends keyof Form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const isNew = editingId === 'new';
      const res = await fetch(isNew ? '/api/account/addresses' : `/api/account/addresses/${editingId}`, {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? 'Could not save address');
      }
      setEditingId(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save address');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    await fetch(`/api/account/addresses/${id}`, { method: 'DELETE' });
    router.refresh();
  }

  async function setDefault(id: number) {
    await fetch(`/api/account/addresses/${id}/default`, { method: 'POST' });
    router.refresh();
  }

  const canSave = form.name.trim() && form.phone.trim() && form.address.trim();

  return (
    <section className="account__section">
      <h2>Addresses</h2>
      {addresses.length === 0 && editingId !== 'new' ? (
        <p className="account__empty">No saved addresses yet.</p>
      ) : (
        <ul className="account__addresses">
          {addresses.map((a) => (
            <li key={a.id} className="address">
              <div className="address__body">
                <p className="address__name">
                  {a.name} <span>· {a.phone}</span>
                  {a.isDefault && <span className="address__default">Default</span>}
                </p>
                <p className="address__line">
                  {a.address}
                  {a.city ? `, ${a.city}` : ''}
                  {a.state ? `, ${a.state}` : ''}
                </p>
                {a.notes && <p className="address__notes">{a.notes}</p>}
              </div>
              <div className="address__actions">
                {!a.isDefault && (
                  <button className="btn btn--ghost-dark" onClick={() => setDefault(a.id)}>
                    Set default
                  </button>
                )}
                <button className="btn btn--ghost-dark" onClick={() => startEdit(a)}>
                  Edit
                </button>
                <button className="btn btn--ghost-dark" onClick={() => remove(a.id)}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editingId !== null && (
        <form className="account__form" onSubmit={save}>
          <h3>{editingId === 'new' ? 'Add address' : 'Edit address'}</h3>
          <div className="account__grid">
            <label className="auth__field">
              <span>Full name</span>
              <input value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" />
            </label>
            <label className="auth__field">
              <span>Phone</span>
              <input value={form.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" />
            </label>
          </div>
          <label className="auth__field">
            <span>Address</span>
            <input value={form.address} onChange={(e) => set('address', e.target.value)} autoComplete="street-address" />
          </label>
          <div className="account__grid">
            <label className="auth__field">
              <span>City</span>
              <input value={form.city} onChange={(e) => set('city', e.target.value)} />
            </label>
            <label className="auth__field">
              <span>State</span>
              <input value={form.state} onChange={(e) => set('state', e.target.value)} />
            </label>
          </div>
          <label className="auth__field">
            <span>Notes (optional)</span>
            <input value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </label>
          {error && <p className="auth__error">{error}</p>}
          <div className="account__actions">
            <button className="btn btn--dark" type="submit" disabled={busy || !canSave}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button className="btn btn--ghost-dark" type="button" onClick={() => setEditingId(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {editingId === null && (
        <button className="btn btn--ghost-dark" onClick={startNew}>
          Add address
        </button>
      )}
    </section>
  );
}
