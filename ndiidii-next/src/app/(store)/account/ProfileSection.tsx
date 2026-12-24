'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import type { AccountUser } from './types';

export default function ProfileSection({ user }: { user: AccountUser }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await authClient.updateUser({ name: name.trim() });
    if (res.error) {
      setError(res.error.message ?? 'Could not save');
    } else {
      setEditing(false);
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <section className="account__section">
      <h2>Profile</h2>
      {editing ? (
        <form className="account__form" onSubmit={save}>
          <label className="auth__field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
          {error && <p className="auth__error">{error}</p>}
          <div className="account__actions">
            <button className="btn btn--dark" type="submit" disabled={busy || !name.trim()}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button
              className="btn btn--ghost-dark"
              type="button"
              onClick={() => {
                setName(user.name);
                setError(null);
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <dl className="account__rows">
            <div className="account__row">
              <dt>Name</dt>
              <dd>{user.name}</dd>
            </div>
            <div className="account__row">
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
          </dl>
          <button
            className="btn btn--ghost-dark"
            onClick={() => {
              setName(user.name);
              setEditing(true);
            }}
          >
            Edit name
          </button>
        </>
      )}
    </section>
  );
}
